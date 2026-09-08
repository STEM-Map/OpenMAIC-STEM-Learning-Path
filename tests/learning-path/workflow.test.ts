import { describe, expect, test } from 'vitest';
import activityCatalog from '@/data/learning-path/activity-catalog.json';
import { SKILL_GOALS } from '@/lib/stem-path/skill-goals';
import {
  buildCompletePathPrompt,
  buildGeneratorPrompt,
  buildReviewerPrompt,
  buildRevisionPrompt,
  learnerProfileSchema,
  parseModelJson,
  parseModelValue,
  pathSchema,
} from '@/lib/learning-path/workflow';
import {
  attachGeneratedContents,
  buildLearningPathViewModel,
  createStageAttachments,
  generatedNodeContentSchema,
  learningResourceSchema,
  matchResourcesToStage,
} from '@/lib/learning-path/resource-matching';

const profile = learnerProfileSchema.parse({
  age: 15,
  interests: ['人工智能与机器人'],
  currentKnowledge: ['基础编程'],
  goals: ['提升解决问题能力'],
  preferredModes: ['online', 'project-based'],
  weeklyHours: 3,
});

const skillOnlyPath = {
  title: '人工智能技能目标路径',
  summary: '从问题拆解走向数据分析。',
  stages: [
    {
      stageId: 'stage-1',
      skillGoal: '计算思维—问题分解',
      prerequisiteSkillGoals: [],
      fitReason: '先建立拆解复杂问题的基础能力。',
    },
    {
      stageId: 'stage-2',
      skillGoal: '数据分析',
      prerequisiteSkillGoals: ['计算思维—问题分解'],
      fitReason: '承接问题拆解能力，回应人工智能兴趣。',
    },
  ],
} as const;

describe('Feature 1 skill-goal contract', () => {
  test('repairs model JSON without weakening schema validation', () => {
    expect(parseModelValue('{"path":{"title":"机器人" "summary":"入门"}}')).toEqual({
      path: { title: '机器人', summary: '入门' },
    });
    expect(parseModelValue('```json\n{"contents":[]}\n```')).toEqual({ contents: [] });
  });

  test('accepts only four stage fields from the fixed vocabulary', () => {
    const result = pathSchema.parse(skillOnlyPath);
    expect(Object.keys(result.stages[0]).sort()).toEqual([
      'fitReason',
      'prerequisiteSkillGoals',
      'skillGoal',
      'stageId',
    ]);
    expect(result.stages.every((stage) => SKILL_GOALS.includes(stage.skillGoal))).toBe(true);
  });

  test('rejects concrete content, unknown goals, and forward prerequisites', () => {
    const withActivity = structuredClone(skillOnlyPath) as Record<string, unknown>;
    (withActivity.stages as Array<Record<string, unknown>>)[0].activities = ['制作机器人'];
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
    expect(
      pathSchema.safeParse({
        ...skillOnlyPath,
        stages: [
          { ...skillOnlyPath.stages[0], prerequisiteSkillGoals: ['数据分析'] },
          skillOnlyPath.stages[1],
        ],
      }).success,
    ).toBe(false);
  });

  test('keeps generator, reviewer, and revision prompts inside the boundary', () => {
    const parsedPath = pathSchema.parse(skillOnlyPath);
    const v1Prompts = [
      buildGeneratorPrompt(profile, true),
      buildCompletePathPrompt(profile, false),
    ];
    const prompts = [
      ...v1Prompts,
      buildReviewerPrompt('content-expert', profile, parsedPath),
      buildRevisionPrompt(profile, parsedPath, [{ mustFix: [] }], true),
    ];
    for (const prompt of prompts) {
      expect(prompt).toContain('不得');
      expect(prompt).not.toContain('"activities":');
      expect(prompt).not.toContain('"estimatedHours":');
    }
    expect(v1Prompts.every((prompt) => SKILL_GOALS.every((goal) => prompt.includes(goal)))).toBe(
      true,
    );
    expect(
      parseModelJson(`\`\`\`json\n${JSON.stringify(skillOnlyPath)}\n\`\`\``, pathSchema),
    ).toEqual(skillOnlyPath);
  });
});

describe('Feature 2 resource attachments', () => {
  test('loads all 43 resources with the nine-field taxonomy and keeps confirmation status', () => {
    const resources = learningResourceSchema.array().parse(activityCatalog);
    expect(resources).toHaveLength(43);
    expect(resources.every((resource) => resource.majorTopics.length > 0)).toBe(true);
    expect(resources.every((resource) => resource.supportedLearningGoals.length > 0)).toBe(true);
    expect(
      resources.some((resource) => resource.availabilityStatus === 'requires-confirmation'),
    ).toBe(true);
  });

  test('uses supportedLearningGoals as a hard gate', () => {
    const stage = pathSchema.parse(skillOnlyPath).stages[1];
    const resources = learningResourceSchema.array().parse([
      {
        id: 'eligible',
        title: '工业数据分析课程',
        description: '工业数据分析项目',
        subjects: ['人工智能与计算'],
        majorTopics: ['人工智能与计算'],
        knowledgePoints: ['数据分析'],
        supportedLearningGoals: ['数据分析'],
        deliveryMode: 'online',
      },
      {
        id: 'topic-only',
        title: '人工智能数据讲座',
        description: '介绍数据分析前沿',
        subjects: ['人工智能与计算'],
        majorTopics: ['人工智能与计算'],
        knowledgePoints: ['数据分析'],
        supportedLearningGoals: ['前沿视野'],
        deliveryMode: 'online',
      },
    ]);
    expect(matchResourcesToStage(stage, resources, profile).map((resource) => resource.id)).toEqual(
      ['eligible'],
    );
  });

  test('keeps resources and fallback content outside the original skill path', () => {
    const skillPath = pathSchema.parse(skillOnlyPath);
    const resources = learningResourceSchema.array().parse([
      {
        id: 'data',
        title: '数据分析项目',
        description: '整理并分析数据',
        supportedLearningGoals: ['数据分析'],
      },
    ]);
    const original = structuredClone(skillPath);
    const attachments = createStageAttachments(skillPath, resources, profile);
    const contents = generatedNodeContentSchema.array().parse([
      {
        stageId: 'stage-1',
        summary: '把复杂问题拆成更小的部分。',
        learningGuidance: '先写出问题，再逐层拆解。',
        keyPoints: ['边界', '步骤', '子问题'],
        practiceTask: '拆解一次校园出行规划。',
        videoTitle: '问题拆解入门',
        videoScript: '从一个问题开始，把它分成可以处理的小问题。',
        videoPrompt: '学生用便签拆分问题的教学动画',
      },
      {
        stageId: 'stage-2',
        summary: '不应覆盖真实资源。',
        learningGuidance: '不应出现。',
        keyPoints: ['数据'],
        practiceTask: '不应出现。',
        videoTitle: '不应出现',
        videoScript: '不应出现',
        videoPrompt: '不应出现',
      },
    ]);
    const enrichedAttachments = attachGeneratedContents(attachments, contents);
    const viewModel = buildLearningPathViewModel(skillPath, enrichedAttachments, ['技能前置关系']);

    expect(skillPath).toEqual(original);
    expect(Object.keys(skillPath.stages[0])).not.toContain('resources');
    expect(viewModel.stages[0].generatedContent?.stageId).toBe('stage-1');
    expect(viewModel.stages[1].resources).toHaveLength(1);
    expect(viewModel.stages[1].generatedContent).toBeUndefined();
  });
});
