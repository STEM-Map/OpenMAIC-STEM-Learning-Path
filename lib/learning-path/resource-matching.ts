import { z } from 'zod';
import {
  type LearnerProfile,
  type LearningPath,
  pathSchema,
  pathStageSchema,
  skillGoalSchema,
} from '@/lib/learning-path/workflow';

export const learningResourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  subjects: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  difficulty: z
    .enum(['beginner', 'basic', 'intermediate', 'advanced', 'pending', 'mixed'])
    .default('pending'),
  difficultyLabel: z.string().default('待确认'),
  prerequisiteRequirement: z
    .enum(['none', 'recommended', 'required', 'pending'])
    .default('pending'),
  prerequisiteRequirementLabel: z.string().default('待确认'),
  prerequisiteKnowledge: z.array(z.string()).default(['待确认']),
  deliveryMode: z.enum(['online', 'offline', 'hybrid']).default('online'),
  deliveryModeLabel: z.string().default('待确认'),
  activityFormats: z.array(z.string()).default(['待确认']),
  coreLearningActions: z.array(z.string()).default(['待确认']),
  majorTopics: z.array(z.string()).default(['待确认']),
  knowledgePoints: z.array(z.string()).default(['待确认']),
  supportedLearningGoals: z.array(skillGoalSchema).default([]),
  ageRange: z.object({ min: z.number(), max: z.number() }).optional(),
  organizer: z.string().default('待确认'),
  schedule: z.string().default('待确认'),
  location: z.string().default('待确认'),
  sourceUrls: z.array(z.string().url()).default([]),
  availabilityStatus: z
    .enum(['source-provided', 'requires-confirmation'])
    .default('requires-confirmation'),
  sourceUrl: z.string().url().optional(),
  verificationStatus: z.enum(['verified', 'historical-unverified']).optional(),
  sourceNote: z.string().optional(),
});

export const matchedResourceSchema = learningResourceSchema.extend({
  relevanceScore: z.number(),
  matchReasons: z.array(z.string()).min(1),
});

export const generatedNodeContentSchema = z
  .object({
    stageId: z.string().min(1),
    summary: z.string().min(1),
    learningGuidance: z.string().min(1),
    keyPoints: z.array(z.string()).min(1),
    practiceTask: z.string().min(1),
    videoTitle: z.string().min(1),
    videoScript: z.string().min(1),
    videoPrompt: z.string().min(1),
  })
  .strict();

export const stageAttachmentSchema = z
  .object({
    stageId: z.string().min(1),
    resources: z.array(matchedResourceSchema),
    generatedContent: generatedNodeContentSchema.optional(),
  })
  .strict();

export const learningPathViewModelSchema = z
  .object({
    title: z.string().min(1),
    summary: z.string().min(1),
    stages: z.array(
      pathStageSchema.safeExtend({
        resources: z.array(matchedResourceSchema),
        generatedContent: generatedNodeContentSchema.optional(),
      }),
    ),
    designPrinciples: z.array(z.string()),
  })
  .strict()
  .superRefine((viewModel, ctx) => {
    const skillPathResult = pathSchema.safeParse({
      title: viewModel.title,
      summary: viewModel.summary,
      stages: viewModel.stages.map(({ stageId, skillGoal, prerequisiteSkillGoals, fitReason }) => ({
        stageId,
        skillGoal,
        prerequisiteSkillGoals,
        fitReason,
      })),
    });
    if (!skillPathResult.success) {
      for (const issue of skillPathResult.error.issues) {
        ctx.addIssue({ code: 'custom', path: issue.path, message: issue.message });
      }
    }
  });

export type LearningResource = z.infer<typeof learningResourceSchema>;
export type MatchedResource = z.infer<typeof matchedResourceSchema>;
export type GeneratedNodeContent = z.infer<typeof generatedNodeContentSchema>;
export type StageAttachment = z.infer<typeof stageAttachmentSchema>;
export type PathStageViewModel = z.infer<typeof learningPathViewModelSchema>['stages'][number];
export type LearningPathViewModel = z.infer<typeof learningPathViewModelSchema>;

const STOP_TERMS = new Set([
  '学习',
  '课程',
  '活动',
  '项目',
  '学生',
  '能力',
  '目标',
  '基础',
  '科学',
  '体验',
  '完成',
  '一个',
  '围绕',
  '提升',
  'the',
  'and',
  'with',
]);

const normalise = (value: string) =>
  value
    .toLowerCase()
    .replace(/ai/g, '人工智能')
    .replace(/robotics?/g, '机器人');

const tokenise = (text: string) => {
  const normalized = normalise(text);
  const latinTerms = normalized.match(/[a-z0-9+#.]{2,}/g) ?? [];
  const chineseTerms = (normalized.match(/[\u3400-\u9fff]{2,}/g) ?? []).flatMap((phrase) => {
    const terms: string[] = [];
    for (const size of [2, 3, 4]) {
      for (let index = 0; index <= phrase.length - size; index += 1) {
        terms.push(phrase.slice(index, index + size));
      }
    }
    return terms;
  });
  return [...new Set([...latinTerms, ...chineseTerms])].filter((term) => !STOP_TERMS.has(term));
};

const modeAliases: Record<LearningResource['deliveryMode'], string[]> = {
  online: ['online', '线上', 'reading', '视频'],
  offline: ['offline', '线下', 'hands-on', '动手', '实验', '参观'],
  hybrid: ['hybrid', '混合'],
};

function rankProfileFit(resource: LearningResource, profile: LearnerProfile) {
  const reasons: string[] = [];
  let score = 0;
  const profileTerms = new Set(
    tokenise([...profile.interests, ...profile.currentKnowledge, ...profile.goals].join(' ')),
  );
  const resourceTerms = new Set(
    tokenise(
      [
        ...resource.subjects,
        ...resource.majorTopics,
        ...resource.knowledgePoints,
        resource.title,
      ].join(' '),
    ),
  );
  const sharedTerms = [...profileTerms].filter((term) => resourceTerms.has(term));
  if (sharedTerms.length > 0) {
    score += Math.min(sharedTerms.length, 4) * 2;
    reasons.push(`贴合画像主题：${sharedTerms.slice(0, 3).join('、')}`);
  }

  const preferences = profile.preferredModes.map((mode) => mode.toLowerCase());
  if (modeAliases[resource.deliveryMode].some((alias) => preferences.includes(alias))) {
    score += 3;
    reasons.push(`符合偏好的${resource.deliveryModeLabel}方式`);
  }
  const activityText = [...resource.activityFormats, ...resource.coreLearningActions].join(' ');
  if (preferences.includes('hands-on') && /实验|实践|制作|操作|参观|工作坊/.test(activityText)) {
    score += 2;
    reasons.push('包含偏好的动手学习形式');
  }
  if (preferences.includes('project-based') && /项目|设计|制作|实践/.test(activityText)) {
    score += 2;
    reasons.push('包含偏好的项目式学习形式');
  }

  if (profile.currentKnowledge.length === 0) {
    if (resource.difficulty === 'beginner' || resource.difficulty === 'basic') score += 2;
    if (resource.difficulty === 'advanced') score -= 2;
  } else if (resource.difficulty === 'basic' || resource.difficulty === 'intermediate') {
    score += 2;
  }
  if (profile.age < 13 && resource.difficulty === 'advanced') score -= 2;
  if (resource.availabilityStatus === 'source-provided') score += 1;
  if (resource.sourceUrls.length > 0 || resource.sourceUrl) score += 1;
  return { score, reasons };
}

/**
 * A resource enters a stage only through the explicit Feature 1 ↔ Feature 2
 * contract. Profile, mode, difficulty and availability affect ordering only.
 */
export function matchResourcesToStage(
  stage: LearningPath['stages'][number],
  resources: LearningResource[],
  profile: LearnerProfile,
): MatchedResource[] {
  return resources
    .filter((resource) => resource.supportedLearningGoals.includes(stage.skillGoal))
    .filter(
      (resource) =>
        !resource.ageRange ||
        (profile.age >= resource.ageRange.min && profile.age <= resource.ageRange.max),
    )
    .map((resource) => {
      const profileFit = rankProfileFit(resource, profile);
      return {
        ...resource,
        relevanceScore: 100 + profileFit.score,
        matchReasons: [`明确支持技能目标：${stage.skillGoal}`, ...profileFit.reasons],
      };
    })
    .sort(
      (a, b) =>
        b.relevanceScore - a.relevanceScore ||
        a.title.localeCompare(b.title, 'zh-CN') ||
        a.id.localeCompare(b.id),
    )
    .slice(0, 3);
}

export function createStageAttachments(
  path: LearningPath,
  resources: LearningResource[],
  profile: LearnerProfile,
): StageAttachment[] {
  return path.stages.map((stage) => ({
    stageId: stage.stageId,
    resources: matchResourcesToStage(stage, resources, profile),
  }));
}

export function buildMissingContentPrompt(profile: LearnerProfile, stages: LearningPath['stages']) {
  return `你是技能路径验证完成后的独立补充内容生成器。只为资源库没有匹配项的技能节点生成学习包，不得改写技能路径本身。
学习者：${JSON.stringify(profile)}
缺失资源的技能节点：${JSON.stringify(stages)}

为每个节点返回：核心内容摘要、学习建议、3–5 个关键点、一个安全可完成的实践任务，以及供后续视频工具使用的短视频标题、60–90 秒中文解说脚本和画面提示词。不得虚构上海交通大学活动、外部网址、实验结果，也不要声称视频已经生成。
只返回 JSON：{"contents":[{"stageId":string,"summary":string,"learningGuidance":string,"keyPoints":string[],"practiceTask":string,"videoTitle":string,"videoScript":string,"videoPrompt":string}]}`;
}

export function attachGeneratedContents(
  attachments: StageAttachment[],
  contents: GeneratedNodeContent[],
): StageAttachment[] {
  const contentByStage = new Map(contents.map((content) => [content.stageId, content]));
  return attachments.map((attachment) => ({
    ...attachment,
    ...(attachment.resources.length === 0 && contentByStage.has(attachment.stageId)
      ? { generatedContent: contentByStage.get(attachment.stageId) }
      : {}),
  }));
}

export function buildLearningPathViewModel(
  skillPath: LearningPath,
  attachments: StageAttachment[],
  designPrinciples: string[],
): LearningPathViewModel {
  const attachmentByStage = new Map(
    attachments.map((attachment) => [attachment.stageId, attachment]),
  );
  return learningPathViewModelSchema.parse({
    ...skillPath,
    stages: skillPath.stages.map((stage) => ({
      ...stage,
      resources: attachmentByStage.get(stage.stageId)?.resources ?? [],
      ...(attachmentByStage.get(stage.stageId)?.generatedContent
        ? { generatedContent: attachmentByStage.get(stage.stageId)?.generatedContent }
        : {}),
    })),
    designPrinciples,
  });
}
