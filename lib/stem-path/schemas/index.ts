import { z } from 'zod';
import { SKILL_GOALS } from '../skill-goals';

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

export const recommendationRationaleSchema = z
  .object({
    profileFactors: z.array(z.string()),
    sequencingReasons: z.array(z.string()),
    learningSciencePrinciples: z.array(z.string()).optional(),
  })
  .strict();

export const skillGoalSchema = z.enum(SKILL_GOALS);

export const learningPathStageSchema = z
  .object({
    stageId: z.string().min(1),
    skillGoal: skillGoalSchema,
    prerequisiteSkillGoals: z.array(skillGoalSchema),
    fitReason: z.string().min(1),
  })
  .strict();

export const learningPathSchema = z
  .object({
    pathId: z.string().min(1),
    learnerSummary: z.string().min(1),
    stages: z.array(learningPathStageSchema).min(2).max(6),
    rationale: recommendationRationaleSchema,
    assumptions: z.array(z.string()),
    warnings: z.array(z.string()),
    version: z.number().int().positive(),
    appliedIssueIds: z.array(z.string()).optional(),
  })
  .strict()
  .superRefine((path, ctx) => {
    const stageIds = new Set<string>();
    const earlierGoals = new Set<(typeof SKILL_GOALS)[number]>();
    for (const [index, stage] of path.stages.entries()) {
      if (stageIds.has(stage.stageId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['stages', index, 'stageId'],
          message: `Duplicate stageId: ${stage.stageId}`,
        });
      }
      stageIds.add(stage.stageId);
      for (const prerequisite of stage.prerequisiteSkillGoals) {
        if (!earlierGoals.has(prerequisite)) {
          ctx.addIssue({
            code: 'custom',
            path: ['stages', index, 'prerequisiteSkillGoals'],
            message: `Prerequisite skill must appear earlier in the path: ${prerequisite}`,
          });
        }
      }
      earlierGoals.add(stage.skillGoal);
    }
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

export const publicPlanningBriefSchema = z
  .object({
    learnerNeeds: z.array(z.string()),
    priorKnowledge: z.array(z.string()),
    desiredOutcomes: z.array(z.string()),
    targetSkillGoals: z.array(skillGoalSchema),
    prerequisiteChain: z.array(z.string()),
    cognitiveLoad: z.string(),
    scaffoldingPrinciples: z.array(z.string()),
    progressionPrinciples: z.array(z.string()),
    personalizationNotes: z.array(z.string()),
  })
  .strict();

export const scoreDimensionsSchema = z
  .object({
    profileAlignment: z.number().min(1).max(5),
    goalVocabularyCompliance: z.number().min(1).max(5),
    sequenceCoherence: z.number().min(1).max(5),
    prerequisiteCorrectness: z.number().min(1).max(5),
    progressionQuality: z.number().min(1).max(5),
    cognitiveLoadAppropriateness: z.number().min(1).max(5),
    personalizationQuality: z.number().min(1).max(5),
    explanationFaithfulness: z.number().min(1).max(5),
    skillCoverage: z.number().min(1).max(5),
  })
  .strict();

export const pathEvaluationSchema = z
  .object({
    dimensions: scoreDimensionsSchema,
    totalScore: z.number().min(0).max(100),
    invalidSkillGoalRate: z.number().min(0).max(1),
    hardFailures: z.array(z.string()),
  })
  .strict();

export const userExplanationSchema = z
  .object({
    summary: z.string(),
    whyThisPathFitsYou: z.array(z.string()),
    whyThisOrderWasChosen: z.array(z.string()),
    learningPrinciplesUsed: z.array(
      z.object({
        principle: z.string(),
        plainLanguageExplanation: z.string(),
        pathStageIds: z.array(z.string()),
      }),
    ),
    profileMatches: z.array(z.string()),
    stageRationales: z.array(
      z
        .object({
          stageId: z.string(),
          skillGoal: skillGoalSchema,
          rationale: z.string(),
        })
        .strict(),
    ),
    principlesUsed: z.array(
      z.object({ principleId: z.string(), application: z.string(), stageIds: z.array(z.string()) }),
    ),
    caveats: z.array(z.string()),
  })
  .strict();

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

export const workflowArtifactSchema = z
  .object({
    schemaVersion: z.literal('2.0.0'),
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
  })
  .strict();

export type LearnerProfile = z.infer<typeof learnerProfileSchema>;
export type StemResource = z.infer<typeof stemResourceSchema>;
export type SkillGoal = z.infer<typeof skillGoalSchema>;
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
