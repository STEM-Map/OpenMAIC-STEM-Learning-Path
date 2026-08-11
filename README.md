# STEM-Map

基于 OpenMAIC 扩展的 STEM 智能学习路径系统。用户输入学习目标后，系统会生成一条包含多个前置关系节点的完整学习路径；每个节点优先匹配本地资料库，未匹配的节点由 DeepSeek 补充学习内容、学习建议、关键知识点、实践任务和短视频脚本。同时提供能够读取当前学习路径与节点上下文的实时学习同伴。

## 核心功能

- 根据年龄、基础与目标生成完整的多节点 STEM 学习路径。
- 自动梳理节点顺序、前置关系、预计时间、学习活动与完成标志。
- 将每个节点与本地资料库进行实质性匹配，避免仅凭通用词误匹配。
- 匹配成功时展示资料库资源、主办方、时间、地点、来源链接和开放状态。
- 未匹配时使用大语言模型生成文字学习内容、学习建议、关键知识点、实践任务与 60–90 秒视频脚本。
- 提供“STEM 探索伙伴”，可针对当前节点进行实时问答、讲解和练习指导。
- DeepSeek Key 只保存在服务器 `.env.local` 中，浏览器旧 Key 不会覆盖服务器配置。

## 技术栈

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS
- Zustand
- Vercel AI SDK
- DeepSeek 官方 OpenAI-compatible API
- Vitest / Playwright
- pnpm workspace

## 项目结构

```text
app/
  learning-path/                 学习路径页面
  api/learning-path/             路径生成与节点补充 API
  api/learning-path/companion/   实时学习同伴 API
components/learning-path/        学习路径与学习同伴组件
lib/learning-path/               路径工作流、资料匹配与数据结构
data/learning-path/              STEM 活动资料库
scripts/                         资料导入与维护脚本
tests/learning-path/             学习路径测试
docs/                            配置和资料库说明
```

其余目录为 OpenMAIC 原有的课堂生成、智能体、多媒体、音频和基础界面能力，本项目在这些能力之上增加 STEM 学习路径与实时学习同伴。

## 环境要求

- Node.js：以 `.nvmrc` 为准
- pnpm 10
- DeepSeek 官方 API Key

如果尚未安装 pnpm：

```bash
npm install -g pnpm
```

## 本地运行

### 1. 下载并安装依赖

```bash
git clone <STEM-Map 仓库地址>
cd STEM-Map
pnpm install
```

### 2. 创建本地环境配置

复制模板：

```bash
cp .env.example .env.local
```

打开 `.env.local`，只需要填写：

```env
DEEPSEEK_API_KEY=你的完整DeepSeek_API_Key
```

默认配置已经设为：

```env
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
DEEPSEEK_MODELS=deepseek-v4-flash
DEFAULT_MODEL=deepseek:deepseek-v4-flash
```

不要把真实 Key 写入 `.env.example`、README 或任何源代码，也不要提交 `.env.local`。

### 3. 启动网站

```bash
pnpm dev
```

打开：

- 首页：<http://localhost:3000>
- 学习路径：<http://localhost:3000/learning-path>

修改 `.env.local` 后必须重新启动开发服务器。

## 使用方法

1. 在首页输入 STEM 学习目标，例如“我是一名小学生，想从零学习人工智能并完成一个图像识别项目”。
2. 点击“生成学习路径”。
3. 等待系统生成完整路径并逐节点核对资料库。
4. 查看资料库匹配节点和 AI 补充节点。
5. 点击页面底部“学习同伴”，选择当前节点并实时提问。

## 资料库匹配逻辑

系统会对学习节点的标题、主题和资源主题进行关键词与短语匹配：

- 有明确主题匹配或足够强的标题/主题重合时，使用资料库资源。
- 仅在描述中出现宽泛通用词时，不视为有效匹配。
- 找不到可靠资源时，明确标记“资料库暂无匹配”，并生成 AI 学习内容。
- 历史活动或开放状态不明确的资源会提示使用前确认，不虚构原文不存在的网址。

当前 `data/learning-path/activity-catalog.json` 包含 43 条活动与资源记录。资料来源和重新导入方法见 `data/learning-path/README.md`。

## 学习同伴

学习同伴会接收：

- 整体学习目标；
- 当前完整学习路径；
- 当前选中的学习节点；
- 已有对话上下文。

因此它可以解释当前节点、回答“为什么这样学”、生成小练习，并根据学习者的回答继续指导，而不是一个脱离路径的普通聊天窗口。

## 视频内容说明

未匹配资料库的节点会生成可直接使用的短视频脚本和画面提示词。真正生成视频文件需要额外配置视频生成服务；未配置时，文字学习内容、学习建议、路径规划和学习同伴仍可完整运行。

## 测试与构建

```bash
# 单元测试
pnpm test

# 类型检查
pnpm exec tsc --noEmit

# 代码检查
pnpm lint

# 生产构建
pnpm build
```

## 常见问题

### Authentication Fails / API Key invalid

确认 `.env.local` 中的 Key 完整、没有引号和首尾空格，然后重启 `pnpm dev`。本项目会优先使用服务器端 DeepSeek 配置，并清理浏览器中残留的 DeepSeek Key。

### Insufficient Balance

Key 已被识别，但 DeepSeek API 账户余额不足。补充额度后重新生成即可。

### 页面提示没有学习目标

返回首页输入目标，再点击“生成学习路径”。不要直接在新浏览器会话中打开 `/learning-path`。

## 安全说明

- `.env.local`、`.env*`、`server-providers*.yml` 已加入 Git 忽略规则。
- 仓库只提供空白 `.env.example`。
- 上传前应再次进行密钥扫描。
- 如果 Key 曾出现在公开仓库、聊天截图或日志中，应立即在 DeepSeek 控制台撤销并重新创建。

## 来源与许可证

本项目以 OpenMAIC 为基础，增加 STEM 学习路径、资料库匹配、AI 节点内容补充和实时学习同伴功能。原项目许可证见 [LICENSE](LICENSE)。

