import { mkdtemp, readFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import caseAJson from '@/fixtures/stem-path/learners/case-a.json';
import caseBJson from '@/fixtures/stem-path/learners/case-b.json';
import caseCJson from '@/fixtures/stem-path/learners/case-c.json';
import mockPrinciplesJson from '@/fixtures/stem-path/mock-learning-science-principles.json';
import { SKILL_GOALS } from '@/lib/stem-path/skill-goals';
import {
  learnerProfileSchema,
  learningPathSchema,
  learningSciencePrincipleSchema,
  workflowArtifactSchema,
} from '@/lib/stem-path/schemas';
import { runStemPathWorkflow } from '@/lib/stem-path/workflow/run-workflow';
import { saveWorkflowArtifact } from '@/lib/stem-path/services/artifact-store';

const mockPrinciples = learningSciencePrincipleSchema.array().parse(mockPrinciplesJson);
const cases = [
  ['case-a', learnerProfileSchema.parse(caseAJson)],
  ['case-b', learnerProfileSchema.parse(caseBJson)],
  ['case-c', learnerProfileSchema.parse(caseCJson)],
] as const;
const allowedGoals = new Set<string>(SKILL_GOALS);
const stageKeys = ['fitReason', 'prerequisiteSkillGoals', 'skillGoal', 'stageId'];

describe('STEM skill-goal bounded multi-agent workflow', () => {
  it.each(cases)(
    '%s runs end-to-end with valid skill-only V1 and revised final path',
    async (caseId, profile) => {
      const artifact = await runStemPathWorkflow({
        caseId,
        profile,
        principles: [],
        condition: 'baseline',
        seed: 42,
        runId: `${caseId}-test`,
      });

      expect(workflowArtifactSchema.safeParse(artifact).success).toBe(true);
      expect(learningPathSchema.safeParse(artifact.versions[0]).success).toBe(true);
      expect(learningPathSchema.safeParse(artifact.versions.at(-1)).success).toBe(true);
      expect(artifact.versions.length).toBeGreaterThanOrEqual(2);
      expect(artifact.revisionCount).toBeLessThanOrEqual(2);
      expect(artifact.evaluations.at(-1)!.totalScore).toBeGreaterThan(
        artifact.evaluations[0].totalScore,
      );
      for (const version of artifact.versions) {
        for (const stage of version.stages) {
          expect(Object.keys(stage).sort()).toEqual(stageKeys);
          expect(allowedGoals.has(stage.skillGoal)).toBe(true);
        }
      }
    },
  );

  it('rejects concrete content fields and invalid prerequisite order', () => {
    const base = {
      pathId: 'strict-contract',
      learnerSummary: '测试画像',
      rationale: {
        profileFactors: ['测试'],
        sequencingReasons: ['测试'],
      },
      assumptions: [],
      warnings: [],
      version: 1,
    };
    expect(
      learningPathSchema.safeParse({
        ...base,
        stages: [
          {
            stageId: 'stage-1',
            skillGoal: '科学探究',
            prerequisiteSkillGoals: [],
            fitReason: '匹配兴趣',
            activities: ['不应允许的活动'],
          },
          {
            stageId: 'stage-2',
            skillGoal: '数据分析',
            prerequisiteSkillGoals: ['科学探究'],
            fitReason: '承接前序目标',
          },
        ],
      }).success,
    ).toBe(false);
    expect(
      learningPathSchema.safeParse({
        ...base,
        stages: [
          {
            stageId: 'stage-1',
            skillGoal: '科学探究',
            prerequisiteSkillGoals: ['数据分析'],
            fitReason: '错误引用后续目标',
          },
          {
            stageId: 'stage-2',
            skillGoal: '数据分析',
            prerequisiteSkillGoals: [],
            fitReason: '后续目标',
          },
        ],
      }).success,
    ).toBe(false);
  });

  it('grounds reviewer issues in real stages and applies every must-fix issue', async () => {
    const artifact = await runStemPathWorkflow({
      caseId: 'case-b',
      profile: cases[1][1],
      principles: [],
      condition: 'baseline',
      runId: 'revision-test',
    });
    const stageIds = new Set(artifact.versions[0].stages.map((stage) => stage.stageId));
    for (const review of artifact.reviewRounds.flat()) {
      for (const issue of review.issues) {
        expect(issue.stageIds.length).toBeGreaterThan(0);
        expect(issue.stageIds.every((id) => stageIds.has(id))).toBe(true);
      }
    }
    const mustFixIds = artifact.revisionBriefs[0].mustFix.map((issue) => issue.issueId);
    const final = artifact.versions.at(-1)!;
    expect(mustFixIds.every((id) => final.appliedIssueIds?.includes(id))).toBe(true);
    expect(artifact.diffs[0].changedStages.length).toBeGreaterThan(0);
    expect(
      artifact.diffs[0].changedStages.some((stage) =>
        stage.changedFields.includes('prerequisiteSkillGoals'),
      ),
    ).toBe(true);
  });

  it('changes only skill-level design across mock conditions', async () => {
    const profile = cases[2][1];
    const baseline = await runStemPathWorkflow({
      caseId: 'case-c',
      profile,
      principles: [],
      condition: 'baseline',
      maxRevisions: 0,
      runId: 'condition-baseline',
    });
    const structured = await runStemPathWorkflow({
      caseId: 'case-c',
      profile,
      principles: mockPrinciples,
      condition: 'structured',
      maxRevisions: 0,
      runId: 'condition-structured',
    });

    expect(structured.planningBrief).toBeDefined();
    expect(structured.versions[0].stages.length).toBeGreaterThan(
      baseline.versions[0].stages.length,
    );
    expect(JSON.stringify(structured.versions[0])).not.toMatch(
      /resourceIds|activities|completionEvidence|estimatedTimeHours/,
    );
  });

  it('is reproducible after removing run telemetry', async () => {
    const input = {
      caseId: 'case-a',
      profile: cases[0][1],
      principles: mockPrinciples,
      condition: 'few-shot' as const,
      maxRevisions: 0,
      seed: 77,
    };
    const [left, right] = await Promise.all([
      runStemPathWorkflow({ ...input, runId: 'left' }),
      runStemPathWorkflow({ ...input, runId: 'right' }),
    ]);
    const stable = (artifact: typeof left) => ({
      condition: artifact.condition,
      seed: artifact.seed,
      planningBrief: artifact.planningBrief,
      versions: artifact.versions,
      reviews: artifact.reviewRounds,
      briefs: artifact.revisionBriefs,
      diffs: artifact.diffs,
      evaluations: artifact.evaluations,
      stopReason: artifact.stopReason,
      explanation: artifact.explanation,
    });
    expect(stable(left)).toEqual(stable(right));
  });

  it('saves a complete replayable skill-goal run artifact', async () => {
    const artifact = await runStemPathWorkflow({
      caseId: 'case-c',
      profile: cases[2][1],
      principles: [],
      condition: 'baseline',
      runId: 'artifact-test',
    });
    const tempRoot = await mkdtemp(path.join(os.tmpdir(), 'stem-path-test-'));
    const outputPath = await saveWorkflowArtifact(artifact, tempRoot);
    const saved = workflowArtifactSchema.parse(JSON.parse(await readFile(outputPath, 'utf8')));
    expect(saved.schemaVersion).toBe('2.0.0');
    expect(saved.versions[0].version).toBe(1);
    expect(saved.reviewRounds.length).toBeGreaterThan(0);
    expect(saved.calls.every((call) => call.inputTokens === 0)).toBe(true);
  });
});
