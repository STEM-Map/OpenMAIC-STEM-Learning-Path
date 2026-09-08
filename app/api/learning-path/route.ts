import { NextRequest } from 'next/server';
import { z } from 'zod';
import { callLLM } from '@/lib/ai/llm';
import { apiError, apiSuccess } from '@/lib/server/api-response';
import { resolveModelFromRequest } from '@/lib/server/resolve-model';
import activityCatalog from '@/data/learning-path/activity-catalog.json';
import {
  buildGeneratorPrompt,
  buildReviewerPrompt,
  buildRevisionPrompt,
  learnerProfileSchema,
  parseModelJson,
  parseModelValue,
  pathSchema,
  type LearningPath,
} from '@/lib/learning-path/workflow';
import {
  attachGeneratedContents,
  buildLearningPathViewModel,
  buildMissingContentPrompt,
  createStageAttachments,
  generatedNodeContentSchema,
  learningResourceSchema,
  type GeneratedNodeContent,
} from '@/lib/learning-path/resource-matching';

export const maxDuration = 300;

const generatedContentsResponseSchema = z.object({
  contents: generatedNodeContentSchema.array(),
});

const CONTENT_BATCH_SIZE = 2;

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
            : '\n上一次返回无法解析、字段不完整或违反约束。请重新生成完整结果，只输出一个合法 JSON，不要使用 Markdown 代码块或附加说明。';
        try {
          return parse(await invoke(`${prompt}${retryInstruction}`, maxOutputTokens));
        } catch (error) {
          lastError = error;
        }
      }
      throw lastError;
    };

    const initialPath: LearningPath = await generateStructured(
      buildGeneratorPrompt(profile, learningScience),
      (text) => parseModelJson(text, pathSchema),
    );
    const reviews = deepReview
      ? await Promise.all(
          (['critic', 'content-expert', 'learning-scientist'] as const).map((kind) =>
            generateStructured(buildReviewerPrompt(kind, profile, initialPath), parseModelValue),
          ),
        )
      : [];
    const skillPath = deepReview
      ? await generateStructured(
          buildRevisionPrompt(profile, initialPath, reviews, learningScience),
          (text) => parseModelJson(text, pathSchema),
        )
      : initialPath;

    let stageAttachments = createStageAttachments(skillPath, resources, profile);
    const missingStages = skillPath.stages.filter(
      (stage) =>
        stageAttachments.find((attachment) => attachment.stageId === stage.stageId)?.resources
          .length === 0,
    );
    let generatedContents: GeneratedNodeContent[] = [];
    for (let index = 0; index < missingStages.length; index += CONTENT_BATCH_SIZE) {
      const stageBatch = missingStages.slice(index, index + CONTENT_BATCH_SIZE);
      const expectedStageIds = new Set(stageBatch.map((stage) => stage.stageId));
      const response = await generateStructured(
        buildMissingContentPrompt(profile, stageBatch),
        (text) => {
          const parsed = generatedContentsResponseSchema.parse(parseModelValue(text));
          const returnedStageIds = parsed.contents.map((content) => content.stageId);
          if (
            returnedStageIds.length !== expectedStageIds.size ||
            new Set(returnedStageIds).size !== returnedStageIds.length ||
            returnedStageIds.some((stageId) => !expectedStageIds.has(stageId))
          ) {
            throw new Error('补充内容必须与本批次缺失节点一一对应');
          }
          return parsed;
        },
      );
      generatedContents = generatedContents.concat(response.contents);
    }
    stageAttachments = attachGeneratedContents(stageAttachments, generatedContents);

    const designPrinciples = learningScience
      ? ['技能前置关系', '能力渐进与支架', '认知负担控制', '迁移导向']
      : ['依据学习目标与学习者画像组织技能顺序'];
    const finalPath = buildLearningPathViewModel(skillPath, stageAttachments, designPrinciples);

    return apiSuccess({
      skillPath,
      stageAttachments,
      finalPath,
      metadata: {
        version: 3,
        contract: 'skill-goal-v1',
        skillGoalCount: skillPath.stages.length,
        resourceCount: resources.length,
        mode: learningScience ? 'learning-science' : 'baseline',
        hiddenReviewCount: reviews.length,
        reviewMode: deepReview ? 'deep' : 'fast',
        resourceCatalog: body.resources ? 'request' : 'sjtu-retagged-43',
        matchedNodeCount: stageAttachments.filter((stage) => stage.resources.length > 0).length,
        generatedNodeCount: stageAttachments.filter((stage) => stage.generatedContent).length,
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
