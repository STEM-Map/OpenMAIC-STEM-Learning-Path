import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { learnerProfileSchema, stemResourceSchema } from '@/lib/stem-path/schemas';

export async function loadFeature1Fixtures(caseId: string) {
  const root = path.join(process.cwd(), 'fixtures', 'stem-path');
  const [profileText, resourcesText] = await Promise.all([
    readFile(path.join(root, 'learners', `${caseId}.json`), 'utf8'),
    readFile(path.join(root, 'resources.json'), 'utf8'),
  ]);
  return {
    profile: learnerProfileSchema.parse(JSON.parse(profileText)),
    resources: stemResourceSchema.array().parse(JSON.parse(resourcesText)),
  };
}
