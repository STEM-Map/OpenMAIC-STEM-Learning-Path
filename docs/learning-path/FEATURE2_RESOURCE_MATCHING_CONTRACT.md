# Feature 2 resource-matching contract

## Ownership boundary

The learning-path planner produces and validates the Feature 1 skill-only path.
Each stage contains exactly `stageId`, `skillGoal`, `prerequisiteSkillGoals`, and
`fitReason`. Feature 2 must not add resource or teaching-content fields to this
object.

Feature 2 produces a separate `stageAttachments` collection keyed by `stageId`.
The API may compose the two collections into a user-interface view model, while
also returning the original `skillPath` unchanged.

## Matching rule

`resource.supportedLearningGoals.includes(stage.skillGoal)` is the eligibility
gate. A resource that fails this gate cannot be attached to the stage.

For eligible resources, ordering may use:

- learner interests, current knowledge, and goals against subjects, major topics,
  and knowledge points;
- preferred delivery and activity modes;
- difficulty and age fit;
- availability and source-link status.

These secondary signals may reorder eligible resources but must never make an
ineligible resource appear.

## Missing-resource fallback

AI-generated learning material is created only after the Feature 1 path has passed
schema validation and resource matching has completed. It is stored in the
attachment for a stage with no matched resources. It must not be written into the
original Feature 1 path or represented as an SJTU resource.

## Source-status rule

The nine-field retagging data and the previous catalog's availability evidence are
both retained. `requires-confirmation` is not upgraded to `source-provided` merely
because a resource received new educational tags. The importer preserves known
status values and marks uncertain historical descriptions for confirmation.
