# OpenMAIC Harness 评估

## 1. 结论

OpenMAIC 没有一个可直接套用到任意领域的统一 evaluation harness。它有一组质量较高、但面向具体功能的 runner。最接近通用 harness 的是 `eval/pbl-v2-planner/runner.ts`：它支持 A/B 条件、结构完成门、LLM 质量评委、运行工件、JSON/Markdown/HTML 报告和延迟记录，但数据模型与 rubric 仍然绑定 PBL planner。

本原型复用这些 runner 的实验组织方式，不继承其领域 schema 与评分结论。

## 2. 已有评测资产

| Runner | 运行真实链路 | 判分方式 | 可复用部分 |
| --- | --- | --- | --- |
| `eval/orchestration/runner.ts` | Director | 确定性 END-rate 分类 | A/B、多样本、阈值 |
| `eval/orchestration/answering-runner.ts` | Director | 路由正确性规则 | 针对单一失败模式的回归测试 |
| `eval/orchestration/answer-content-runner.ts` | Agent + parser | LLM judge | 真实生成与 judge 分离 |
| `eval/pbl-v2-planner/runner.ts` | PBL planner | 结构门 + 可完成性 judge + 12 维质量 judge | 最完整的工件与报告模式 |
| `eval/outline-language/runner.ts` | 大纲生成 | LLM judge | 语言约束评测 |
| `eval/whiteboard-layout/runner.ts` | 完整 UI/动作引擎 | 截图 + VLM judge | 端到端可视评测与延迟 |

`vitest.eval.config.ts` 为 `*.eval.test.ts` 预留了配置，但当前主要 eval 仍是独立 CLI runner，而不是统一的 eval test suite。

## 3. Harness 能力矩阵

| 能力 | OpenMAIC 现状 | STEM 原型需要 |
| --- | --- | --- |
| 测试用例集合 | 各 runner 自有 fixtures | 三类 learner profile + 固定资源目录 |
| 多条件比较 | 多数 runner 支持 A/B | baseline + 4 个计划中的学习科学条件 |
| 重复运行 | 部分支持 samples | 固定 repeats、seed、condition 顺序 |
| 结构校验 | PBL 较强，其他混合 | 所有边界 Zod |
| 确定性指标 | END-rate、结构门等 | 约束满足、资源合法、阶段可追溯等 |
| LLM judge | 多个 runner 自定义 | 可选；与确定性分数分栏 |
| Token/延迟 | 部分报告延迟 | 每次调用 token、延迟、重试、错误 |
| 中间工件 | PBL/白板较完整 | V1、reviews、brief、V2/V3、diff、score |
| 可重放性 | runner 自定义 | manifest + backend/model/seed/schema version |
| 统计推断 | 很少 | 原型只做描述统计，不声称显著性 |

## 4. 复用方案

### 4.1 复用

- `eval/shared/run-dir.ts` 的时间戳运行目录思想；
- `eval/shared/markdown-report.ts` 的可读报告输出思想；
- PBL runner 的“先结构门、再质量评估”顺序；
- whiteboard runner 的调用级 latency/error 记录；
- orchestration runner 的条件对照和失败阈值。

### 4.2 新增

- `ExperimentCondition = baseline | direct | structured | few-shot | theory-retrieval`；
- 独立的 `StemEvaluation` 与 `WorkflowArtifact` schema；
- 同时评 V1 与最终版本，避免只展示最终成功结果；
- 确定性 scorer，覆盖画像匹配、资源合法性、阶段完整性、反馈/反思/迁移、年龄与预算；
- 对真实模型可选的 LLM judge，但不把 judge 当作唯一真值；
- condition-level 聚合与 paired delta；
- 用户可见解释，必须引用实际阶段活动、证据和原则。

## 5. 防止“假实验”的约束

当前没有真实理论材料，正式 Feature 2 已暂停。显式 mock backend/fixture 只用于：

1. 验证工作流拓扑、schema、终止条件和工件保存；
2. 验证四种现有 condition 接口会改变实际路径字段；
3. 为接入真实模型提供可重复回归基线。

mock 输出不是正式实验结果，不能证明学习科学 prompt 在真实 LLM 上提高质量。真实实验还必须先有用户提供且经整理复核的理论材料，再配置 provider/model、固定模型版本与参数、平衡 condition 顺序、多次重复，并把确定性指标与 LLM judge 分开报告。

## 6. 建议门槛

- 硬门：schema 有效、资源 ID 合法、review 指向有效 stage、修订不超过两轮；
- 约束门：年龄、地点、时间预算与模式无明显冲突；
- 质量门：总分至少 80/100，且任何单维不得低于 2/5；
- 实验判据：structured/few-shot 必须在路径活动或完成证据上与 baseline 存在结构差异；仅 rationale 变化判为失败；
- 发布判据：三类测试画像均通过硬门，CLI 重复运行在相同 seed/backend 下稳定。
