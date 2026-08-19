import { describe, expect, test } from 'vitest';
import { SKILL_GOALS } from '@/lib/stem-path/skill-goals';
import {
  buildCompletePathPrompt,
  buildGeneratorPrompt,
  buildReviewerPrompt,
  buildRevisionPrompt,
  finalLearningPathSchema,
  learnerProfileSchema,
  parseModelJson,
  pathSchema,
} from '@/lib/learning-path/workflow';

const profile = learnerProfileSchema.parse({
  age: 15,
  interests: ['人工智能'],
  currentKnowledge: ['基础编程'],
  goals: ['提升解决问题能力'],
  preferredModes: ['online'],
  weeklyHours: 3,
});

const skillOnlyPath = {
  title: '人工智能技能目标路径',
  summary: '从问题拆解走向测试与调试。',
  stages: [
    {
      stageId: 'stage-1',
      skillGoal: '计算思维—问题分解',
      prerequisiteSkillGoals: [],
      fitReason: '先建立拆解复杂问题的基础能力。',
    },
    {
      stageId: 'stage-2',
      skillGoal: 'Vibe Coding',
      prerequisiteSkillGoals: ['计算思维—问题分解'],
      fitReason: '承接问题分解能力，回应人工智能与编程兴趣。',
    },
  ],
} as const;

describe('learning-path skill-goal contract', () => {
  test('accepts only the four skill-level stage fields and fixed vocabulary', () => {
    const result = pathSchema.parse(skillOnlyPath);

    expect(result.stages[0].skillGoal).toBe('计算思维—问题分解');
    expect(Object.keys(result.stages[0]).sort()).toEqual([
      'fitReason',
      'prerequisiteSkillGoals',
      'skillGoal',
      'stageId',
    ]);
    expect(result.stages.every((stage) => SKILL_GOALS.includes(stage.skillGoal))).toBe(true);
  });

  test('rejects concrete content fields and goals outside the fixed vocabulary', () => {
    const withActivity = structuredClone(skillOnlyPath) as Record<string, unknown>;
    const stages = withActivity.stages as Array<Record<string, unknown>>;
    stages[0].activities = ['制作一个聊天机器人'];

    expect(pathSchema.safeParse(withActivity).success).toBe(false);
    expect(
      pathSchema.safeParse({
        ...skillOnlyPath,
        stages: [
          { ...skillOnlyPath.stages[0], skillGoal: '高阶计算思维' },
          skillOnlyPath.stages[1],
        ],
      }).success,
    ).toBe(false);
  });

  test('rejects prerequisite skills that do not appear earlier', () => {
    expect(
      pathSchema.safeParse({
        ...skillOnlyPath,
        stages: [
          {
            ...skillOnlyPath.stages[0],
            prerequisiteSkillGoals: ['Vibe Coding'],
          },
          skillOnlyPath.stages[1],
        ],
      }).success,
    ).toBe(false);
  });

  test('keeps generator, reviewer and V2 revision prompts within the same boundary', () => {
    const v1Prompts = [
      buildGeneratorPrompt(profile, true),
      buildCompletePathPrompt(profile, false),
    ];
    const parsedPath = pathSchema.parse(skillOnlyPath);
    const prompts = [
      ...v1Prompts,
      buildReviewerPrompt('content-expert', profile, parsedPath),
      buildRevisionPrompt(profile, parsedPath, [{ mustFix: [] }], true),
    ];

    for (const prompt of prompts) {
      expect(prompt).toContain('不得');
      expect(prompt).not.toContain('"activities":');
      expect(prompt).not.toContain('"evidence":');
      expect(prompt).not.toContain('"estimatedHours":');
    }
    expect(v1Prompts.every((prompt) => SKILL_GOALS.every((goal) => prompt.includes(goal)))).toBe(
      true,
    );
  });

  test('parses fenced model JSON and validates the final display shape', () => {
    const parsed = parseModelJson(
      `\`\`\`json\n${JSON.stringify(skillOnlyPath)}\n\`\`\``,
      pathSchema,
    );
    const finalPath = finalLearningPathSchema.parse({
      ...parsed,
      designPrinciples: ['技能前置关系'],
    });

    expect(finalPath.stages[1].prerequisiteSkillGoals).toEqual(['计算思维—问题分解']);
  });
});
