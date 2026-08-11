import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { workflowArtifactSchema, type WorkflowArtifact } from '../schemas';

export async function saveWorkflowArtifact(
  rawArtifact: WorkflowArtifact,
  rootDirectory = path.join(process.cwd(), 'artifacts', 'stem-path'),
): Promise<string> {
  const artifact = workflowArtifactSchema.parse(rawArtifact);
  const runDirectory = path.join(rootDirectory, artifact.runId);
  await mkdir(runDirectory, { recursive: true });
  const outputPath = path.join(runDirectory, 'run.json');
  await writeFile(outputPath, `${JSON.stringify(artifact, null, 2)}\n`, 'utf8');
  return outputPath;
}
