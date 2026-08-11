import {
  learningPathSchema,
  publicPlanningBriefSchema,
  type ExperimentCondition,
  type LearnerProfile,
  type LearningPath,
  type LearningPathStage,
  type PublicPlanningBrief,
  type RevisionBrief,
  type StemResource,
} from '../schemas';

export interface GeneratedPath {
  path: LearningPath;
  planningBrief?: PublicPlanningBrief;
}

function domain(profile: LearnerProfile): 'robotics' | 'ai' | 'environment' {
  const text = [...profile.interests, ...profile.learningGoals].join(' ');
  if (/机器人|机械|传感器/.test(text)) return 'robotics';
  if (/环境|生态|水质/.test(text)) return 'environment';
  return 'ai';
}

const domainCopy = {
  robotics: {
    titles: ['认识输入与输出', '搭建并测试', '改进避障作品', '迁移到新场景'],
    objectives: [
      '用自己的话解释传感器、规则和马达之间的关系',
      '完成一个最小可运行搭建并收集测试结果',
      '根据测试证据改进避障规则',
      '把控制方法迁移到一个不同障碍布局',
    ],
  },
  ai: {
    titles: ['从数据到问题', '建立机器学习概念', '训练与误差分析', '发布数据项目'],
    objectives: [
      '把学习目标转化为可分析的数据问题',
      '解释特征、标签、训练和验证',
      '完成基线模型并分析至少两类错误',
      '用新样本检验结论并发布项目说明',
    ],
  },
  environment: {
    titles: ['提出可观察问题', '附近实地观察', '整理证据', '解释与迁移'],
    objectives: [
      '区分观察、问题与推断',
      '在附近路线完成安全、结构化的观察记录',
      '比较记录并形成有证据的初步结论',
      '向同伴解释局限并提出下一次观察方案',
    ],
  },
} as const;

function buildPlanningBrief(
  profile: LearnerProfile,
  resources: StemResource[],
): PublicPlanningBrief {
  return publicPlanningBriefSchema.parse({
    learnerNeeds: [
      `${profile.age} 岁，活动需年龄适宜`,
      `每周不超过 ${profile.weeklyTimeBudgetHours} 小时`,
      ...profile.preferredLearningModes.map((mode) => `偏好 ${mode}`),
    ],
    priorKnowledge: profile.currentKnowledge,
    learningObjectives: profile.learningGoals,
    prerequisiteChain: ['连接已有知识', '小型示范/实验', '独立项目', '迁移与解释'],
    cognitiveLoad: '每阶段聚焦一个核心变化，并用清晰完成标准限制任务范围。',
    scaffolding: ['先提供示例或观察表', '中段使用检查表', '末段独立完成变体'],
    activeLearningMechanism: ['先预测再测试', '制作、观察或分析可检查的作品'],
    feedbackMechanism: ['每阶段包含一次自检或同伴反馈', '下一阶段开头修正一个错误'],
    motivationSupport: [`围绕兴趣：${profile.interests.join('、')}`, '保留可展示的小成果'],
    transferOrReflection: ['记录一次关键修改及证据', '在新数据或新场景中复用方法'],
    resourceJustification: resources.map(
      (resource) =>
        `${resource.resourceId}：${resource.learningOutcomes?.join('、') ?? resource.description}`,
    ),
  });
}

/**
 * Mock-only condition shaping used to exercise the deferred experiment
 * interfaces. It is not derived from research materials and must not be used
 * as a formal Feature 2 implementation.
 */
function stageActivities(
  condition: ExperimentCondition,
  objective: string,
  index: number,
): string[] {
  if (condition === 'baseline') {
    return [`阅读或观看候选资源，了解：${objective}`, '完成本阶段练习或制作'];
  }
  if (condition === 'direct') {
    return [
      `不用查看资料，先写下关于“${objective}”的两个已有认识`,
      '先预测结果，再用候选资源完成一次短实验',
      '根据即时反馈修正一个错误',
    ];
  }
  if (condition === 'structured') {
    return [
      index === 0 ? '使用示例和检查表完成一个低门槛尝试' : '先用 3 分钟检索上阶段关键概念',
      `完成聚焦任务：${objective}`,
      '与检查表或同伴反馈对照，记录一次具体修改',
    ];
  }
  return [
    '先指出一个类似“连续观看后直接做大项目”的反例风险',
    `先预测、再完成小型实践：${objective}`,
    '根据反馈改进，并把方法用于一个稍有变化的新例子',
  ];
}

export function generatePathV1(params: {
  profile: LearnerProfile;
  resources: StemResource[];
  condition: ExperimentCondition;
}): GeneratedPath {
  const { profile, resources, condition } = params;
  if (condition === 'theory-retrieval') {
    throw new Error(
      'theory-retrieval is deferred until validated structured knowledge is available',
    );
  }
  const copy = domainCopy[domain(profile)];
  const duration = profile.targetDurationWeeks ?? 6;
  const stageCount = condition === 'baseline' || condition === 'direct' ? 3 : 4;
  const resourceOrder = condition === 'few-shot' ? [...resources].reverse() : resources;
  const totalHours = profile.weeklyTimeBudgetHours * duration;
  // Round down so per-stage presentation never pushes the total above the hard budget.
  const hoursPerStage = Math.max(0.5, Math.floor((totalHours / stageCount) * 100) / 100);

  const stages: LearningPathStage[] = Array.from({ length: stageCount }, (_, index) => {
    const resource = resourceOrder[index % resourceOrder.length];
    const stageId = `stage-${index + 1}`;
    return {
      stageId,
      title: copy.titles[index],
      objective: copy.objectives[index],
      resourceIds: resource ? [resource.resourceId] : [],
      activities: stageActivities(condition, copy.objectives[index], index),
      expectedLearningOutcomes: [copy.objectives[index]],
      estimatedTimeHours: hoursPerStage,
      prerequisites: index === 0 || condition === 'baseline' ? [] : [`stage-${index}`],
      completionEvidence:
        condition === 'baseline'
          ? ['完成活动记录']
          : [
              `一份可检查的${domain(profile) === 'ai' ? '代码/图表' : '作品/观察记录'}`,
              '一段说明反馈如何改变结果的文字',
            ],
    };
  });

  const principles =
    condition === 'baseline'
      ? undefined
      : condition === 'direct'
        ? ['retrieval-feedback', 'active-learning']
        : ['scaffolding', 'retrieval-feedback', 'active-learning', 'reflection-transfer'];

  const path = learningPathSchema.parse({
    pathId: `${profile.learnerId}-${condition}`,
    learnerSummary: `${profile.age} 岁；兴趣为${profile.interests.join('、')}；每周 ${profile.weeklyTimeBudgetHours} 小时；偏好${profile.preferredLearningModes.join('、')}。`,
    pathGoal: profile.learningGoals.join('；'),
    estimatedDurationWeeks: duration,
    stages,
    rationale: {
      profileFactors: [
        `年龄 ${profile.age}`,
        `每周时间 ${profile.weeklyTimeBudgetHours} 小时`,
        ...profile.preferredLearningModes,
      ],
      resourceSelectionReasons: resources.map(
        (resource) => `${resource.resourceId} 与目标、年龄或地点约束匹配`,
      ),
      sequencingReasons: [
        condition === 'baseline'
          ? '从了解概念到完成作品'
          : '从已有知识检索到短实践、反馈、独立应用与迁移',
      ],
      learningSciencePrinciples: principles,
    },
    assumptions: ['模拟资源在计划周期内可用，正式部署前需要运营人员复核'],
    warnings: resources.some((resource) => resource.tags?.includes('adult-supervision'))
      ? ['线下工具或实地活动需要成人陪同并遵守场地安全要求']
      : [],
    version: 1,
  });

  return {
    path,
    planningBrief: condition === 'structured' ? buildPlanningBrief(profile, resources) : undefined,
  };
}

export function revisePath(params: {
  path: LearningPath;
  brief: RevisionBrief;
  profile: LearnerProfile;
}): LearningPath {
  const issueIds = params.brief.mustFix.map((issue) => issue.issueId);
  const stages = params.path.stages.map((stage, index) => ({
    ...stage,
    prerequisites: index === 0 ? [] : [`stage-${index}`],
    activities: [
      ...stage.activities,
      '使用检查表或同伴意见获得一次具体反馈，并据此修正成果',
      index === params.path.stages.length - 1
        ? '写下关键修改、证据与一个可迁移的新情境'
        : '用 3 分钟从记忆中回顾本阶段关键概念',
    ],
    completionEvidence: [
      `${stage.title}的可检查作品、代码、图表或观察记录`,
      '反馈前后对照及一条基于证据的修改说明',
    ],
  }));

  return learningPathSchema.parse({
    ...params.path,
    version: params.path.version + 1,
    stages,
    rationale: {
      ...params.path.rationale,
      sequencingReasons: [
        ...params.path.rationale.sequencingReasons,
        '根据并行评审加入显式先修关系、反馈检查点与末段迁移反思',
      ],
      learningSciencePrinciples: params.path.rationale.learningSciencePrinciples?.length
        ? [...new Set(params.path.rationale.learningSciencePrinciples)]
        : undefined,
    },
    warnings: [
      ...params.path.warnings,
      ...(params.profile.weeklyTimeBudgetHours <= 1.5
        ? ['按每周预算分次完成；任一单次活动不得超过 90 分钟']
        : []),
    ],
    appliedIssueIds: [...new Set([...(params.path.appliedIssueIds ?? []), ...issueIds])],
  });
}
