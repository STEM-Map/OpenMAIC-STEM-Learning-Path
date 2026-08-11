# STEM 个性化学习路径 Multi-Agent 原型架构

## 1. 目标与范围

原型面向上海青少年，把 learner profile 与经过校验的候选资源转换为可执行、可审查、可修订和可解释的学习路径。模块位于 `lib/stem-path`，不修改 OpenMAIC 原有课堂业务。

Feature 1 不依赖任何 theory fixture。Feature 2 因未发现用户提供的理论材料而保持暂停；当前只有 mock-only 接口与 runner smoke test。

## 2. 工作流

```text
validate input
  → select/rank catalog resources
  → Path Generator produces V1
  → [General Critic | STEM Expert | Learning Scientist] in parallel
  → deterministic Review Aggregator
  → Path Reviser produces V2
  → deterministic evaluator
  → if below threshold and revision budget remains: review/revise to V3
  → save artifact and user explanation
```

工作流状态显式保存 `revisionCount`，并在入口把 `maxRevisions` 限制为 0–2。并行 review 只读取同一个冻结版本；aggregator 按严重性、stage、reviewer 和 issue id 排序，合并重复建议，保留冲突，不调用模型。

## 3. 目录

```text
lib/stem-path/
  schemas/
  agents/
  workflow/
  services/
  evaluation/
  prompts/
fixtures/stem-path/
inputs/learning_science_raw/       # 用户原始材料，只读
knowledge/learning_science/        # 整理后的可追溯结构化知识
scripts/
tests/stem-path/
examples/stem-path/
```

## 4. Agent 职责

- Path Generator/Reviser：生成 V1，并只根据聚合 brief 修改可追溯字段。
- General Critic：查完整性、可执行性、预算、画像匹配和依赖关系。
- STEM Content Expert：查内容顺序、先修知识、安全和学科准确性。
- Learning Scientist：Feature 1 使用任务定义中的通用质量维度；正式 Feature 2 只能使用已提供、已结构化的原则，不生成来源。
- Review Aggregator：纯函数；去重、冲突标注、must-fix 排序、形成 revision brief。

## 5. 数据与资源边界

所有数据使用 Zod。正常 `resourceIds` 必须属于候选目录；模型希望提出目录外资源时，只能写入 `externalSuggestions`，并标记未验证。模拟资源不伪造官方 URL，标题明确包含“模拟资源”。

## 6. 模型接缝

`StructuredAgentModel` 抽象返回已校验对象和调用指标。当前提供：

- 确定性 Agent 函数：默认、离线；用于 Feature 1 流程与回归测试。
- `OpenMaicStructuredModel`：可选，复用 OpenMAIC 的模型解析与 AI SDK；输出先 JSON 修复，再 Zod 校验。

无论后端为何种实现，workflow、aggregator、scorer、artifact store 都保持一致。

## 7. 工件与可观测性

每个 run 保存：

- manifest：schema version、backend/model、condition、case、seed、开始/结束时间；
- theory context：`none | mock | formal`、source files、formal experiment 标记与警告；
- candidate resources；
- V1；
- 每个 reviewer 的原始 review；
- 聚合 brief；
- 每次修订后的 V2/V3；
- V1 与 final 的评分；
- 每个版本 diff；
- 每次 Agent 调用的 token、latency、retry、error；
- 最终停止原因；
- 用户可见解释。

默认保存到 `artifacts/stem-path/<run-id>/run.json`。示例工件另存于 `examples/stem-path`，便于在不执行模型时检查。

## 8. 终止与失败

- schema 失败：模型调用最多按配置重试，随后 run 失败并保存错误；
- reviewer 失败：记录失败；其他 review 仍可聚合，但少于两个成功 reviewer 时 run 不通过质量门；
- 达到质量阈值：停止；
- 达到 `maxRevisions`：停止并标记 `revision_limit`；
- 无 must-fix：即使分数略低也可停止为 `no_actionable_review`，避免空修订循环。
