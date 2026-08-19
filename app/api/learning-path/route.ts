import { NextRequest } from 'next/server';
import { callLLM } from '@/lib/ai/llm';
import { apiError, apiSuccess } from '@/lib/server/api-response';
import { resolveModelFromRequest } from '@/lib/server/resolve-model';
import {
  buildCompletePathPrompt,
  buildGeneratorPrompt,
  buildReviewerPrompt,
  buildRevisionPrompt,
  finalLearningPathSchema,
  learnerProfileSchema,
  parseModelJson,
  pathSchema,
  type LearningPath,
} from '@/lib/learning-path/workflow';

export const maxDuration = 300;

function parseJsonObject(text: string): unknown {
  return JSON.parse(
    text
      .trim()
      .replace(/^```(?:json)?\s*/, '')
      .replace(/\s*```$/, ''),
  );
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const profile = learnerProfileSchema.parse(body.profile);
    const learningScience = body.mode === 'learning-science';
    const deepReview = body.reviewMode === 'deep';
    const { model, thinkingConfig } = await resolveModelFromRequest(request, body);
    const invoke = async (prompt: string) =>
      (
        await callLLM(
          {
            model,
            prompt,
            maxOutputTokens: 6000,
            maxRetries: 0,
            abortSignal: AbortSignal.timeout(180_000),
          },
          'learning-path',
          { retries: 0 },
          deepReview ? thinkingConfig : { mode: 'disabled', enabled: false },
        )
      ).text;

    let initialPath: LearningPath;
    if (deepReview) {
      initialPath = parseModelJson(
        await invoke(buildGeneratorPrompt(profile, learningScience)),
        pathSchema,
      );
    } else {
      initialPath = parseModelJson(
        await invoke(buildCompletePathPrompt(profile, learningScience)),
        pathSchema,
      );
    }
    const reviews = deepReview
      ? await Promise.all(
          (['critic', 'content-expert', 'learning-scientist'] as const).map(async (kind) => {
            const raw = await invoke(buildReviewerPrompt(kind, profile, initialPath));
            return parseJsonObject(raw);
          }),
        )
      : [];
    const v2 = deepReview
      ? parseModelJson(
          await invoke(buildRevisionPrompt(profile, initialPath, reviews, learningScience)),
          pathSchema,
        )
      : initialPath;
    const finalPath = finalLearningPathSchema.parse({
      ...v2,
      designPrinciples: learningScience
        ? ['技能前置关系', '能力渐进与支架', '认知负担控制', '迁移导向']
        : ['依据学习目标与学习者画像组织技能顺序'],
    });

    return apiSuccess({
      finalPath,
      metadata: {
        version: deepReview ? 2 : 1,
        skillGoalCount: finalPath.stages.length,
        mode: learningScience ? 'learning-science' : 'baseline',
        hiddenReviewCount: reviews.length,
        reviewMode: deepReview ? 'deep' : 'fast',
        resourceAttachment: 'deferred-to-feature2',
      },
    });
  } catch (error) {
    return apiError(
      'GENERATION_FAILED',
      400,
      'Unable to generate a learning path',
      error instanceof Error ? error.message : 'Unknown error',
    );
  }
}
