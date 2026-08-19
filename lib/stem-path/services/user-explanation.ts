import {
  userExplanationSchema,
  type LearnerProfile,
  type LearningPath,
  type LearningSciencePrinciple,
  type UserExplanation,
} from '../schemas';

function principleApplication(principleId: string): string {
  if (principleId === 'scaffolding') return '用于安排技能从基础层级逐步走向综合层级。';
  if (principleId === 'retrieval-feedback') return '用于强调后续技能对前序能力的承接。';
  if (principleId === 'reflection-transfer') return '用于把综合与迁移型能力放在路径后段。';
  if (principleId === 'cognitive-load') return '用于限制每个阶段只包含一个技能目标。';
  return '用于检查技能目标的递进关系，不生成具体学习内容。';
}

export function buildUserExplanation(params: {
  path: LearningPath;
  profile: LearnerProfile;
  principles: LearningSciencePrinciple[];
}): UserExplanation {
  const { path, profile, principles } = params;
  const usedPrincipleIds = new Set(path.rationale.learningSciencePrinciples ?? []);
  const usedPrinciples = principles.filter((principle) =>
    usedPrincipleIds.has(principle.principleId),
  );
  const profileMatches = [
    `围绕兴趣：${profile.interests.join('、')}`,
    `结合已有基础：${profile.currentKnowledge.join('、') || '未提供'}`,
    `回应目标：${profile.learningGoals.join('、')}`,
  ];
  const allStageIds = path.stages.map((stage) => stage.stageId);

  return userExplanationSchema.parse({
    summary: `这条路径把学习者需求整理为 ${path.stages.length} 个有顺序的技能型学习目标。`,
    whyThisPathFitsYou: profileMatches,
    whyThisOrderWasChosen: path.rationale.sequencingReasons,
    learningPrinciplesUsed: usedPrinciples.map((principle) => ({
      principle: principle.name,
      plainLanguageExplanation: principleApplication(principle.principleId),
      pathStageIds: allStageIds,
    })),
    profileMatches,
    stageRationales: path.stages.map((stage) => ({
      stageId: stage.stageId,
      skillGoal: stage.skillGoal,
      rationale: stage.fitReason,
    })),
    principlesUsed: usedPrinciples.map((principle) => ({
      principleId: principle.principleId,
      application: principleApplication(principle.principleId),
      stageIds: allStageIds,
    })),
    caveats: [
      'Feature 1 只给出技能目标和顺序，不生成课程、知识内容、活动、任务或资源。',
      '线上和线下资源应由后续模块按同一技能目标词表匹配。',
    ],
  });
}
