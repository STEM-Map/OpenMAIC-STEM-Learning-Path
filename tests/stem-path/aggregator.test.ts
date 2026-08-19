import { describe, expect, it } from 'vitest';
import { reviewResultSchema } from '@/lib/stem-path/schemas';
import { aggregateReviews } from '@/lib/stem-path/workflow/aggregate-reviews';

describe('deterministic review aggregator', () => {
  it('deduplicates identical actionable recommendations and preserves reviewers', () => {
    const issue = {
      issueId: 'feedback-a',
      severity: 'major' as const,
      stageIds: ['stage-1'],
      description: '缺少反馈。',
      evidence: '没有反馈活动。',
      recommendation: '加入一次反馈和修正。',
    };
    const reviews = [
      reviewResultSchema.parse({
        reviewer: 'general',
        overallScore: 70,
        dimensionScores: { quality: 70 },
        strengths: [],
        issues: [issue],
        mustFix: ['feedback-a'],
        optionalImprovements: [],
      }),
      reviewResultSchema.parse({
        reviewer: 'learning-scientist',
        overallScore: 60,
        dimensionScores: { feedback: 60 },
        strengths: [],
        issues: [{ ...issue, issueId: 'feedback-b' }],
        mustFix: ['feedback-b'],
        optionalImprovements: [],
      }),
    ];
    const brief = aggregateReviews(reviews);
    expect(brief.mustFix).toHaveLength(1);
    expect(brief.mustFix[0].raisedBy).toEqual(['general', 'learning-scientist']);
  });
});
