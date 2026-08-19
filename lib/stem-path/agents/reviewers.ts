import { skillProgressionRank } from '../skill-goals';
import {
  reviewResultSchema,
  type LearnerProfile,
  type LearningPath,
  type ReviewIssue,
  type ReviewResult,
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
  const genericReasons = path.stages.filter(
    (stage) => !profile.interests.some((interest) => stage.fitReason.includes(interest)),
  );
  if (genericReasons.length > 0) {
    issues.push({
      issueId: 'general-profile-fit-reason',
      severity: 'major',
      stageIds: genericReasons.map((stage) => stage.stageId),
      description: '部分技能目标没有说明与学习者画像的关系。',
      evidence: 'fitReason 未引用学习者已经提供的兴趣方向。',
      recommendation: '仅补充抽象的画像匹配理由，不增加课程、活动、任务或资源。',
    });
  }
  return makeResult('general', issues, ['路径只包含固定词表中的技能目标'], {
    personalization: issues.length ? 65 : 95,
    contractClarity: 100,
  });
}

export async function runContentExpert(path: LearningPath): Promise<ReviewResult> {
  const missingPrerequisites = path.stages
    .slice(1)
    .filter((stage, index) => !stage.prerequisiteSkillGoals.includes(path.stages[index].skillGoal));
  const issues: ReviewIssue[] = missingPrerequisites.length
    ? [
        {
          issueId: 'content-skill-prerequisite-chain',
          severity: 'major',
          stageIds: missingPrerequisites.map((stage) => stage.stageId),
          description: '后续技能目标没有显式承接前一技能目标。',
          evidence: 'prerequisiteSkillGoals 未包含路径中的前一项技能。',
          recommendation: '把前一项固定技能目标写入 prerequisiteSkillGoals，不补充具体知识内容。',
        },
      ]
    : [];
  return makeResult('content-expert', issues, ['技能目标来自统一词表'], {
    vocabularyCompliance: 100,
    prerequisiteCorrectness: issues.length ? 55 : 100,
  });
}

export async function runLearningScientist(path: LearningPath): Promise<ReviewResult> {
  const regressiveStages = path.stages
    .slice(1)
    .filter(
      (stage, index) =>
        skillProgressionRank(stage.skillGoal) < skillProgressionRank(path.stages[index].skillGoal),
    );
  const issues: ReviewIssue[] = regressiveStages.length
    ? [
        {
          issueId: 'science-skill-progression',
          severity: 'major',
          stageIds: regressiveStages.map((stage) => stage.stageId),
          description: '技能目标序列出现由高阶返回基础层级的跳跃。',
          evidence: '相邻技能的抽象层级没有保持稳定递进。',
          recommendation: '只调整固定技能目标的顺序，使其从基础走向应用或综合。',
        },
      ]
    : [];
  return makeResult(
    'learning-scientist',
    issues,
    ['每个阶段只定义一个技能目标，认知负担边界清晰'],
    {
      progression: issues.length ? 55 : 95,
      cognitiveLoad: path.stages.length <= 4 ? 95 : 80,
    },
  );
}
