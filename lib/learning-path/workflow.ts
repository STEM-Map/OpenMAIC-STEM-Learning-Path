import { z } from 'zod';
import { tryParseJson } from '@/lib/generation/json-repair';
import { SKILL_GOALS } from '@/lib/stem-path/skill-goals';

export const learnerProfileSchema = z.object({
  age: z.number().min(6).max(100),
  interests: z.array(z.string()).min(1),
  currentKnowledge: z.array(z.string()).default([]),
  goals: z.array(z.string()).min(1),
  preferredModes: z.array(z.string()).default([]),
  weeklyHours: z.number().positive().max(40),
});

export const skillGoalSchema = z.enum(SKILL_GOALS);

export const pathStageSchema = z
  .object({
    stageId: z.string().min(1),
    skillGoal: skillGoalSchema,
    prerequisiteSkillGoals: z.array(skillGoalSchema),
    fitReason: z.string().min(1),
  })
  .strict();

export const pathSchema = z
  .object({
    title: z.string().min(1),
    summary: z.string().min(1),
    stages: z.array(pathStageSchema).min(2).max(6),
  })
  .strict()
  .superRefine((path, ctx) => {
    const stageIds = new Set<string>();
    const earlierGoals = new Set<(typeof SKILL_GOALS)[number]>();
    path.stages.forEach((stage, index) => {
      if (stageIds.has(stage.stageId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['stages', index, 'stageId'],
          message: `Duplicate stageId: ${stage.stageId}`,
        });
      }
      stageIds.add(stage.stageId);
      for (const prerequisite of stage.prerequisiteSkillGoals) {
        if (!earlierGoals.has(prerequisite)) {
          ctx.addIssue({
            code: 'custom',
            path: ['stages', index, 'prerequisiteSkillGoals'],
            message: `Prerequisite skill must appear earlier in the path: ${prerequisite}`,
          });
        }
      }
      earlierGoals.add(stage.skillGoal);
    });
  });

export const finalLearningPathSchema = pathSchema.safeExtend({
  designPrinciples: z.array(z.string()),
});

export type LearnerProfile = z.infer<typeof learnerProfileSchema>;
export type LearningPath = z.infer<typeof pathSchema>;
export type PathStage = z.infer<typeof pathStageSchema>;
export type FinalLearningPath = z.infer<typeof finalLearningPathSchema>;

const outputContract = `{"title":string,"summary":string,"stages":[{"stageId":string,"skillGoal":"${SKILL_GOALS.join(
  '"|"',
)}","prerequisiteSkillGoals":[同一固定词表中的更早技能目标],"fitReason":string}]}`;

const contentBoundary =
  '每个节点只能包含 stageId、skillGoal、prerequisiteSkillGoals、fitReason。不得生成知识讲解、课程、活动、任务、完成证据、时间、资源、链接、视频或其他具体教学内容。';

export function buildGeneratorPrompt(profile: LearnerProfile, learningScience: boolean) {
  const principles = learningScience
    ? '在技能层级安排清晰的前置关系、渐进支架与可迁移能力，并控制技能跨度。'
    : '根据学习者画像安排清晰、可行、循序渐进的技能目标。';
  return `为学习者生成一条个性化 STEM 技能目标路径。${principles}
学习者画像：${JSON.stringify(profile)}
固定技能词表：${SKILL_GOALS.join('｜')}
生成 3–6 个有顺序的节点。fitReason 只说明该技能与画像及前后技能的抽象关系。${contentBoundary}
仅返回符合以下结构的 JSON：${outputContract}`;
}

export function buildCompletePathPrompt(profile: LearnerProfile, learningScience: boolean) {
  return buildGeneratorPrompt(profile, learningScience);
}

export function buildReviewerPrompt(
  kind: 'critic' | 'content-expert' | 'learning-scientist',
  profile: LearnerProfile,
  path: LearningPath,
) {
  const focus = {
    critic: '技能目标与学习者画像是否匹配，以及抽象匹配理由是否清楚',
    'content-expert': '技能目标是否来自固定词表，前置技能和能力递进是否合理',
    'learning-scientist': '技能层级的认知负担、支架、递进和迁移是否合理',
  }[kind];
  return `你是内部不可见的 ${kind} Reviewer。只评审${focus}。
学习者：${JSON.stringify(profile)}
路径：${JSON.stringify(path)}
不得要求或建议具体知识、课程、活动、任务、证据、时间或资源。仅返回 JSON：{"score":number,"strengths":string[],"mustFix":string[],"suggestions":string[]}。`;
}

export function buildRevisionPrompt(
  profile: LearnerProfile,
  path: LearningPath,
  reviews: unknown[],
  learningScience: boolean,
) {
  return `你是内部学习路径修订 Agent。根据评审把 V1 修订为 V2，并处理所有 mustFix。
${learningScience ? '只在技能目标的顺序、前置关系和抽象理由中体现学习科学原则。' : ''}
学习者：${JSON.stringify(profile)}
V1：${JSON.stringify(path)}
评审：${JSON.stringify(reviews)}
固定技能词表：${SKILL_GOALS.join('｜')}
只能调整技能选择、顺序、前置技能目标和抽象 fitReason。${contentBoundary}
仅返回符合以下结构的 JSON：${outputContract}`;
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
