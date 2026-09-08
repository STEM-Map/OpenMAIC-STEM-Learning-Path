# Feature 1 技能目标路径契约

## 运行边界

Feature 1 的网页 API 与独立 Multi-Agent 工作流都只生成技能目标和顺序。V1、V2 以及后续修订不得包含具体知识、课程、活动、任务、完成证据、时长、资源、链接或 AI 补充内容。

资源匹配属于 Feature 2。本次改动不修改 `data/learning-path/activity-catalog.json`，也不让 Feature 1 在资源缺失时生成替代教学内容。

## 固定技能词表

运行时只能使用以下九个值：

`Vibe Coding｜计算思维—问题分解｜计算思维—抽象与建模｜计算思维—测试与调试｜工程设计｜科学探究｜数据分析｜跨学科连接｜前沿视野`

“高阶计算思维”“开拓眼界”等可以作为解释性展示语言，但不能替代底层固定值。

## Stage JSON

每个 stage 严格只允许四个字段：

```json
{
  "stageId": "stage-2",
  "skillGoal": "Vibe Coding",
  "prerequisiteSkillGoals": ["计算思维—问题分解"],
  "fitReason": "承接问题分解能力，并回应学习者的人工智能兴趣。"
}
```

`prerequisiteSkillGoals` 只能引用同一路径中更早出现的固定技能目标。Schema 会拒绝未知字段、词表外目标、重复 stage ID 和指向后续目标的前置关系。

## Feature 2 接口

Feature 2 应以 `skillGoal` 为稳定连接键，将重新打标的教学资源附加到路径上。Feature 1 不读取或判断资源可用性，因此技能规划不会被线上/线下资源是否齐全所扭曲。

## 验证

```bash
pnpm exec vitest run tests/stem-path tests/learning-path
pnpm exec tsx scripts/run-feature1-demo.ts
pnpm exec tsc --noEmit
```
