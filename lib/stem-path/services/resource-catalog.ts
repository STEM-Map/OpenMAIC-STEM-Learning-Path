import {
  learnerProfileSchema,
  stemResourceSchema,
  type LearnerProfile,
  type StemResource,
} from '../schemas';

function textMatch(resource: StemResource, profile: LearnerProfile): number {
  const haystack = [
    resource.title,
    resource.description,
    ...resource.subjects,
    ...(resource.tags ?? []),
  ]
    .join(' ')
    .toLowerCase();
  const needles = [...profile.interests, ...profile.learningGoals]
    .flatMap((value) => value.toLowerCase().split(/[\s、，/]+/))
    .filter((value) => value.length >= 2);
  return needles.reduce((score, needle) => score + (haystack.includes(needle) ? 3 : 0), 0);
}

function modeMatch(resource: StemResource, profile: LearnerProfile): number {
  const modes = new Set(profile.preferredLearningModes);
  let score = 0;
  if (resource.deliveryMode !== 'online' && (modes.has('hands-on') || modes.has('field-visit'))) {
    score += 2;
  }
  if (resource.deliveryMode !== 'offline' && (modes.has('video') || modes.has('reading')))
    score += 2;
  if (resource.tags?.some((tag) => modes.has(tag as never))) score += 2;
  return score;
}

function domainMatch(resource: StemResource, profile: LearnerProfile): boolean {
  const profileText = [...profile.interests, ...profile.learningGoals].join(' ');
  const resourceText = resource.subjects.join(' ');
  if (/机器人|机械|传感器/.test(profileText)) {
    return /机器人|工程|编程/.test(resourceText);
  }
  if (/环境|生态|水质/.test(profileText)) {
    return /环境|生态|数据素养/.test(resourceText);
  }
  if (/人工智能|数据科学|Python|机器学习/.test(profileText)) {
    return /人工智能|数据科学|Python/.test(resourceText);
  }
  return true;
}

export function selectCandidateResources(
  rawProfile: LearnerProfile,
  rawResources: StemResource[],
  limit = 4,
): StemResource[] {
  const profile = learnerProfileSchema.parse(rawProfile);
  const resources = stemResourceSchema.array().parse(rawResources);
  const district = profile.location?.district;

  return resources
    .filter(
      (resource) =>
        domainMatch(resource, profile) &&
        (!resource.ageRange ||
          (profile.age >= resource.ageRange.min && profile.age <= resource.ageRange.max)),
    )
    .map((resource) => {
      let score = textMatch(resource, profile) + modeMatch(resource, profile);
      if (district && resource.location?.district === district) score += 4;
      if (
        district &&
        resource.deliveryMode === 'offline' &&
        resource.location?.district &&
        resource.location.district !== district
      ) {
        score -= 8;
      }
      return { resource, score };
    })
    .filter(({ score }) => score > 0)
    .sort(
      (a, b) =>
        b.score - a.score || a.resource.resourceId.localeCompare(b.resource.resourceId, 'zh-CN'),
    )
    .slice(0, limit)
    .map(({ resource }) => resource);
}

export function assertCatalogGrounding(pathResourceIds: string[], catalog: StemResource[]): void {
  const legalIds = new Set(catalog.map((resource) => resource.resourceId));
  const illegal = [...new Set(pathResourceIds.filter((id) => !legalIds.has(id)))];
  if (illegal.length > 0) {
    throw new Error(`Path contains resources outside the candidate catalog: ${illegal.join(', ')}`);
  }
}
