import { NextRequest } from 'next/server';
import { streamLLM } from '@/lib/ai/llm';
import { getStemAgents } from '@/lib/orchestration/registry/store';
import { apiError } from '@/lib/server/api-response';
import { resolveModelFromRequest } from '@/lib/server/resolve-model';
import { learningPathViewModelSchema } from '@/lib/learning-path/resource-matching';

export const maxDuration = 60;

interface CompanionMessage {
  role: 'user' | 'assistant';
  content: string;
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      path?: unknown;
      currentStageId?: string;
      messages?: CompanionMessage[];
    };
    const path = learningPathViewModelSchema.parse(body.path);
    const messages = (body.messages ?? [])
      .filter(
        (message): message is CompanionMessage =>
          (message.role === 'user' || message.role === 'assistant') &&
          typeof message.content === 'string' &&
          message.content.trim().length > 0,
      )
      .slice(-12);
    if (messages.length === 0 || messages.at(-1)?.role !== 'user') {
      return apiError('MISSING_REQUIRED_FIELD', 400, 'A user message is required');
    }

    const currentStage =
      path.stages.find((stage) => stage.stageId === body.currentStageId) ?? path.stages[0];
    const companion = getStemAgents().find((agent) => agent.id === 'stem-buddy');
    const { model } = await resolveModelFromRequest(request, body);
    const pathContext = JSON.stringify(path).slice(0, 30_000);
    const system = `${companion?.persona ?? '你是友好、耐心的 STEM 学习伙伴。'}

你正在陪伴学习者理解下面这条技能目标路径及其下游资源附件：
${pathContext}

当前学习节点：${JSON.stringify(currentStage)}

对话规则：
- 优先解释当前技能目标、前置关系和顺序，但可以解释它与前后目标的关系。
- 像同伴一样先理解困惑，再用年龄适宜、简明的中文解释；不要扮演传统课堂教师。
- 只能根据当前节点已有的资源或补充学习包提供指导，不得改写技能路径。
- 不虚构资料、链接、实验结果或已生成的视频。
- 如果问题涉及高风险实验，明确提醒成人监督和安全要求。
- 每次回答尽量控制在 300 字以内，必要时分点，并以一个可继续交流的问题结尾。`;

    const result = streamLLM(
      {
        model,
        system,
        messages,
        maxOutputTokens: 1000,
        maxRetries: 0,
        abortSignal: request.signal,
      },
      'learning-path-companion',
      { mode: 'disabled', enabled: false },
    );
    const encoder = new TextEncoder();
    const { readable, writable } = new TransformStream();
    const writer = writable.getWriter();

    void (async () => {
      try {
        for await (const chunk of result.textStream) {
          await writer.write(encoder.encode(chunk));
        }
        await writer.close();
      } catch (error) {
        await writer.abort(error);
      }
    })();

    return new Response(readable, {
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
      },
    });
  } catch (error) {
    return apiError(
      'INTERNAL_ERROR',
      500,
      '学习同伴暂时无法回复',
      error instanceof Error ? error.message : String(error),
    );
  }
}
