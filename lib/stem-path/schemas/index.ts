import { z } from 'zod';

export const learningModeSchema = z.enum([
  'hands-on',
  'video',
  'reading',
  'discussion',
  'project-based',
  'field-visit',
]);

export const locationSchema = z.object({
  district: z.string().optional(),
  latitude: z.number().optional(),
  longitude: z.number().optional(),
});

export const learnerProfileSchema = z.object({
  learnerId: z.string().min(1),
  age: z.number().int().min(6).max(18),
  grade: z.string().optional(),
  location: locationSchema.optional(),
  interests: z.array(z.string().min(1)).min(1),
  currentKnowledge: z.array(z.string()),
  learningGoals: z.array(z.string().min(1)).min(1),
  preferredLearningModes: z.array(learningModeSchema).min(1),
  weeklyTimeBudgetHours: z.number().positive().max(40),
  targetDurationWeeks: z.number().int().positive().max(52).optional(),
  accessibilityNeeds: z.array(z.string()).optional(),
  constraints: z.array(z.string()).optional(),
});

export const stemResourceSchema = z.object({
  resourceId: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  resourceType: z.enum(['course', 'activity', 'venue', 'project', 'mooc', 'workshop']),
  deliveryMode: z.enum(['online', 'offline', 'hybrid']),
  subjects: z.array(z.string().min(1)).min(1),
  ageRange: z.object({ min: z.number().int(), max: z.number().int() }).optional(),
  prerequisites: z.array(z.string()).optional(),
  learningOutcomes: z.array(z.string()).optional(),
  location: z
    .object({
      name: z.string(),
      district: z.string().optional(),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
    })
    .optional(),
  duration: z.string().optional(),
  schedule: z.string().optional(),
  cost: z.string().optional(),
  sourceUrl: z.string().url().optional(),
  tags: z.array(z.string()).optional(),
});

export const recommendationRationaleSchema = z.object({
  profileFactors: z.array(z.string()),
  resourceSelectionReasons: z.array(z.string()),
  sequencingReasons: z.array(z.string()),
  learningSciencePrinciples: z.array(z.string()).optional(),
});

export const externalSuggestionSchema = z.object({
  title: z.string(),
  reason: z.string(),
  verificationStatus: z.literal('unverified'),
});

export const learningPathStageSchema = z.object({
  stageId: z.string().min(1),
  title: z.string().min(1),
  objective: z.string().min(1),
  resourceIds: z.array(z.string()),
  activities: z.array(z.string().min(1)).min(1),
  expectedLearningOutcomes: z.array(z.string().min(1)).min(1),
  estimatedTimeHours: z.number().positive(),
  prerequisites: z.array(z.string()),
  completionEvidence: z.array(z.string().min(1)).min(1),
});

export const learningPathSchema = z.object({
  pathId: z.string().min(1),
  learnerSummary: z.string().min(1),
  pathGoal: z.string().min(1),
  estimatedDurationWeeks: z.number().int().positive(),
  stages: z.array(learningPathStageSchema).min(2),
  rationale: recommendationRationaleSchema,
  assumptions: z.array(z.string()),
  warnings: z.array(z.string()),
  externalSuggestions: z.array(externalSuggestionSchema).optional(),
  version: z.number().int().positive(),
  appliedIssueIds: z.array(z.string()).optional(),
});

export const reviewerSchema = z.enum(['general', 'content-expert', 'learning-scientist']);
export const severitySchema = z.enum(['critical', 'major', 'minor']);

export const reviewIssueSchema = z.object({
  issueId: z.string().min(1),
  severity: severitySchema,
  stageIds: z.array(z.string().min(1)).min(1),
  description: z.string().min(1),
  evidence: z.string().min(1),
  recommendation: z.string().min(1),
});

export const reviewResultSchema = z.object({
  reviewer: reviewerSchema,
  overallScore: z.number().min(0).max(100),
  dimensionScores: z.record(z.string(), z.number().min(0).max(100)),
  strengths: z.array(z.string()),
  issues: z.array(reviewIssueSchema),
  mustFix: z.array(z.string()),
  optionalImprovements: z.array(z.string()),
});

export const aggregatedIssueSchema = reviewIssueSchema.extend({
  raisedBy: z.array(reviewerSchema).min(1),
  conflict: z.boolean(),
});

export const revisionBriefSchema = z.object({
  mustFix: z.array(aggregatedIssueSchema),
  optionalImprovements: z.array(aggregatedIssueSchema),
  conflicts: z.array(z.string()),
  summary: z.string(),
});

export const learningSciencePrincipleSchema = z.object({
  principleId: z.string().min(1),
  name: z.string().min(1),
  summary: z.string().min(1),
  applicableConditions: z.array(z.string()),
  designImplications: z.array(z.string()),
  antiPatterns: z.array(z.string()),
  example: z.string().optional(),
  source: z.string().optional(),
});

export const learningScienceKnowledgeBundleSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  status: z.literal('structured-from-user-materials'),
  sourceFiles: z
    .array(
      z.object({
        path: z.string().min(1),
        sha256: z
          .string()
          .regex(/^[a-f0-9]{64}$/)
          .optional(),
      }),
    )
    .min(1),
  principles: z.array(learningSciencePrincipleSchema).min(1),
  provenanceNotes: z.array(z.string()),
});

export const experimentConditionSchema = z.enum([
  'baseline',
  'direct',
  'structured',
  'few-shot',
  'theory-retrieval',
]);

export const publicPlanningBriefSchema = z.object({
  learnerNeeds: z.array(z.string()),
  priorKnowledge: z.array(z.string()),
  learningObjectives: z.array(z.string()),
  prerequisiteChain: z.array(z.string()),
  cognitiveLoad: z.string(),
  scaffolding: z.array(z.string()),
  activeLearningMechanism: z.array(z.string()),
  feedbackMechanism: z.array(z.string()),
  motivationSupport: z.array(z.string()),
  transferOrReflection: z.array(z.string()),
  resourceJustification: z.array(z.string()),
});

export const scoreDimensionsSchema = z.object({
  profileAlignment: z.number().min(1).max(5),
  goalAlignment: z.number().min(1).max(5),
  resourceRelevance: z.number().min(1).max(5),
  sequenceCoherence: z.number().min(1).max(5),
  prerequisiteCorrectness: z.number().min(1).max(5),
  feasibility: z.number().min(1).max(5),
  cognitiveLoadAppropriateness: z.number().min(1).max(5),
  scaffoldingQuality: z.number().min(1).max(5),
  activeLearningQuality: z.number().min(1).max(5),
  feedbackAndReflection: z.number().min(1).max(5),
  motivationSupport: z.number().min(1).max(5),
  explanationFaithfulness: z.number().min(1).max(5),
  diversityOfResources: z.number().min(1).max(5),
});

export const pathEvaluationSchema = z.object({
  dimensions: scoreDimensionsSchema,
  totalScore: z.number().min(0).max(100),
  hallucinationRate: z.number().min(0).max(1),
  hardFailures: z.array(z.string()),
});

export const userExplanationSchema = z.object({
  summary: z.string(),
  whyThisPathFitsYou: z.array(z.string()),
  whyTheseResourcesWereSelected: z.array(z.string()),
  whyThisOrderWasChosen: z.array(z.string()),
  learningPrinciplesUsed: z.array(
    z.object({
      principle: z.string(),
      plainLanguageExplanation: z.string(),
      pathStageIds: z.array(z.string()),
    }),
  ),
  profileMatches: z.array(z.string()),
  stageRationales: z.array(z.object({ stageId: z.string(), rationale: z.string() })),
  principlesUsed: z.array(
    z.object({ principleId: z.string(), application: z.string(), stageIds: z.array(z.string()) }),
  ),
  resourceRationales: z.array(z.object({ resourceId: z.string(), rationale: z.string() })),
  caveats: z.array(z.string()),
});

export const callMetricSchema = z.object({
  agent: z.string(),
  startedAt: z.string(),
  latencyMs: z.number().nonnegative(),
  inputTokens: z.number().int().nonnegative(),
  outputTokens: z.number().int().nonnegative(),
  retries: z.number().int().nonnegative(),
  error: z.string().optional(),
});

export const pathDiffSchema = z.object({
  fromVersion: z.number().int(),
  toVersion: z.number().int(),
  changedStages: z.array(
    z.object({
      stageId: z.string(),
      changedFields: z.array(z.string()),
      summary: z.string(),
    }),
  ),
  appliedIssueIds: z.array(z.string()),
});

export const workflowArtifactSchema = z.object({
  schemaVersion: z.literal('1.0.0'),
  runId: z.string(),
  caseId: z.string(),
  condition: experimentConditionSchema,
  theoryContext: z.object({
    status: z.enum(['none', 'mock', 'formal']),
    formalExperiment: z.boolean(),
    sourceFiles: z.array(z.string()),
    warning: z.string().optional(),
  }),
  backend: z.string(),
  seed: z.number().int(),
  startedAt: z.string(),
  finishedAt: z.string(),
  candidateResources: z.array(stemResourceSchema),
  planningBrief: publicPlanningBriefSchema.optional(),
  versions: z.array(learningPathSchema).min(1),
  reviewRounds: z.array(z.array(reviewResultSchema)),
  revisionBriefs: z.array(revisionBriefSchema),
  diffs: z.array(pathDiffSchema),
  evaluations: z.array(pathEvaluationSchema),
  calls: z.array(callMetricSchema),
  revisionCount: z.number().int().min(0).max(2),
  stopReason: z.enum([
    'quality_threshold',
    'revision_limit',
    'no_actionable_review',
    'no_revisions_requested',
  ]),
  explanation: userExplanationSchema,
});

export type LearnerProfile = z.infer<typeof learnerProfileSchema>;
export type StemResource = z.infer<typeof stemResourceSchema>;
export type LearningPath = z.infer<typeof learningPathSchema>;
export type LearningPathStage = z.infer<typeof learningPathStageSchema>;
export type ReviewIssue = z.infer<typeof reviewIssueSchema>;
export type ReviewResult = z.infer<typeof reviewResultSchema>;
export type RevisionBrief = z.infer<typeof revisionBriefSchema>;
export type LearningSciencePrinciple = z.infer<typeof learningSciencePrincipleSchema>;
export type LearningScienceKnowledgeBundle = z.infer<typeof learningScienceKnowledgeBundleSchema>;
export type ExperimentCondition = z.infer<typeof experimentConditionSchema>;
export type PublicPlanningBrief = z.infer<typeof publicPlanningBriefSchema>;
export type PathEvaluation = z.infer<typeof pathEvaluationSchema>;
export type CallMetric = z.infer<typeof callMetricSchema>;
export type PathDiff = z.infer<typeof pathDiffSchema>;
export type WorkflowArtifact = z.infer<typeof workflowArtifactSchema>;
export type UserExplanation = z.infer<typeof userExplanationSchema>;
