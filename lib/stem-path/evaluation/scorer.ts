import {
  pathEvaluationSchema,
  type LearnerProfile,
  type LearningPath,
  type PathEvaluation,
  type StemResource,
} from '../schemas';

const clamp = (value: number) => Math.max(1, Math.min(5, value));

export function evaluatePath(
  path: LearningPath,
  profile: LearnerProfile,
  catalog: StemResource[],
): PathEvaluation {
  const legalIds = new Set(catalog.map((resource) => resource.resourceId));
  const referencedIds = path.stages.flatMap((stage) => stage.resourceIds);
  const illegalIds = [...new Set(referencedIds.filter((id) => !legalIds.has(id)))];
  const allText = [
    path.learnerSummary,
    path.pathGoal,
    ...path.stages.flatMap((stage) => [
      stage.objective,
      ...stage.activities,
      ...stage.completionEvidence,
    ]),
  ].join(' ');
  const budget = profile.weeklyTimeBudgetHours * path.estimatedDurationWeeks;
  const planned = path.stages.reduce((sum, stage) => sum + stage.estimatedTimeHours, 0);
  const correctPrerequisites = path.stages
    .slice(1)
    .filter((stage, index) => stage.prerequisites.includes(path.stages[index].stageId)).length;
  const feedbackStages = path.stages.filter((stage) =>
    [...stage.activities, ...stage.completionEvidence].some((item) =>
      /反馈|修正|改进|对照/.test(item),
    ),
  ).length;
  const reflectiveStages = path.stages.filter((stage) =>
    [...stage.activities, ...stage.completionEvidence].some((item) =>
      /反思|迁移|新情境|局限|证据/.test(item),
    ),
  ).length;
  const activeResources = catalog.filter(
    (resource) =>
      referencedIds.includes(resource.resourceId) &&
      resource.tags?.some((tag) => ['hands-on', 'project-based', 'field-visit'].includes(tag)),
  ).length;
  const districtConflict = catalog.some(
    (resource) =>
      referencedIds.includes(resource.resourceId) &&
      resource.deliveryMode === 'offline' &&
      profile.location?.district &&
      resource.location?.district &&
      resource.location.district !== profile.location.district,
  );
  const profileHits = profile.interests.filter((interest) => allText.includes(interest)).length;
  const goalHits = profile.learningGoals.filter((goal) => path.pathGoal.includes(goal)).length;
  const resourceTypes = new Set(
    catalog
      .filter((resource) => referencedIds.includes(resource.resourceId))
      .map((resource) => resource.resourceType),
  ).size;

  const dimensions = {
    profileAlignment: clamp(3 + Math.min(2, profileHits)),
    goalAlignment: clamp(3 + Math.min(2, goalHits)),
    resourceRelevance: illegalIds.length === 0 ? 5 : 1,
    sequenceCoherence: clamp(2 + correctPrerequisites),
    prerequisiteCorrectness: clamp(2 + correctPrerequisites),
    feasibility: planned <= budget && !districtConflict ? 5 : planned <= budget * 1.1 ? 3 : 1,
    cognitiveLoadAppropriateness:
      path.stages.every((stage) => stage.activities.length <= 5) && profile.age >= 13
        ? 5
        : path.stages.every((stage) => stage.activities.length <= 5)
          ? 4
          : 2,
    scaffoldingQuality: clamp(
      1 +
        correctPrerequisites +
        (allText.includes('检查表') ? 1 : 0) +
        (allText.includes('示例') || allText.includes('回顾') ? 1 : 0),
    ),
    activeLearningQuality: clamp(
      2 + Math.min(2, activeResources) + (/预测|实验|制作|观察|分析/.test(allText) ? 1 : 0),
    ),
    feedbackAndReflection: clamp(
      1 +
        Math.round((feedbackStages / path.stages.length) * 2) +
        Math.round((reflectiveStages / path.stages.length) * 2),
    ),
    motivationSupport: clamp(3 + Math.min(2, profileHits)),
    explanationFaithfulness:
      path.rationale.resourceSelectionReasons.length > 0 && path.rationale.profileFactors.length > 0
        ? 5
        : 2,
    diversityOfResources: clamp(2 + resourceTypes),
  };
  const values = Object.values(dimensions);
  const totalScore = Math.round(
    (values.reduce((sum, value) => sum + value, 0) / values.length) * 20,
  );
  const hardFailures: string[] = [];
  if (illegalIds.length > 0) hardFailures.push(`illegal_resource_ids:${illegalIds.join(',')}`);
  if (planned > budget + 0.01) hardFailures.push(`time_budget:${planned}>${budget}`);

  return pathEvaluationSchema.parse({
    dimensions,
    totalScore,
    hallucinationRate: referencedIds.length === 0 ? 0 : illegalIds.length / referencedIds.length,
    hardFailures,
  });
}
