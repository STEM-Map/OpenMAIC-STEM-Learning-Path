import { inferSkillGoalSequence } from '../skill-goals';
import {
  learningPathSchema,
  publicPlanningBriefSchema,
  type ExperimentCondition,
  type LearnerProfile,
  type LearningPath,
  type LearningPathStage,
  type PublicPlanningBrief,
  type RevisionBrief,
  type SkillGoal,
} from '../schemas';

export interface GeneratedPath {
  path: LearningPath;
  planningBrief?: PublicPlanningBrief;
}

function buildPlanningBrief(profile: LearnerProfile, skillGoals: SkillGoal[]): PublicPlanningBrief {
  return publicPlanningBriefSchema.parse({
    learnerNeeds: [
      `${profile.age} 岁，技能递进需要符合当前发展阶段`,
      `兴趣方向：${profile.interests.join('、')}`,
    ],
    priorKnowledge: profile.currentKnowledge,
    desiredOutcomes: profile.learningGoals,
    targetSkillGoals: skillGoals,
    prerequisiteChain: skillGoals.map((goal, index) =>
      index === 0 ? `${goal}（起点）` : `${skillGoals[index - 1]} → ${goal}`,
    ),
    cognitiveLoad: '每个阶段只定义一个技能目标，避免同时引入多个能力层级。',
    scaffoldingPrinciples: ['先建立基础能力，再进入综合或验证型能力'],
    progressionPrinciples: ['后续技能显式承接前一技能', '路径只描述能力递进，不生成学习内容'],
    personalizationNotes: [
      `围绕兴趣：${profile.interests.join('、')}`,
      `回应目标：${profile.learningGoals.join('、')}`,
    ],
  });
}

function fitReason(profile: LearnerProfile, skillGoal: SkillGoal, index: number): string {
  const focus = profile.interests[index % profile.interests.length] ?? profile.learningGoals[0];
  return `“${skillGoal}”与学习者关注的“${focus}”相关，并位于本路径的第 ${index + 1} 个能力层级。`;
}

export function generatePathV1(params: {
  profile: LearnerProfile;
  condition: ExperimentCondition;
}): GeneratedPath {
  const { profile, condition } = params;
  if (condition === 'theory-retrieval') {
    throw new Error(
      'theory-retrieval is deferred until validated structured knowledge is available',
    );
  }

  const inferredSequence = inferSkillGoalSequence(profile);
  const stageCount = condition === 'baseline' || condition === 'direct' ? 3 : 4;
  const skillGoals = inferredSequence.slice(0, stageCount);
  const shouldDeclarePrerequisites = condition !== 'baseline';
  const stages: LearningPathStage[] = skillGoals.map((skillGoal, index) => ({
    stageId: `stage-${index + 1}`,
    skillGoal,
    prerequisiteSkillGoals: shouldDeclarePrerequisites && index > 0 ? [skillGoals[index - 1]] : [],
    fitReason: fitReason(profile, skillGoal, index),
  }));

  const principles =
    condition === 'baseline'
      ? undefined
      : condition === 'direct'
        ? ['skill-prerequisite-sequencing']
        : ['skill-prerequisite-sequencing', 'skill-level-scaffolding'];

  const path = learningPathSchema.parse({
    pathId: `${profile.learnerId}-${condition}`,
    learnerSummary: `${profile.age} 岁；兴趣为${profile.interests.join('、')}；已有基础为${profile.currentKnowledge.join('、') || '未提供'}。`,
    stages,
    rationale: {
      profileFactors: [
        `年龄 ${profile.age}`,
        `兴趣 ${profile.interests.join('、')}`,
        `目标 ${profile.learningGoals.join('、')}`,
      ],
      sequencingReasons: ['从基础认知或问题界定能力，逐步走向应用、综合或验证型能力'],
      learningSciencePrinciples: principles,
    },
    assumptions: ['Feature 1 只规划技能目标；具体知识、活动和资源由后续模块处理'],
    warnings: ['本路径不代表任何线上或线下资源当前可用'],
    version: 1,
  });

  return {
    path,
    planningBrief: condition === 'structured' ? buildPlanningBrief(profile, skillGoals) : undefined,
  };
}

export function revisePath(params: {
  path: LearningPath;
  brief: RevisionBrief;
  profile: LearnerProfile;
}): LearningPath {
  const issueIds = params.brief.mustFix.map((issue) => issue.issueId);
  const stages = params.path.stages.map((stage, index) => {
    const previousGoal = index === 0 ? undefined : params.path.stages[index - 1].skillGoal;
    return {
      ...stage,
      prerequisiteSkillGoals: previousGoal ? [previousGoal] : [],
      fitReason: previousGoal
        ? `“${stage.skillGoal}”承接“${previousGoal}”，并继续回应学习者的${params.profile.interests.join('、')}兴趣。`
        : `“${stage.skillGoal}”作为起点，与学习者的${params.profile.interests.join('、')}兴趣直接相关。`,
    };
  });

  return learningPathSchema.parse({
    ...params.path,
    version: params.path.version + 1,
    stages,
    rationale: {
      ...params.path.rationale,
      sequencingReasons: [
        ...params.path.rationale.sequencingReasons,
        '根据并行评审补全技能之间的显式前置关系，并保持由基础到综合的递进',
      ],
    },
    warnings: [...params.path.warnings],
    appliedIssueIds: [...new Set([...(params.path.appliedIssueIds ?? []), ...issueIds])],
  });
}
