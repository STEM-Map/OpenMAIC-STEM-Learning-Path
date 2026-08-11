import {
  revisionBriefSchema,
  type ReviewIssue,
  type ReviewResult,
  type RevisionBrief,
} from '../schemas';

const severityRank = { critical: 0, major: 1, minor: 2 } as const;

function fingerprint(issue: ReviewIssue): string {
  return `${issue.stageIds.slice().sort().join(',')}|${issue.recommendation
    .toLowerCase()
    .replace(/\s+/g, '')}`;
}

export function aggregateReviews(reviews: ReviewResult[]): RevisionBrief {
  const groups = new Map<
    string,
    Array<{ issue: ReviewIssue; reviewer: ReviewResult['reviewer'] }>
  >();
  for (const review of reviews) {
    for (const issue of review.issues) {
      const key = fingerprint(issue);
      groups.set(key, [...(groups.get(key) ?? []), { issue, reviewer: review.reviewer }]);
    }
  }

  const aggregated = [...groups.values()]
    .map((items) => {
      const base = [...items].sort(
        (a, b) =>
          severityRank[a.issue.severity] - severityRank[b.issue.severity] ||
          a.issue.issueId.localeCompare(b.issue.issueId),
      )[0];
      const recommendations = new Set(items.map(({ issue }) => issue.recommendation));
      return {
        ...base.issue,
        raisedBy: [...new Set(items.map(({ reviewer }) => reviewer))].sort(),
        conflict: recommendations.size > 1,
      };
    })
    .sort(
      (a, b) =>
        severityRank[a.severity] - severityRank[b.severity] ||
        a.stageIds.join(',').localeCompare(b.stageIds.join(',')) ||
        a.issueId.localeCompare(b.issueId),
    );

  const conflicts = aggregated
    .filter((issue) => issue.conflict)
    .map((issue) => `建议 ${issue.issueId} 存在措辞差异，修订时优先满足共同目标。`);

  return revisionBriefSchema.parse({
    mustFix: aggregated.filter((issue) => issue.severity !== 'minor'),
    optionalImprovements: aggregated.filter((issue) => issue.severity === 'minor'),
    conflicts,
    summary:
      aggregated.length === 0
        ? '三个 Reviewer 未发现需要修改的问题。'
        : `共合并 ${aggregated.length} 个问题，其中 ${aggregated.filter((issue) => issue.severity !== 'minor').length} 个必须修复。`,
  });
}
