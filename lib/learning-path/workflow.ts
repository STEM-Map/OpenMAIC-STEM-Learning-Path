import { z } from 'zod';
import { tryParseJson } from '@/lib/generation/json-repair';

export const learningResourceSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  subjects: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  ageRange: z.object({ min: z.number(), max: z.number() }).optional(),
  deliveryMode: z.enum(['online', 'offline', 'hybrid']).default('online'),
  organizer: z.string().optional(),
  schedule: z.string().optional(),
  location: z.string().optional(),
  sourceUrls: z.array(z.string().url()).default([]),
  availabilityStatus: z.enum(['source-provided', 'requires-confirmation']).optional(),
  sourceUrl: z.string().url().optional(),
  verificationStatus: z.enum(['verified', 'historical-unverified']).optional(),
  sourceNote: z.string().optional(),
});

export const learnerProfileSchema = z.object({
  age: z.number().min(6).max(100),
  interests: z.array(z.string()).min(1),
  currentKnowledge: z.array(z.string()).default([]),
  goals: z.array(z.string()).min(1),
  preferredModes: z.array(z.string()).default([]),
  weeklyHours: z.number().positive().max(40),
});

export const pathSchema = z.object({
  title: z.string(),
  summary: z.string(),
  stages: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        objective: z.string(),
        activities: z.array(z.string()).min(1),
        evidence: z.array(z.string()).min(1),
        estimatedHours: z.number().positive(),
        prerequisites: z.array(z.string()).default([]),
      }),
    )
    .min(2),
});

export type LearningResource = z.infer<typeof learningResourceSchema>;
export type LearnerProfile = z.infer<typeof learnerProfileSchema>;
export type LearningPath = z.infer<typeof pathSchema>;

export interface MatchedResource extends LearningResource {
  relevanceScore: number;
  matchReasons: string[];
}

export type PathStage = z.infer<typeof pathSchema>['stages'][number] & {
  resources: MatchedResource[];
  generatedContent?: GeneratedNodeContent;
};

export interface FinalLearningPath extends Omit<LearningPath, 'stages'> {
  stages: PathStage[];
  designPrinciples: string[];
}

export const generatedNodeContentSchema = z.object({
  stageId: z.string(),
  summary: z.string(),
  learningGuidance: z.string(),
  keyPoints: z.array(z.string()).min(1),
  practiceTask: z.string(),
  videoTitle: z.string(),
  videoScript: z.string(),
  videoPrompt: z.string(),
});

export type GeneratedNodeContent = z.infer<typeof generatedNodeContentSchema>;

const MATCH_STOP_TERMS = new Set([
  '学习',
  '通过',
  '完成',
  '项目',
  '实践',
  '活动',
  '进行',
  '使用',
  '理解',
  '掌握',
  '观察',
  '分析',
  '数据',
  '问题',
  '记录',
  '结果',
  '内容',
  '知识',
  '方法',
  '基础',
  '目标',
  '反馈',
  '训练',
  '研究',
  '设计',
  '课程',
  '学生',
  '自己',
  '一个',
  '科学',
  '大学',
  '上海',
  '交通',
  '学院',
  '面向',
  '公开',
  '开展',
  '体验',
  'the',
  'and',
  'with',
  'from',
  'using',
]);

const tokenise = (text: string) => {
  const normalized = text.toLowerCase();
  const words = normalized.split(/[\s,，、/;；:：()（）\-]+/).filter((word) => word.length >= 2);
  const cjkChunks = normalized.match(/[\u3400-\u9fff]{2,}/g) ?? [];
  const cjkPhrases = cjkChunks.flatMap((chunk) => {
    const phrases: string[] = [];
    for (const size of [2, 3, 4]) {
      for (let index = 0; index <= chunk.length - size; index += 1) {
        phrases.push(chunk.slice(index, index + size));
      }
    }
    return phrases;
  });
  return [...new Set([...words, ...cjkPhrases])].filter((term) => !MATCH_STOP_TERMS.has(term));
};

/** Scores only supplied resources, so a generated path cannot invent a resource. */
export function matchResourcesToStage(
  stage: z.infer<typeof pathSchema>['stages'][number],
  resources: LearningResource[],
  profile: LearnerProfile,
): MatchedResource[] {
  const stageTerms = new Set(
    tokenise([stage.title, stage.objective, ...stage.activities].join(' ')),
  );
  const stageText = [stage.title, stage.objective, ...stage.activities].join(' ').toLowerCase();
  const profileText = [...profile.interests, ...profile.goals].join(' ').toLowerCase();
  const preferred = new Set(profile.preferredModes.map((mode) => mode.toLowerCase()));
  return resources
    .filter(
      (resource) =>
        !resource.ageRange ||
        (profile.age >= resource.ageRange.min && profile.age <= resource.ageRange.max),
    )
    .map((resource) => {
      const resourceTerms = new Set(
        tokenise(
          [
            resource.title,
            resource.description,
            resource.organizer ?? '',
            ...resource.subjects,
            ...resource.tags,
          ].join(' '),
        ),
      );
      const resourceCoreTerms = new Set(tokenise([resource.title, ...resource.subjects].join(' ')));
      const shared = [...stageTerms].filter((term) => resourceTerms.has(term));
      const hasSpecificCoreOverlap = [...stageTerms].some(
        (term) => term.length >= 3 && resourceCoreTerms.has(term),
      );
      const reasons = shared.slice(0, 3).map((term) => `与本阶段共同关注“${term}”`);
      let score = Math.min(shared.length, 4) * 2;
      const matchedSubjects = resource.subjects.filter((subject) =>
        stageText.includes(subject.toLowerCase()),
      );
      if (matchedSubjects.length > 0) {
        score += 4;
        reasons.push(`学科方向匹配：${matchedSubjects.slice(0, 2).join('、')}`);
      }
      const hasStageMatch = matchedSubjects.length > 0 || (score >= 4 && hasSpecificCoreOverlap);
      // Profile preferences may improve a stage-local match, but must never make an
      // otherwise unrelated resource appear relevant to every node in the path.
      if (hasStageMatch && preferred.has(resource.deliveryMode)) {
        score += 1;
        reasons.push(`符合偏好的${resource.deliveryMode}学习方式`);
      }
      if (
        hasStageMatch &&
        resource.subjects.some((subject) => profileText.includes(subject.toLowerCase()))
      ) {
        score += 1;
        reasons.push('学科方向与学习目标一致');
      }
      return {
        ...resource,
        relevanceScore: hasStageMatch ? score : 0,
        matchReasons: hasStageMatch ? reasons : [],
      };
    })
    .filter((resource) => resource.relevanceScore >= 4 && resource.matchReasons.length > 0)
    .sort((a, b) => b.relevanceScore - a.relevanceScore || a.title.localeCompare(b.title, 'zh-CN'))
    .slice(0, 3);
}

export function buildMissingContentPrompt(profile: LearnerProfile, stages: LearningPath['stages']) {
  return `为以下 STEM 学习路径中资料库没有匹配资源的节点生成补充学习内容。内容面向学习者，不能虚构外部链接或声称视频已经生成。
学习者：${JSON.stringify(profile)}
缺失节点：${JSON.stringify(stages)}

为每个节点返回：核心内容摘要、学习建议、3-5 个关键知识点、一个实践任务，以及可交给视频生成模型的短视频标题、60-90 秒中文解说脚本和画面提示词。
仅返回 JSON：{"contents":[{"stageId":string,"summary":string,"learningGuidance":string,"keyPoints":string[],"practiceTask":string,"videoTitle":string,"videoScript":string,"videoPrompt":string}]}。`;
}

export function attachGeneratedContents(
  path: FinalLearningPath,
  contents: GeneratedNodeContent[],
): FinalLearningPath {
  const contentByStage = new Map(contents.map((content) => [content.stageId, content]));
  return {
    ...path,
    stages: path.stages.map((stage) => ({
      ...stage,
      ...(stage.resources.length === 0 && contentByStage.has(stage.id)
        ? { generatedContent: contentByStage.get(stage.id) }
        : {}),
    })),
  };
}

export function attachResources(
  path: LearningPath,
  resources: LearningResource[],
  profile: LearnerProfile,
): FinalLearningPath {
  return {
    ...path,
    stages: path.stages.map((stage) => ({
      ...stage,
      resources: matchResourcesToStage(stage, resources, profile),
    })),
    designPrinciples: [],
  };
}

export function buildGeneratorPrompt(profile: LearnerProfile, learningScience: boolean) {
  const principles = learningScience
    ? 'Use explicit prerequisite sequencing, retrieval practice, worked examples and fading scaffolds, active practice, timely feedback, reflection, and transfer. Keep cognitive load manageable.'
    : 'Create a clear, feasible sequence, without imposing a particular learning-science framework.';
  return `Create a personalized learning path. ${principles}
Learner profile: ${JSON.stringify(profile)}
Return ONLY JSON matching: {"title":string,"summary":string,"stages":[{"id":string,"title":string,"objective":string,"activities":string[],"evidence":string[],"estimatedHours":number,"prerequisites":string[]}]}. Include 3–6 ordered stages. Do not mention resources or invent links; resources are matched separately.`;
}

export function buildCompletePathPrompt(profile: LearnerProfile, learningScience: boolean) {
  const principles = learningScience
    ? '显式安排先修关系、提取练习、示例与渐隐支架、主动练习、及时反馈、反思和迁移，并控制认知负荷。'
    : '按学习目标与学习者画像生成清晰、可行、循序渐进的路径。';
  return `生成一条完整的个性化 STEM 学习路径。${principles}
学习者：${JSON.stringify(profile)}
生成 3–6 个有顺序的节点。不要虚构资料库资源或外部链接；资料匹配将在本地单独进行。
同时为每个节点准备候选补充内容：核心摘要、学习建议、3–5 个关键知识点、实践任务，以及短视频标题、60–90 秒中文解说脚本和画面提示词。这些候选内容只会用于资料库没有匹配资源的节点，不能声称视频已经生成。
仅返回 JSON：{"path":{"title":string,"summary":string,"stages":[{"id":string,"title":string,"objective":string,"activities":string[],"evidence":string[],"estimatedHours":number,"prerequisites":string[]}]},"contents":[{"stageId":string,"summary":string,"learningGuidance":string,"keyPoints":string[],"practiceTask":string,"videoTitle":string,"videoScript":string,"videoPrompt":string}]}。`;
}

export function buildReviewerPrompt(
  kind: 'critic' | 'content-expert' | 'learning-scientist',
  profile: LearnerProfile,
  path: LearningPath,
) {
  const focus = {
    critic: 'personalization, time feasibility, clarity of objectives and assessable evidence',
    'content-expert':
      'correct prerequisite sequence, conceptual progression, and safe/appropriate activities',
    'learning-scientist':
      'cognitive load, scaffolding, retrieval, active practice, feedback, reflection and transfer',
  }[kind];
  return `You are an internal, invisible ${kind}. Critically review this learning path for ${focus}. Learner: ${JSON.stringify(profile)}. Path: ${JSON.stringify(path)}. Return ONLY JSON: {"score":number,"strengths":string[],"mustFix":string[],"suggestions":string[]}.`;
}

export function buildRevisionPrompt(
  profile: LearnerProfile,
  path: LearningPath,
  reviews: unknown[],
  learningScience: boolean,
) {
  return `You are an internal learning-path reviser. Produce V2 by revising the path according to the reviews. Preserve feasible useful content, address every must-fix, and do not expose reviewers in the result. ${learningScience ? 'Make learning-science mechanisms explicit in activities and evidence.' : ''}
Learner: ${JSON.stringify(profile)}
V1: ${JSON.stringify(path)}
Reviews: ${JSON.stringify(reviews)}
Return ONLY JSON matching: {"title":string,"summary":string,"stages":[{"id":string,"title":string,"objective":string,"activities":string[],"evidence":string[],"estimatedHours":number,"prerequisites":string[]}]}.`;
}

export function parseModelValue(text: string): unknown {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/, '')
    .replace(/\s*```$/, '');
  const parsed = tryParseJson<unknown>(cleaned);
  if (parsed === null) {
    throw new SyntaxError('模型返回的内容无法解析为完整 JSON，请重新生成');
  }
  return parsed;
}

export function parseModelJson(text: string, schema: typeof pathSchema): LearningPath {
  return schema.parse(parseModelValue(text));
}
