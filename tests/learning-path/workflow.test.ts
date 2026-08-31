import { describe, expect, test } from 'vitest';
import activityCatalog from '@/data/learning-path/activity-catalog.json';
import {
  attachGeneratedContents,
  attachResources,
  generatedNodeContentSchema,
  learnerProfileSchema,
  learningResourceSchema,
  parseModelValue,
  pathSchema,
} from '@/lib/learning-path/workflow';

describe('learning-path model JSON parsing', () => {
  test('repairs a missing comma in model output', () => {
    expect(parseModelValue('{"path":{"title":"机器人" "summary":"入门"}}')).toEqual({
      path: { title: '机器人', summary: '入门' },
    });
  });

  test('accepts JSON wrapped in a markdown code fence', () => {
    expect(parseModelValue('```json\n{"contents":[]}\n```')).toEqual({ contents: [] });
  });
});

describe('learning-path resource matching', () => {
  test('loads the three-person SJTU catalog with source metadata', () => {
    const resources = learningResourceSchema.array().parse(activityCatalog);

    expect(resources).toHaveLength(43);
    expect(resources.some((resource) => resource.organizer && resource.schedule)).toBe(true);
    expect(resources.some((resource) => resource.sourceUrls.length > 0)).toBe(true);
  });

  test('matches AI stages to substantive AI resources, not unrelated chemistry activities', () => {
    const profile = learnerProfileSchema.parse({
      age: 15,
      interests: ['人工智能'],
      goals: ['完成一个人工智能项目'],
      preferredModes: ['offline'],
      weeklyHours: 3,
    });
    const path = pathSchema.parse({
      title: '人工智能学习路径',
      summary: '从概念到实践',
      stages: [
        {
          id: 'ai-stage',
          title: '人工智能模型与机器人实践',
          objective: '理解人工智能模型并完成机器人互动实践',
          activities: ['体验人工智能数字人和机器人应用'],
          evidence: ['人工智能项目说明'],
          estimatedHours: 2,
          prerequisites: [],
        },
        {
          id: 'reflection',
          title: '总结与迁移',
          objective: '总结项目并提出改进方向',
          activities: ['反思和展示'],
          evidence: ['反思报告'],
          estimatedHours: 1,
          prerequisites: ['ai-stage'],
        },
      ],
    });
    const resources = learningResourceSchema.array().parse(activityCatalog);

    const result = attachResources(path, resources, profile);

    expect(result.stages[0].resources.length).toBeGreaterThan(0);
    expect(
      result.stages[0].resources.every((resource) =>
        resource.subjects.some((subject) => /人工智能|工程/.test(subject)),
      ),
    ).toBe(true);
  });

  test('only attaches supplied, relevant resources with an explanation', () => {
    const profile = learnerProfileSchema.parse({
      age: 15,
      interests: ['AI'],
      goals: ['完成 AI 项目'],
      preferredModes: ['online'],
      weeklyHours: 3,
    });
    const resources = learningResourceSchema.array().parse([
      {
        id: 'ai-project',
        title: 'AI 项目实践',
        description: '通过 AI 模型实践完成项目',
        subjects: ['AI'],
        tags: ['项目'],
        deliveryMode: 'online',
      },
      {
        id: 'chemistry-lab',
        title: '化学实验',
        description: '基础化学实验活动',
        subjects: ['化学'],
        tags: ['实验'],
      },
    ]);
    const path = pathSchema.parse({
      title: 'AI 学习路径',
      summary: '从概念到实践',
      stages: [
        {
          id: 'stage-1',
          title: 'AI 项目实践',
          objective: '完成 AI 模型项目',
          activities: ['训练 AI 模型'],
          evidence: ['项目作品'],
          estimatedHours: 1,
          prerequisites: [],
        },
        {
          id: 'stage-2',
          title: '总结与反思',
          objective: '解释模型结果',
          activities: ['复盘项目'],
          evidence: ['反思说明'],
          estimatedHours: 1,
          prerequisites: ['stage-1'],
        },
      ],
    });

    const result = attachResources(path, resources, profile);

    expect(result.stages[0].resources.map((resource) => resource.id)).toEqual(['ai-project']);
    expect(result.stages[0].resources[0].matchReasons.length).toBeGreaterThan(0);
  });

  test('uses generated content only for nodes without a catalog match', () => {
    const profile = learnerProfileSchema.parse({
      age: 12,
      interests: ['机器人'],
      goals: ['制作机器人'],
      preferredModes: ['online'],
      weeklyHours: 3,
    });
    const resources = learningResourceSchema.array().parse([
      {
        id: 'robotics-project',
        title: '机器人项目实践',
        description: '通过机器人设计和编程完成项目，训练中记录并分析数据',
        subjects: ['机器人'],
        tags: ['项目实践'],
      },
    ]);
    const path = pathSchema.parse({
      title: '机器人 STEM 学习路径',
      summary: '从机械结构到编程控制',
      stages: [
        {
          id: 'robot',
          title: '机器人项目实践',
          objective: '制作并调试机器人',
          activities: ['编程控制机器人'],
          evidence: ['可运行的机器人'],
          estimatedHours: 2,
          prerequisites: [],
        },
        {
          id: 'sensor',
          title: '传感器数据分析',
          objective: '理解传感器数据',
          activities: ['记录并绘制数据'],
          evidence: ['数据分析报告'],
          estimatedHours: 2,
          prerequisites: ['robot'],
        },
      ],
    });
    const contents = generatedNodeContentSchema.array().parse([
      {
        stageId: 'robot',
        summary: '不应覆盖资料库内容',
        learningGuidance: '先观察',
        keyPoints: ['机器人'],
        practiceTask: '制作机器人',
        videoTitle: '机器人',
        videoScript: '脚本',
        videoPrompt: '提示词',
      },
      {
        stageId: 'sensor',
        summary: '认识传感器如何把物理量转换为数据。',
        learningGuidance: '先观察变化，再比较数据。',
        keyPoints: ['传感器', '采样', '数据可视化'],
        practiceTask: '记录一组光照数据并绘图。',
        videoTitle: '传感器会说话',
        videoScript: '用光线变化解释传感器读数。',
        videoPrompt: '学生观察传感器数据变化的 STEM 教学动画',
      },
    ]);

    const matched = attachResources(path, resources, profile);
    const result = attachGeneratedContents(matched, contents);

    expect(result.stages[0].resources).toHaveLength(1);
    expect(result.stages[0].generatedContent).toBeUndefined();
    expect(result.stages[1].resources).toHaveLength(0);
    expect(result.stages[1].generatedContent?.stageId).toBe('sensor');
    expect(result.stages[1].generatedContent?.videoScript).toContain('光线变化');
  });
});
