import { NextRequest } from 'next/server';
import { z } from 'zod';
import { callLLM } from '@/lib/ai/llm';
import { apiError, apiSuccess } from '@/lib/server/api-response';
import { resolveModelFromRequest } from '@/lib/server/resolve-model';
import activityCatalog from '@/data/learning-path/activity-catalog.json';
import {
  attachResources,
  attachGeneratedContents,
  buildMissingContentPrompt,
  buildGeneratorPrompt,
  buildReviewerPrompt,
  buildRevisionPrompt,
  learnerProfileSchema,
  generatedNodeContentSchema,
  learningResourceSchema,
  parseModelJson,
  parseModelValue,
  pathSchema,
  type GeneratedNodeContent,
  type LearningPath,
} from '@/lib/learning-path/workflow';

export const maxDuration = 300;

const generatedContentsResponseSchema = z.object({
  contents: generatedNodeContentSchema.array(),
});

const CONTENT_BATCH_SIZE = 2;

function parseJsonObject(text: string): unknown {
  return parseModelValue(text);
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const profile = learnerProfileSchema.parse(body.profile);
    const resources = learningResourceSchema.array().parse(body.resources ?? activityCatalog);
    const learningScience = body.mode === 'learning-science';
    const deepReview = body.reviewMode === 'deep';
    const { model, thinkingConfig } = await resolveModelFromRequest(request, body);
    const invoke = async (prompt: string, maxOutputTokens = 6000) =>
      (
        await callLLM(
          {
            model,
            prompt,
            maxOutputTokens,
            maxRetries: 0,
            abortSignal: AbortSignal.timeout(180_000),
          },
          'learning-path',
          { retries: 0 },
          deepReview ? thinkingConfig : { mode: 'disabled', enabled: false },
        )
      ).text;

    const generateStructured = async <T>(
      prompt: string,
      parse: (text: string) => T,
      maxOutputTokens = 6000,
    ): Promise<T> => {
      let lastError: unknown;
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const retryInstruction =
          attempt === 0
            ? ''
            : '\n上一次返回无法解析或字段不完整。请重新生成完整结果，只输出一个合法 JSON，不要使用 Markdown 代码块或附加说明。';
        try {
          return parse(await invoke(`${prompt}${retryInstruction}`, maxOutputTokens));
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError;
    };

    let generatedContents: GeneratedNodeContent[] = [];
    const initialPath: LearningPath = await generateStructured(
      buildGeneratorPrompt(profile, learningScience),
      (text) => parseModelJson(text, pathSchema),
    );
    const reviews = deepReview
      ? await Promise.all(
          (['critic', 'content-expert', 'learning-scientist'] as const).map(async (kind) => {
            return generateStructured(
              buildReviewerPrompt(kind, profile, initialPath),
              parseJsonObject,
            );
          }),
        )
      : [];
    const v2 = deepReview
      ? await generateStructured(
          buildRevisionPrompt(profile, initialPath, reviews, learningScience),
          (text) => parseModelJson(text, pathSchema),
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
    for (let index = 0; index < missingStages.length; index += CONTENT_BATCH_SIZE) {
      const stageBatch = missingStages.slice(index, index + CONTENT_BATCH_SIZE);
      const response = await generateStructured(
        buildMissingContentPrompt(profile, stageBatch),
        (text) => generatedContentsResponseSchema.parse(parseJsonObject(text)),
      );
      generatedContents = generatedContents.concat(response.contents);
    }
    finalPath = attachGeneratedContents(finalPath, generatedContents);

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
