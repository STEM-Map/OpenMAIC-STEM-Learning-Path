import path from 'node:path';
import { saveWorkflowArtifact } from '@/lib/stem-path/services/artifact-store';
import { runStemPathWorkflow } from '@/lib/stem-path/workflow/run-workflow';
import { loadFeature1Fixtures } from './feature1-fixtures';

async function main(): Promise<void> {
  const caseArg = process.argv.find((arg) => arg.startsWith('--case='))?.split('=')[1];
  const caseIds = caseArg ? [caseArg] : ['case-a', 'case-b', 'case-c'];
  const outputRoot =
    process.argv.find((arg) => arg.startsWith('--out='))?.slice('--out='.length) ??
    path.join(process.cwd(), 'artifacts', 'stem-path-feature1');

  for (const caseId of caseIds) {
    const fixtures = await loadFeature1Fixtures(caseId);
    const artifact = await runStemPathWorkflow({
      caseId,
      profile: fixtures.profile,
      resourceCatalog: fixtures.resources,
      principles: [],
      condition: 'baseline',
      theoryContext: {
        status: 'none',
        formalExperiment: false,
        sourceFiles: [],
      },
      seed: 42,
      runId: `${caseId}-feature1-demo`,
    });
    const outputPath = await saveWorkflowArtifact(artifact, outputRoot);
    console.log(
      `${caseId}: V1=${artifact.evaluations[0].totalScore}, final=${artifact.evaluations.at(-1)!.totalScore}, revisions=${artifact.revisionCount}`,
    );
    console.log(outputPath);
  }
}

void main();
