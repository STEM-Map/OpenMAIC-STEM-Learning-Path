import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { learnerProfileSchema } from '@/lib/stem-path/schemas';

export async function loadFeature1Fixtures(caseId: string) {
  const root = path.join(process.cwd(), 'fixtures', 'stem-path');
  const profileText = await readFile(path.join(root, 'learners', `${caseId}.json`), 'utf8');
  return {
    profile: learnerProfileSchema.parse(JSON.parse(profileText)),
  };
}
