# OpenMAIC 架构分析（STEM 学习路径原型基线）

## 1. 分析基线

- 仓库：THU-MAIC/OpenMAIC
- 提交：`c923e50e4a39c1cce660ae542a09124da9a92814`
- OpenMAIC 包版本：`0.3.1`
- 运行验证：Next.js 16.1.2 开发服务可启动，`/` 与 `/api/health` 均返回 HTTP 200；首页已在浏览器中渲染。
- 限制：本机未配置模型供应商密钥，因此没有把真实 LLM 生成作为基线运行验收条件。

## 2. 技术栈与模块边界

OpenMAIC 是 Next.js App Router 应用，前端使用 React、Zustand 与 Tailwind；模型层使用 Vercel AI SDK，原生支持 OpenAI、Azure OpenAI、Anthropic 与 Google，并通过兼容配置支持其他供应商。多智能体路由使用 LangGraph，但完整课堂轮次并不是一个长驻的服务端图。

基线环境使用 Node 24.14.0；仓库 `.nvmrc` 指向 Node 22，`package.json` 要求 Node `>=20.9` 并固定 pnpm 10.28.0。本机捆绑 pnpm 11.9.0 完成了所有 OpenMAIC workspace postinstall，但最后会因新版“第三方 build script 需显式批准”策略返回 `ERR_PNPM_IGNORED_BUILDS`。这没有阻塞 Next.js 首页与健康接口运行。最小 UI/健康检查不需要密钥；真实生成至少需要 `DEFAULT_MODEL`/请求模型和对应 provider key，具体以根目录 `.env.example` 为准。

主要边界如下：

| 关注点 | 代码位置 | 说明 |
| --- | --- | --- |
| 交互入口 | `app/page.tsx` | 收集主题、文档和课堂生成要求 |
| 聊天 API | `app/api/chat/route.ts` | 校验请求、模型解析、SSE 与心跳 |
| 单次生成 | `lib/orchestration/stateless-generate.ts` | 创建并流式执行一次编译图 |
| Director 图 | `lib/orchestration/director-graph.ts` | `START → director → agent_generate/END` |
| 完整 agent loop | `lib/chat/agent-loop.ts` | 客户端重复调用 `/api/chat` |
| 模型抽象 | `lib/ai/llm.ts` | 统一非流式/流式 AI SDK 调用 |
| 模型解析 | `lib/server/resolve-model.ts` | 将请求与服务器配置解析成模型实例 |
| Agent 注册 | `lib/orchestration/registry/` | 默认角色、运行期 Agent 配置 |
| Prompt | `lib/prompts/` | Markdown 模板、片段、变量替换 |
| 浏览器状态 | `lib/store/` | Zustand stores |
| 持久化 | `packages/@openmaic/storage/` | IndexedDB、HTTP 与 PostgreSQL 接缝 |
| 评测 | `eval/` | 多个面向具体功能的 A/B runner |

测试使用 Vitest，端到端测试使用 Playwright。PDF 能力包括 `unpdf`、MinerU 和阿里云文档解析接缝；搜索模块包括 Tavily、Bocha、Brave、百度、SearXNG、MiniMax 与 Doubao 等实现。这些能力与本次结构化路径规划无直接依赖。

## 3. 从用户输入到 Agent 输出的真实调用链

### 3.1 创建课堂

`app/page.tsx` 的生成入口把主题、要求与文档引用交给课堂生成流程。服务端入口是 `app/api/generate-classroom/route.ts`，后台执行位于 `lib/server/classroom-job-runner.ts` 和 `lib/server/classroom-generation.ts`，具体生成阶段拆分在 `lib/generation/`。

### 3.2 课堂内多智能体交互

真实链路为：

1. React hooks 收集当前消息、课堂状态与 Agent 配置。
2. `lib/chat/agent-loop.ts` 发起 `/api/chat` 请求。
3. `app/api/chat/route.ts` 解析 provider/model，建立 SSE `TransformStream`，每 15 秒发送心跳。
4. `lib/orchestration/stateless-generate.ts` 构造本次请求的图状态并调用 LangGraph。
5. `lib/orchestration/director-graph.ts` 先运行 Director；Director 可以结束，或选择一个 Agent。
6. 选中的 Agent 用结构化 prompt 生成动作数组；服务端通过自定义流事件返回动作、文本和 Director 状态。
7. 客户端执行动作、写入消息和画布状态，然后决定是否再次调用 `/api/chat`。

重要事实：LangGraph 图只覆盖一次服务端选择与生成。完整多 Agent 回合是客户端 `while` 循环，而不是一个具备统一 checkpoint、并行 fan-out/fan-in 和全局预算的服务端工作流。

### 3.3 停止条件

服务端图在 Director 返回 `USER`/`END` 或完成一次 Agent 生成后结束。客户端 loop 在 Director 结束、请求中止、`no_done`、或连续两轮空结果时停止。当前客户端没有统一的最大轮次硬上限。

对 STEM 路径原型的影响：不能直接把该 loop 当作“最多两轮修订”的保证；新模块必须把轮次计数和终止条件放进工作流状态，并在服务端/CLI 层强制执行。

## 4. 状态与上下文传递

后端交互是无状态的。每次请求携带 UI 消息、store state、Agent 配置与上一次 `directorState`。`directorState` 包括轮次、Agent 响应摘要和白板 ledger。没有启用 LangGraph checkpointer。

浏览器侧默认由 Zustand 管理会话/画布/设置，持久化默认使用 IndexedDB 的 `DocumentStore` 和 `RuntimeStore`；启用 `NEXT_PUBLIC_PERSISTENCE=1` 时可切换 HTTP 存储，包内另有 PostgreSQL 后端。

STEM 原型需要把 V1、每份 review、聚合 brief、V2/V3、评分、diff、token、延迟、错误与重试保存为一个可重放工件。因此新模块采用显式的 `WorkflowArtifact`，不依赖 UI store，也不把中间状态藏在消息历史中。

## 5. Prompt、Agent 注册与模型供应商

Prompt 位于 `lib/prompts/templates` 与 `lib/prompts/snippets`，loader 支持片段、条件分支和字符串插值。Director prompt 负责路由；Agent prompt 要求返回动作 JSON 数组。

Agent registry 是面向课堂角色和白板能力的 Zustand 持久化注册表。其运行期配置可随请求发送，但角色语义、工具和输出动作均与课堂 UI 紧密耦合。

模型解析层具有较高复用价值：

- `lib/ai/llm.ts` 提供统一 AI SDK 调用。
- `lib/server/resolve-model.ts` 与 provider 配置处理模型路由。
- 可把两者封装为 STEM 的可选 `OpenMaicStructuredModel`。

新 STEM Agent 不注册进原课堂 registry，避免把路径规划领域模型和白板 Agent 生命周期绑定。

## 6. 结构化输出与校验现状

OpenMAIC 的结构化输出策略是混合的：

- 课堂 Agent 动作数组使用增量 JSON、`partial-json`、`jsonrepair` 与允许动作过滤，但不统一走 Zod。
- Director 输出通过正则和 JSON 解析得到路由结果。
- 大纲生成使用 JSON 修复后做手工形状检查。
- PBL v2 planner 使用 Vercel AI SDK tool calling 与 Zod schema，并有步骤预算。
- Pi Agent/tool 栈使用 TypeBox。

因此可以复用 JSON 修复与 AI SDK 调用方式，但 STEM 的输入、资源、路径、review、实验记录和解释必须全部在模块边界用 Zod 解析；任何模型文本都不能未经 schema 验证进入工作流状态。

## 7. 对本项目的复用结论

直接复用：

- AI SDK provider/model 解析与调用接缝；
- Zod 与 JSON 修复能力；
- Vitest 配置；
- `eval/shared` 的运行目录和 Markdown 报告模式；
- prompt 文件化与配置化思想。

不直接复用：

- `director-graph.ts` 的单 Agent 请求拓扑；
- `agent-loop.ts` 的客户端循环；
- 白板动作、课堂回放、TTS、多媒体与默认人物角色；
- IndexedDB UI store 作为实验工件存储；
- 原有 rubrics 原样用于 STEM 路径评分。

### 7.1 复用决策表

| OpenMAIC 模块 | 原始用途 | 是否复用 | 复用方式 | 风险或限制 |
| --- | --- | ---: | --- | --- |
| `lib/ai/llm.ts` | 统一 AI SDK 调用 | 是 | 可选真实模型 adapter | 需要 provider key；输出仍需领域 schema |
| `lib/server/resolve-model.ts` | provider/model 路由 | 是 | 解析 STEM 研究运行的模型 | 服务端配置与环境变量必须完整 |
| `lib/generation/json-repair.ts` | 修复模型 JSON | 是 | 解析后再走 Zod | 修复成功不代表语义正确 |
| `eval/shared/*` | 运行目录与报告工具 | 思路复用 | STEM 自有 runner/summary | 现有工具未覆盖本领域工件 |
| `director-graph.ts` | 单次课堂路由 | 否 | 新建显式有界 workflow | 拓扑无并行 review fan-in |
| `agent-loop.ts` | 浏览器端多轮课堂 | 否 | 不进入 STEM 后台 | 无统一最大轮次硬上限 |
| Agent registry/personas | 白板课堂角色 | 否 | STEM Agent 独立定义 | 工具和角色语义耦合 UI |
| `@openmaic/storage` | 文档/运行期持久化 | 暂不 | 原型先用 JSON 工件 | 正式服务可替换 artifact store |
| 白板/TTS/播放/PDF | 交互课堂呈现 | 否 | 不引入 | 超出原型范围和依赖成本 |

## 8. 风险与控制

| 风险 | 控制 |
| --- | --- |
| 客户端 loop 无最大轮次 | 新工作流强制 `maxRevisions <= 2` |
| 模型输出格式漂移 | 每个边界使用 Zod；失败可重试并记录 |
| 评论互相覆盖 | Review 并行生成，确定性 aggregator 去重、排序、保留冲突 |
| 资源幻觉 | 正常路径只能引用候选目录 ID；外部建议放独立字段 |
| 无密钥无法复现 | 默认确定性 mock backend；真实模型适配器可选 |
| “学习科学”只出现在解释文本 | 条件比较检查活动、顺序、证据与资源选择的实际差异 |
