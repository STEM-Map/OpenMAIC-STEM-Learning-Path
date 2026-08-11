import { pathDiffSchema, type LearningPath, type PathDiff } from '../schemas';

export function diffPaths(from: LearningPath, to: LearningPath): PathDiff {
  const changedStages = to.stages
    .map((stage) => {
      const previous = from.stages.find((candidate) => candidate.stageId === stage.stageId);
      if (!previous) {
        return {
          stageId: stage.stageId,
          changedFields: ['added'],
          summary: `新增阶段“${stage.title}”`,
        };
      }
      const fields = [
        'title',
        'objective',
        'resourceIds',
        'activities',
        'expectedLearningOutcomes',
        'estimatedTimeHours',
        'prerequisites',
        'completionEvidence',
      ].filter(
        (field) =>
          JSON.stringify(previous[field as keyof typeof previous]) !==
          JSON.stringify(stage[field as keyof typeof stage]),
      );
      return fields.length
        ? {
            stageId: stage.stageId,
            changedFields: fields,
            summary: `修改 ${fields.join('、')}`,
          }
        : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  return pathDiffSchema.parse({
    fromVersion: from.version,
    toVersion: to.version,
    changedStages,
    appliedIssueIds: to.appliedIssueIds ?? [],
  });
}
