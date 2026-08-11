import { NextRequest, NextResponse } from 'next/server';
import { generateClassroomsForMissingNodes } from '@/lib/stem/generate-missing-node-classrooms';
import type { LearningPath } from '@/lib/stem/types';
import { buildRequestOrigin } from '@/lib/server/classroom-storage';

export const maxDuration = 300;

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      path: LearningPath;
      enableTTS?: boolean;
      enableImageGeneration?: boolean;
      enableVideoGeneration?: boolean;
    };

    if (!body.path || !Array.isArray(body.path.nodes)) {
      return NextResponse.json(
        { success: false, error: 'Missing required field: path.nodes' },
        { status: 400 },
      );
    }

    const origin = buildRequestOrigin(req);

    const result = await generateClassroomsForMissingNodes(body.path, {
      baseUrl: origin,
      enableTTS: body.enableTTS ?? false,
      enableImageGeneration: body.enableImageGeneration ?? false,
      enableVideoGeneration: body.enableVideoGeneration ?? false,
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error('[stem/fill-missing-nodes] error:', error);

    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      },
      { status: 500 },
    );
  }
}
