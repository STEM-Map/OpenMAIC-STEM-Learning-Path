import { NextRequest } from 'next/server';
import { callLLM } from '@/lib/ai/llm';
import { apiError, apiSuccess } from '@/lib/server/api-response';
import { resolveModelFromRequest } from '@/lib/server/resolve-model';
import activityCatalog from '@/data/learning-path/activity-catalog.json';
import {
  attachResources,
  attachGeneratedContents,
  buildCompletePathPrompt,
  buildMissingContentPrompt,
  buildGeneratorPrompt,
  buildReviewerPrompt,
  buildRevisionPrompt,
  learnerProfileSchema,
  generatedNodeContentSchema,
  learningResourceSchema,
  parseModelJson,
  pathSchema,
  type GeneratedNodeContent,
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
    const resources = learningResourceSchema.array().parse(body.resources ?? activityCatalog);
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

    let generatedContents: GeneratedNodeContent[] = [];
    let initialPath: LearningPath;
    if (deepReview) {
      initialPath = parseModelJson(
        await invoke(buildGeneratorPrompt(profile, learningScience)),
        pathSchema,
      );
    } else {
      const complete = parseJsonObject(
        await invoke(buildCompletePathPrompt(profile, learningScience)),
      ) as { path?: unknown; contents?: unknown };
      initialPath = pathSchema.parse(complete.path);
      const parsedContents = generatedNodeContentSchema.array().safeParse(complete.contents);
      generatedContents = parsedContents.success ? parsedContents.data : [];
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
    let finalPath = attachResources(v2, resources, profile);
    finalPath.designPrinciples = learningScience
      ? ['先备知识与渐隐支架', '主动练习与提取练习', '及时反馈与修订', '反思与迁移']
      : ['依据学习目标与学习者画像组织阶段'];

    finalPath = attachGeneratedContents(finalPath, generatedContents);
    const missingStages = finalPath.stages.filter(
      (stage) => stage.resources.length === 0 && !stage.generatedContent,
    );
    if (missingStages.length > 0) {
      const rawContents = parseJsonObject(
        await invoke(buildMissingContentPrompt(profile, missingStages)),
      ) as { contents?: unknown };
      const supplementalContents = generatedNodeContentSchema.array().parse(rawContents.contents);
      finalPath = attachGeneratedContents(finalPath, supplementalContents);
    }

    return apiSuccess({
      finalPath,
      metadata: {
        version: 2,
        resourceCount: resources.length,
        mode: learningScience ? 'learning-science' : 'baseline',
        hiddenReviewCount: reviews.length,
        reviewMode: deepReview ? 'deep' : 'fast',
        resourceCatalog: body.resources ? 'request' : 'activity-catalog',
        matchedNodeCount: finalPath.stages.filter((stage) => stage.resources.length > 0).length,
        generatedNodeCount: finalPath.stages.filter((stage) => stage.generatedContent).length,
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
