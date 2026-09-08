import { inferSkillGoalSequence, SKILL_GOALS, skillProgressionRank } from '../skill-goals';
import {
  pathEvaluationSchema,
  type LearnerProfile,
  type LearningPath,
  type PathEvaluation,
} from '../schemas';

const clamp = (value: number) => Math.max(1, Math.min(5, value));

export function evaluatePath(path: LearningPath, profile: LearnerProfile): PathEvaluation {
  const allowedGoals = new Set<string>(SKILL_GOALS);
  const invalidGoals = path.stages.filter((stage) => !allowedGoals.has(stage.skillGoal));
  const expectedGoals = new Set(inferSkillGoalSequence(profile));
  const profileHits = path.stages.filter((stage) => expectedGoals.has(stage.skillGoal)).length;
  const uniqueGoals = new Set(path.stages.map((stage) => stage.skillGoal));
  const correctPredecessors = path.stages
    .slice(1)
    .filter((stage, index) =>
      stage.prerequisiteSkillGoals.includes(path.stages[index].skillGoal),
    ).length;
  const transitionCount = Math.max(1, path.stages.length - 1);
  const chainRatio = correctPredecessors / transitionCount;
  const regressiveTransitions = path.stages
    .slice(1)
    .filter(
      (stage, index) =>
        skillProgressionRank(stage.skillGoal) < skillProgressionRank(path.stages[index].skillGoal),
    ).length;
  const knownEarlierPrerequisites = path.stages.every((stage, index) => {
    const earlier = new Set(path.stages.slice(0, index).map((item) => item.skillGoal));
    return stage.prerequisiteSkillGoals.every((goal) => earlier.has(goal));
  });
  const personalizedReasons = path.stages.filter((stage) =>
    profile.interests.some((interest) => stage.fitReason.includes(interest)),
  ).length;

  const dimensions = {
    profileAlignment: clamp(2 + Math.min(3, profileHits)),
    goalVocabularyCompliance: invalidGoals.length === 0 ? 5 : 1,
    sequenceCoherence: clamp(1 + Math.round(chainRatio * 4)),
    prerequisiteCorrectness: knownEarlierPrerequisites ? clamp(1 + Math.round(chainRatio * 4)) : 1,
    progressionQuality: regressiveTransitions > 0 ? 1 : chainRatio === 1 ? 5 : 2,
    cognitiveLoadAppropriateness: path.stages.length <= 4 ? 5 : 3,
    personalizationQuality: clamp(2 + Math.round((personalizedReasons / path.stages.length) * 3)),
    explanationFaithfulness:
      path.rationale.profileFactors.length > 0 && path.rationale.sequencingReasons.length > 0
        ? 5
        : 2,
    skillCoverage: clamp(2 + uniqueGoals.size),
  };
  const values = Object.values(dimensions);
  const totalScore = Math.round(
    (values.reduce((sum, value) => sum + value, 0) / values.length) * 20,
  );
  const hardFailures: string[] = [];
  if (invalidGoals.length > 0) hardFailures.push('invalid_skill_goal');
  if (!knownEarlierPrerequisites) hardFailures.push('invalid_prerequisite_order');
  if (uniqueGoals.size !== path.stages.length) hardFailures.push('duplicate_skill_goal');

  return pathEvaluationSchema.parse({
    dimensions,
    totalScore,
    invalidSkillGoalRate: path.stages.length === 0 ? 0 : invalidGoals.length / path.stages.length,
    hardFailures,
  });
}
