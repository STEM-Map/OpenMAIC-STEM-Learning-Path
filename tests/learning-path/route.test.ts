import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  callLLM: vi.fn(),
  resolveModelFromRequest: vi.fn(),
}));

vi.mock('@/lib/ai/llm', () => ({ callLLM: mocks.callLLM }));
vi.mock('@/lib/server/resolve-model', () => ({
  resolveModelFromRequest: mocks.resolveModelFromRequest,
}));

async function postLearningPath(body: Record<string, unknown>) {
  const { POST } = await import('@/app/api/learning-path/route');
  const request = new Request('http://localhost/api/learning-path', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return POST(request as unknown as NextRequest);
}

describe('POST /api/learning-path', () => {
  beforeEach(() => {
    vi.resetModules();
    mocks.callLLM.mockReset();
    mocks.resolveModelFromRequest.mockReset();
    mocks.resolveModelFromRequest.mockResolvedValue({
      model: { id: 'language-model' },
      thinkingConfig: { mode: 'disabled', enabled: false },
    });
  });

  it('retries malformed output, preserves the strict path, and attaches eligible resources', async () => {
    const skillPath = {
      title: '人工智能能力路径',
      summary: '从问题拆解走向数据分析。',
      stages: [
        {
          stageId: 'problem',
          skillGoal: '计算思维—问题分解',
          prerequisiteSkillGoals: [],
          fitReason: '先建立拆解复杂问题的能力。',
        },
        {
          stageId: 'data',
          skillGoal: '数据分析',
          prerequisiteSkillGoals: ['计算思维—问题分解'],
          fitReason: '承接拆解能力并回应人工智能兴趣。',
        },
      ],
    };
    mocks.callLLM
      .mockResolvedValueOnce({ text: '{"title":"人工智能能力路径","stages":[' })
      .mockResolvedValueOnce({ text: JSON.stringify(skillPath) });

    const response = await postLearningPath({
      profile: {
        age: 15,
        interests: ['人工智能'],
        currentKnowledge: [],
        goals: ['提升问题解决能力'],
        preferredModes: ['online'],
        weeklyHours: 3,
      },
      resources: [
        {
          id: 'problem-resource',
          title: '问题拆解工作坊',
          description: '练习问题拆解',
          supportedLearningGoals: ['计算思维—问题分解'],
          deliveryMode: 'online',
        },
        {
          id: 'data-resource',
          title: '工业数据分析课程',
          description: '练习数据分析',
          supportedLearningGoals: ['数据分析'],
          deliveryMode: 'online',
        },
      ],
      mode: 'learning-science',
      reviewMode: 'fast',
    });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.skillPath).toEqual(skillPath);
    expect(Object.keys(json.skillPath.stages[0]).sort()).toEqual([
      'fitReason',
      'prerequisiteSkillGoals',
      'skillGoal',
      'stageId',
    ]);
    expect(json.stageAttachments).toHaveLength(2);
    expect(json.finalPath.stages[0].resources[0].id).toBe('problem-resource');
    expect(json.metadata.contract).toBe('skill-goal-v1');
    expect(mocks.callLLM).toHaveBeenCalledTimes(2);
    expect(mocks.callLLM.mock.calls[1][0].prompt).toContain('上一次返回无法解析');
  });
});
