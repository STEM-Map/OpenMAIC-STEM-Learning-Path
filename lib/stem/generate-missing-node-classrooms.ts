import { generateClassroom } from '@/lib/server/classroom-generation';
import type { LearningPath, LearningPathNode } from './types';
import { buildClassroomRequirementForMissingNode } from './build-node-requirement';

export interface FillMissingNodesResult {
  pathId: string;
  nodes: LearningPathNode[];
}

export async function generateClassroomsForMissingNodes(
  path: LearningPath,
  options: {
    baseUrl: string;
    enableTTS?: boolean;
    enableImageGeneration?: boolean;
    enableVideoGeneration?: boolean;
  },
): Promise<FillMissingNodesResult> {
  const filledNodes: LearningPathNode[] = [];

  for (const node of path.nodes) {
    if (node.resourceStatus !== 'missing') {
      filledNodes.push(node);
      continue;
    }

    const requirement = buildClassroomRequirementForMissingNode(node, path);

    const classroom = await generateClassroom(
      {
        requirement,
        enableTTS: options.enableTTS ?? true,
        enableImageGeneration: options.enableImageGeneration ?? false,
        enableVideoGeneration: options.enableVideoGeneration ?? false,
        agentMode: 'stem',
      },
      {
        baseUrl: options.baseUrl,
      },
    );

    filledNodes.push({
      ...node,
      generatedClassroomId: classroom.id,
      generatedClassroomUrl: classroom.url,
      generatedResourceType: 'openmaic_classroom',
      resourceStatus: 'generated',
      generatedAt: Date.now(),
    });
  }

  return {
    pathId: path.id,
    nodes: filledNodes,
  };
}
