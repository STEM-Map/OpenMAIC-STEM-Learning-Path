import {
  userExplanationSchema,
  type LearnerProfile,
  type LearningPath,
  type LearningSciencePrinciple,
  type StemResource,
  type UserExplanation,
} from '../schemas';

export function buildUserExplanation(params: {
  path: LearningPath;
  profile: LearnerProfile;
  resources: StemResource[];
  principles: LearningSciencePrinciple[];
}): UserExplanation {
  const { path, profile, resources, principles } = params;
  const usedResourceIds = new Set(path.stages.flatMap((stage) => stage.resourceIds));
  const usedPrincipleIds = new Set(path.rationale.learningSciencePrinciples ?? []);
  const usedResources = resources.filter((resource) => usedResourceIds.has(resource.resourceId));
  const usedPrinciples = principles.filter((principle) =>
    usedPrincipleIds.has(principle.principleId),
  );
  const profileMatches = [
    `围绕兴趣：${profile.interests.join('、')}`,
    `采用偏好方式：${profile.preferredLearningModes.join('、')}`,
    ...(profile.location?.district ? [`线下资源优先匹配 ${profile.location.district}`] : []),
  ];
  const principleApplications = usedPrinciples.map((principle) => {
    const stageIds = path.stages
      .filter((stage) =>
        stage.activities.some((activity) =>
          principle.principleId === 'retrieval-feedback'
            ? /反馈|检索|回顾/.test(activity)
            : principle.principleId === 'reflection-transfer'
              ? /迁移|新情境|证据/.test(activity)
              : principle.principleId === 'scaffolding'
                ? /示例|检查表|阶段/.test(activity)
                : /预测|实验|制作|观察|分析/.test(activity),
        ),
      )
      .map((stage) => stage.stageId);
    const application =
      path.stages
        .flatMap((stage) => stage.activities)
        .find((activity) =>
          principle.principleId === 'retrieval-feedback'
            ? /反馈|检索|回顾/.test(activity)
            : principle.principleId === 'reflection-transfer'
              ? /迁移|新情境|证据/.test(activity)
              : principle.principleId === 'scaffolding'
                ? /示例|检查表|阶段/.test(activity)
                : /预测|实验|制作|观察|分析/.test(activity),
        ) ?? principle.summary;
    return { principle, application, stageIds };
  });
  return userExplanationSchema.parse({
    summary: `这条 ${path.estimatedDurationWeeks} 周路径把“${profile.learningGoals.join('；')}”拆成 ${path.stages.length} 个可检查阶段，并控制在每周 ${profile.weeklyTimeBudgetHours} 小时的预算内。`,
    whyThisPathFitsYou: profileMatches,
    whyTheseResourcesWereSelected: usedResources.map(
      (resource) =>
        `${resource.title}支持：${resource.learningOutcomes?.join('、') ?? resource.description}`,
    ),
    whyThisOrderWasChosen: path.rationale.sequencingReasons,
    learningPrinciplesUsed: principleApplications.map(({ principle, application, stageIds }) => ({
      principle: principle.name,
      plainLanguageExplanation: application,
      pathStageIds: stageIds,
    })),
    profileMatches,
    stageRationales: path.stages.map((stage) => ({
      stageId: stage.stageId,
      rationale: `${stage.title}先完成“${stage.objective}”，并以“${stage.completionEvidence[0]}”作为可检查证据。`,
    })),
    principlesUsed: principleApplications.map(({ principle, application, stageIds }) => ({
      principleId: principle.principleId,
      application,
      stageIds,
    })),
    resourceRationales: usedResources.map((resource) => ({
      resourceId: resource.resourceId,
      rationale: `${resource.title}支持：${resource.learningOutcomes?.join('、') ?? resource.description}`,
    })),
    caveats: [
      '资源目录为原型模拟数据，正式推荐前需核验开放时间、费用、名额与安全要求。',
      ...(path.externalSuggestions?.length
        ? ['外部建议尚未验证，未作为目录资源写入正常路径。']
        : []),
    ],
  });
}
