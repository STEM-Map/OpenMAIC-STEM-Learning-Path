import {
  reviewResultSchema,
  type LearnerProfile,
  type LearningPath,
  type ReviewIssue,
  type ReviewResult,
  type StemResource,
} from '../schemas';

function makeResult(
  reviewer: ReviewResult['reviewer'],
  issues: ReviewIssue[],
  strengths: string[],
  dimensions: Record<string, number>,
): ReviewResult {
  return reviewResultSchema.parse({
    reviewer,
    overallScore: Math.round(
      Object.values(dimensions).reduce((sum, score) => sum + score, 0) /
        Object.keys(dimensions).length,
    ),
    dimensionScores: dimensions,
    strengths,
    issues,
    mustFix: issues.filter((issue) => issue.severity !== 'minor').map((issue) => issue.issueId),
    optionalImprovements: issues
      .filter((issue) => issue.severity === 'minor')
      .map((issue) => issue.issueId),
  });
}

export async function runGeneralCritic(
  path: LearningPath,
  profile: LearnerProfile,
): Promise<ReviewResult> {
  const issues: ReviewIssue[] = [];
  const vague = path.stages.filter((stage) =>
    stage.completionEvidence.some((item) => item === '完成活动记录'),
  );
  if (vague.length > 0) {
    issues.push({
      issueId: 'general-specific-evidence',
      severity: 'major',
      stageIds: vague.map((stage) => stage.stageId),
      description: '完成证据过于笼统，无法判断目标是否达成。',
      evidence: '阶段只要求“完成活动记录”，没有作品、数据或解释标准。',
      recommendation: '为每个阶段增加可检查成果和一条基于反馈的修改说明。',
    });
  }
  const plannedHours = path.stages.reduce((sum, stage) => sum + stage.estimatedTimeHours, 0);
  const budget = profile.weeklyTimeBudgetHours * path.estimatedDurationWeeks;
  if (plannedHours > budget + 0.01) {
    issues.push({
      issueId: 'general-time-budget',
      severity: 'critical',
      stageIds: path.stages.map((stage) => stage.stageId),
      description: '总估时超过学习者的时间预算。',
      evidence: `计划 ${plannedHours} 小时，预算 ${budget} 小时。`,
      recommendation: '缩短活动或延长周期，不得超过总预算。',
    });
  }
  return makeResult('general', issues, ['主题、年龄和周时间预算已写入路径'], {
    personalization: issues.length ? 72 : 92,
    feasibility: plannedHours <= budget ? 92 : 45,
  });
}

export async function runContentExpert(path: LearningPath): Promise<ReviewResult> {
  const missingPrerequisites = path.stages
    .slice(1)
    .filter((stage) => stage.prerequisites.length === 0);
  const issues: ReviewIssue[] = missingPrerequisites.length
    ? [
        {
          issueId: 'content-prerequisite-chain',
          severity: 'major',
          stageIds: missingPrerequisites.map((stage) => stage.stageId),
          description: '后续阶段没有显式依赖前一阶段的成果。',
          evidence: 'prerequisites 为空，内容递进无法被机器检查。',
          recommendation: '把前一 stage id 写入 prerequisites，并在活动中安排先修回顾。',
        },
      ]
    : [];
  return makeResult('content-expert', issues, ['目标从基础理解走向应用项目'], {
    contentAccuracy: 90,
    prerequisiteCorrectness: issues.length ? 60 : 95,
  });
}

export async function runLearningScientist(
  path: LearningPath,
  resources: StemResource[],
): Promise<ReviewResult> {
  const issues: ReviewIssue[] = [];
  const feedbackStages = path.stages.filter((stage) =>
    [...stage.activities, ...stage.completionEvidence].some((text) => /反馈|修正|改进/.test(text)),
  );
  if (feedbackStages.length < path.stages.length) {
    issues.push({
      issueId: 'science-feedback-loop',
      severity: 'major',
      stageIds: path.stages
        .filter((stage) => !feedbackStages.includes(stage))
        .map((stage) => stage.stageId),
      description: '部分阶段缺少反馈—修正闭环。',
      evidence: '活动和完成证据没有说明学习者如何获得反馈并修改成果。',
      recommendation: '每阶段加入具体反馈来源、修正动作和前后对照证据。',
    });
  }
  const finalStage = path.stages.at(-1)!;
  if (
    ![...finalStage.activities, ...finalStage.completionEvidence].some((text) =>
      /迁移|新情境|反思|局限/.test(text),
    )
  ) {
    issues.push({
      issueId: 'science-reflection-transfer',
      severity: 'major',
      stageIds: [finalStage.stageId],
      description: '末阶段没有反思或迁移任务。',
      evidence: '完成后只提交成果，没有解释策略、局限或新情境应用。',
      recommendation: '要求记录关键修改及证据，并在新数据或新场景中复用方法。',
    });
  }
  return makeResult(
    'learning-scientist',
    issues,
    [`使用了 ${new Set(path.stages.flatMap((stage) => stage.resourceIds)).size} 个落库资源`],
    {
      activeLearning: resources.some((resource) =>
        resource.tags?.some((tag) => ['hands-on', 'project-based'].includes(tag)),
      )
        ? 90
        : 65,
      feedbackAndReflection: issues.length ? 55 : 95,
    },
  );
}
