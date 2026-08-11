import { describe, expect, test } from 'vitest';
import { loadFeature1Fixtures } from '@/scripts/feature1-fixtures';
import { runStemPathWorkflow } from '@/lib/stem-path/workflow/run-workflow';
import { getDefaultAgents, getStemAgents } from '@/lib/orchestration/registry/store';

describe('STEM learning-path integration', () => {
  test('runs the baseline review and revision workflow', async () => {
    const fixtures = await loadFeature1Fixtures('case-a');
    const result = await runStemPathWorkflow({
      caseId: 'case-a',
      profile: fixtures.profile,
      resourceCatalog: fixtures.resources,
      principles: [],
      condition: 'baseline',
      runId: 'case-a-test',
    });

    expect(result.versions.length).toBeGreaterThan(1);
    expect(result.evaluations.at(-1)!.totalScore).toBeGreaterThanOrEqual(80);
    expect(result.explanation).toBeDefined();
  });

  test('keeps the STEM buddy out of ordinary classrooms', () => {
    expect(getDefaultAgents().map((agent) => agent.id)).not.toContain('stem-buddy');
    expect(getStemAgents().map((agent) => agent.id)).toEqual(
      expect.arrayContaining(['default-1', 'stem-buddy']),
    );
  });
});
