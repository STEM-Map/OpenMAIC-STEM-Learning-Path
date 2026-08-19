import { performance } from 'node:perf_hooks';
import { aggregateReviews } from './aggregate-reviews';
import { diffPaths } from './path-diff';
import { generatePathV1, revisePath } from '../agents/path-generator';
import { runContentExpert, runGeneralCritic, runLearningScientist } from '../agents/reviewers';
import { evaluatePath } from '../evaluation/scorer';
import { buildUserExplanation } from '../services/user-explanation';
import {
  experimentConditionSchema,
  learnerProfileSchema,
  learningSciencePrincipleSchema,
  workflowArtifactSchema,
  type CallMetric,
  type ExperimentCondition,
  type LearnerProfile,
  type LearningSciencePrinciple,
  type WorkflowArtifact,
} from '../schemas';

export interface RunStemWorkflowOptions {
  caseId: string;
  profile: LearnerProfile;
  principles: LearningSciencePrinciple[];
  condition?: ExperimentCondition;
  maxRevisions?: number;
  qualityThreshold?: number;
  seed?: number;
  runId?: string;
  theoryContext?: WorkflowArtifact['theoryContext'];
}

async function measured<T>(
  calls: CallMetric[],
  agent: string,
  operation: () => Promise<T> | T,
): Promise<T> {
  const startedAt = new Date().toISOString();
  const start = performance.now();
  try {
    const result = await operation();
    calls.push({
      agent,
      startedAt,
      latencyMs: Math.round((performance.now() - start) * 100) / 100,
      inputTokens: 0,
      outputTokens: 0,
      retries: 0,
    });
    return result;
  } catch (error) {
    calls.push({
      agent,
      startedAt,
      latencyMs: Math.round((performance.now() - start) * 100) / 100,
      inputTokens: 0,
      outputTokens: 0,
      retries: 0,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
}

export async function runStemPathWorkflow(
  options: RunStemWorkflowOptions,
): Promise<WorkflowArtifact> {
  const startedAt = new Date().toISOString();
  const profile = learnerProfileSchema.parse(options.profile);
  const principles = learningSciencePrincipleSchema.array().parse(options.principles);
  const condition = experimentConditionSchema.parse(options.condition ?? 'baseline');
  const maxRevisions = Math.max(0, Math.min(2, options.maxRevisions ?? 2));
  const qualityThreshold = Math.max(0, Math.min(100, options.qualityThreshold ?? 80));
  const calls: CallMetric[] = [];
  const generated = await measured(calls, 'path-generator', () =>
    generatePathV1({ profile, condition }),
  );
  const versions = [generated.path];
  const evaluations = [evaluatePath(generated.path, profile)];
  const reviewRounds = [];
  const revisionBriefs = [];
  const diffs = [];
  let revisionCount = 0;
  let stopReason: WorkflowArtifact['stopReason'] =
    maxRevisions === 0 ? 'no_revisions_requested' : 'revision_limit';

  while (revisionCount < maxRevisions && evaluations.at(-1)!.totalScore < qualityThreshold) {
    const current = versions.at(-1)!;
    const reviews = await Promise.all([
      measured(calls, 'general-critic', () => runGeneralCritic(current, profile)),
      measured(calls, 'content-expert', () => runContentExpert(current)),
      measured(calls, 'learning-scientist', () => runLearningScientist(current)),
    ]);
    reviewRounds.push(reviews);
    const brief = aggregateReviews(reviews);
    revisionBriefs.push(brief);
    if (brief.mustFix.length === 0) {
      stopReason = 'no_actionable_review';
      break;
    }
    const revised = await measured(calls, 'path-reviser', () =>
      revisePath({ path: current, brief, profile }),
    );
    versions.push(revised);
    diffs.push(diffPaths(current, revised));
    evaluations.push(evaluatePath(revised, profile));
    revisionCount += 1;
  }

  if (evaluations.at(-1)!.totalScore >= qualityThreshold) {
    stopReason = 'quality_threshold';
  } else if (revisionCount >= maxRevisions && maxRevisions > 0) {
    stopReason = 'revision_limit';
  }

  const finalPath = versions.at(-1)!;
  const artifact = {
    schemaVersion: '2.0.0' as const,
    runId:
      options.runId ??
      `${options.caseId}-${condition}-seed${options.seed ?? 42}-${Date.now().toString(36)}`,
    caseId: options.caseId,
    condition,
    theoryContext: options.theoryContext ?? {
      status: principles.length > 0 ? ('mock' as const) : ('none' as const),
      formalExperiment: false,
      sourceFiles: [],
      ...(principles.length > 0
        ? { warning: 'Unclassified principles supplied; not a formal experiment.' }
        : {}),
    },
    backend: 'deterministic-skill-goals-v2',
    seed: options.seed ?? 42,
    startedAt,
    finishedAt: new Date().toISOString(),
    planningBrief: generated.planningBrief,
    versions,
    reviewRounds,
    revisionBriefs,
    diffs,
    evaluations,
    calls,
    revisionCount,
    stopReason,
    explanation: buildUserExplanation({
      path: finalPath,
      profile,
      principles,
    }),
  };
  return workflowArtifactSchema.parse(artifact);
}
