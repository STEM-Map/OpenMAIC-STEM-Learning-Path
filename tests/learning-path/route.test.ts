import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextRequest } from 'next/server';

const mocks = vi.hoisted(() => ({
  callLLM: vi.fn(),
  resolveModelFromRequest: vi.fn(),
}));

vi.mock('@/lib/ai/llm', () => ({
  callLLM: mocks.callLLM,
}));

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

  it('regenerates once when the model returns incomplete JSON', async () => {
    mocks.callLLM
      .mockResolvedValueOnce({ text: '{"title":"人工智能入门","stages":[' })
      .mockResolvedValueOnce({
        text: JSON.stringify({
          title: '人工智能入门',
          summary: '从概念走向项目实践',
          stages: [
            {
              id: 'concepts',
              title: '人工智能基础概念',
              objective: '理解人工智能的基本概念',
              activities: ['比较不同人工智能应用'],
              evidence: ['概念图'],
              estimatedHours: 2,
              prerequisites: [],
            },
            {
              id: 'project',
              title: '人工智能项目实践',
              objective: '完成一个人工智能项目',
              activities: ['制作并测试项目'],
              evidence: ['项目作品'],
              estimatedHours: 3,
              prerequisites: ['concepts'],
            },
          ],
        }),
      });

    const response = await postLearningPath({
      profile: {
        age: 15,
        interests: ['人工智能'],
        currentKnowledge: [],
        goals: ['完成人工智能项目'],
        preferredModes: ['online'],
        weeklyHours: 3,
      },
      resources: [
        {
          id: 'ai-resource',
          title: '人工智能项目实践',
          description: '学习人工智能基础概念并完成项目实践',
          subjects: ['人工智能'],
          tags: ['项目'],
          deliveryMode: 'online',
        },
      ],
      mode: 'learning-science',
      reviewMode: 'fast',
    });
    const json = await response.json();

    expect(response.status).toBe(200);
    expect(json.finalPath.title).toBe('人工智能入门');
    expect(mocks.callLLM).toHaveBeenCalledTimes(2);
    expect(mocks.callLLM.mock.calls[1][0].prompt).toContain('上一次返回无法解析');
  });
});
