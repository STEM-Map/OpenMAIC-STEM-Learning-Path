# STEM 技能型学习路径 Multi-Agent 架构

## 1. 目标与边界

Feature 1 只把 learner profile 转换为有顺序、可评审、可修订的技能目标路径。具体知识内容、课程、活动、任务、完成证据、时间安排以及线上/线下资源全部属于后续模块，不进入 V1、V2 或后续修订版本。

## 2. 工作流

```text
validate learner profile
  → Path Generator produces skill-goal V1
  → [General Critic | Content Expert | Learning Scientist] in parallel
  → deterministic Review Aggregator
  → Path Reviser produces V2
  → deterministic skill-path evaluator
  → if below threshold and revision budget remains: review/revise once more
  → save artifact and user explanation
```

工作流保留显式版本、并行评审、确定性聚合、字段级 diff 和最多两次修订的工程边界。

## 3. 数据契约

技能目标必须是以下九个值之一：

`Vibe Coding｜计算思维—问题分解｜计算思维—抽象与建模｜计算思维—测试与调试｜工程设计｜科学探究｜数据分析｜跨学科连接｜前沿视野`

每个 stage 使用严格 Zod Schema，只允许：

- `stageId`
- `skillGoal`
- `prerequisiteSkillGoals`
- `fitReason`

未知字段会被拒绝；`prerequisiteSkillGoals` 只能引用数组中更早出现的技能目标。

## 4. Agent 职责

- Path Generator：根据画像选择并排列固定技能目标。
- General Critic：检查画像匹配和抽象说明，不要求具体内容。
- Content Expert：检查技能前置关系和词表合规性。
- Learning Scientist：检查技能层级、认知负担和递进，不要求活动或完成证据。
- Review Aggregator：纯函数合并问题、保留来源和冲突。
- Path Reviser：只能修改技能选择、顺序、前置技能或抽象匹配理由。

## 5. Feature 1 与 Feature 2 的接口

Feature 1 输出 `skillGoal`。Feature 2 后续用同一个固定值与资源的“可支持的学习目标”字段匹配，再附加资源详情。

Feature 1 不读取候选资源目录，不包含 `resourceIds`，也不为没有资源的节点生成替代教学内容。

## 6. 评分

确定性评分覆盖：

- 画像匹配；
- 固定词表合规；
- 顺序连贯性；
- 前置技能正确性；
- 能力递进；
- 节点数量与认知负担；
- 个性化理由；
- 解释忠实性；
- 技能覆盖度。

资源相关性、资源多样性、资源合法性和活动完成证据不再属于 Feature 1 评分。

## 7. 工件与验证

`WorkflowArtifact` 使用 `schemaVersion: 2.0.0`，保留 versions、review rounds、revision briefs、diffs、evaluations、calls、stop reason 和 explanation。

测试必须证明：

- 所有版本只使用固定技能词表；
- stage 不接受具体内容字段；
- 前置技能只引用更早节点；
- Reviewer issue 指向真实 stage；
- V2 应用全部 must-fix；
- 相同输入可重复得到相同业务结果。
