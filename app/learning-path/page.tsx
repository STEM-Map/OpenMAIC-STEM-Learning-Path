'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Loader2, RefreshCw, Route as RouteIcon, Target } from 'lucide-react';
import type { FinalLearningPath, LearnerProfile, PathStage } from '@/lib/learning-path/workflow';
import { getCurrentModelConfig } from '@/lib/utils/model-config';
import { LearningCompanion } from '@/components/learning-path/learning-companion';

interface LearningPathRequest {
  requirement: string;
  profile: LearnerProfile;
  mode: 'learning-science' | 'baseline';
}

interface LearningPathMetadata {
  skillGoalCount: number;
  hiddenReviewCount: number;
  resourceAttachment: 'deferred-to-feature2';
}

interface LearningPathResponse {
  success: boolean;
  finalPath?: FinalLearningPath;
  metadata?: LearningPathMetadata;
  error?: string;
  details?: string;
}

interface CachedLearningPath {
  requirement: string;
  finalPath: FinalLearningPath;
  metadata: LearningPathMetadata | null;
}

const LOADING_MESSAGES = [
  '正在分析你的 STEM 学习目标…',
  '正在从九类固定能力中选择技能目标…',
  '正在安排技能目标的先后顺序…',
  '正在检查技能前置关系与能力跨度…',
];

function StageCard({ stage, index, total }: { stage: PathStage; index: number; total: number }) {
  return (
    <article className="relative rounded-3xl border border-white/10 bg-slate-900/75 p-5 shadow-2xl shadow-black/10 backdrop-blur sm:p-7">
      <div className="absolute -left-[3.2rem] top-6 hidden h-10 w-10 items-center justify-center rounded-full border border-violet-400/50 bg-violet-500 text-sm font-bold text-white shadow-lg shadow-violet-500/30 sm:flex">
        {index + 1}
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
            技能目标 {index + 1} / {total}
          </p>
          <h2 className="text-xl font-semibold text-white sm:text-2xl">{stage.skillGoal}</h2>
          <p className="mt-3 leading-7 text-slate-300">{stage.fitReason}</p>
        </div>
      </div>

      <section className="mt-6 rounded-2xl border border-white/10 bg-slate-950/55 p-4 sm:p-5">
        <h3 className="font-semibold text-white">前置技能目标</h3>
        <p className="mt-3 text-sm leading-6 text-slate-300">
          {stage.prerequisiteSkillGoals.length > 0
            ? stage.prerequisiteSkillGoals.join('、')
            : '无，作为本路径的起点'}
        </p>
      </section>
    </article>
  );
}

export default function LearningPathPage() {
  const [request, setRequest] = useState<LearningPathRequest | null>(null);
  const [path, setPath] = useState<FinalLearningPath | null>(null);
  const [metadata, setMetadata] = useState<LearningPathMetadata | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [loadingIndex, setLoadingIndex] = useState(0);
  const hasStartedRef = useRef(false);

  const generatePath = useCallback(async (input: LearningPathRequest) => {
    setIsLoading(true);
    setError('');
    setPath(null);
    const model = getCurrentModelConfig();
    try {
      const response = await fetch('/api/learning-path', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-model': model.modelString,
          'x-api-key': model.apiKey,
          'x-base-url': model.baseUrl,
          'x-provider-type': model.providerType || '',
        },
        body: JSON.stringify({
          profile: input.profile,
          mode: input.mode,
          reviewMode: 'deep',
          ...(model.thinkingConfig ? { thinkingConfig: model.thinkingConfig } : {}),
        }),
      });
      const data = (await response.json()) as LearningPathResponse;
      if (!response.ok || !data.success || !data.finalPath) {
        throw new Error(data.details || data.error || '学习路径生成失败');
      }
      setPath(data.finalPath);
      setMetadata(data.metadata ?? null);
      sessionStorage.setItem(
        'stemLearningPathResult',
        JSON.stringify({
          requirement: input.requirement,
          finalPath: data.finalPath,
          metadata: data.metadata ?? null,
        } satisfies CachedLearningPath),
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '学习路径生成失败');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;
    try {
      const raw = sessionStorage.getItem('stemLearningPathRequest');
      if (!raw) {
        setError('没有找到学习目标，请返回首页输入你想学习的 STEM 主题。');
        setIsLoading(false);
        return;
      }
      const parsed = JSON.parse(raw) as LearningPathRequest;
      setRequest(parsed);
      const cachedRaw = sessionStorage.getItem('stemLearningPathResult');
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as CachedLearningPath;
        const usesSkillGoalContract = cached.finalPath?.stages?.every(
          (stage) =>
            stage.stageId && stage.skillGoal && Array.isArray(stage.prerequisiteSkillGoals),
        );
        if (
          cached.requirement === parsed.requirement &&
          cached.finalPath?.stages?.length &&
          usesSkillGoalContract
        ) {
          setPath(cached.finalPath);
          setMetadata(cached.metadata);
          setIsLoading(false);
          return;
        }
      }
      void generatePath(parsed);
    } catch {
      setError('学习目标读取失败，请返回首页重新输入。');
      setIsLoading(false);
    }
  }, [generatePath]);

  useEffect(() => {
    if (!isLoading) return;
    const timer = window.setInterval(
      () => setLoadingIndex((current) => (current + 1) % LOADING_MESSAGES.length),
      3200,
    );
    return () => window.clearInterval(timer);
  }, [isLoading]);

  return (
    <main className="min-h-screen bg-[#050b1d] text-white">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_top,_rgba(99,102,241,0.18),_transparent_38%),radial-gradient(circle_at_80%_60%,_rgba(168,85,247,0.12),_transparent_35%)]" />
      <div className="relative mx-auto max-w-5xl px-5 py-8 sm:px-8 sm:py-12">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm text-slate-300 hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> 返回首页
        </Link>

        {isLoading && (
          <section className="flex min-h-[70vh] flex-col items-center justify-center text-center">
            <div className="relative flex h-24 w-24 items-center justify-center rounded-3xl border border-violet-300/20 bg-violet-400/10">
              <RouteIcon className="h-11 w-11 text-violet-300" />
              <Loader2 className="absolute -right-2 -top-2 h-7 w-7 animate-spin text-cyan-300" />
            </div>
            <h1 className="mt-8 text-2xl font-semibold sm:text-3xl">正在构建完整 STEM 学习路径</h1>
            <p className="mt-4 text-slate-300">{LOADING_MESSAGES[loadingIndex]}</p>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-500">
              系统只规划技能目标及其前置关系，不会生成具体课程、活动或学习内容。
            </p>
          </section>
        )}

        {!isLoading && error && (
          <section className="mx-auto mt-20 max-w-xl rounded-3xl border border-rose-300/15 bg-slate-900/80 p-8 text-center">
            <h1 className="text-2xl font-semibold">学习路径暂时没有生成成功</h1>
            <p className="mt-4 break-words text-sm leading-6 text-rose-200">{error}</p>
            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {request && (
                <button
                  type="button"
                  onClick={() => void generatePath(request)}
                  className="inline-flex items-center gap-2 rounded-full bg-violet-500 px-5 py-2.5 font-medium hover:bg-violet-400"
                >
                  <RefreshCw className="h-4 w-4" /> 重新生成
                </button>
              )}
              <Link
                href="/"
                className="rounded-full border border-white/15 px-5 py-2.5 text-slate-200 hover:bg-white/10"
              >
                修改学习目标
              </Link>
            </div>
          </section>
        )}

        {!isLoading && path && (
          <>
            <header className="mt-10 rounded-[2rem] border border-violet-300/15 bg-gradient-to-br from-violet-500/15 to-cyan-400/5 p-6 sm:p-9">
              <p className="flex items-center gap-2 text-sm font-medium text-violet-200">
                <RouteIcon className="h-4 w-4" /> 你的 STEM 技能目标路径
              </p>
              <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">{path.title}</h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-slate-300 sm:text-lg">
                {path.summary}
              </p>
              <div className="mt-7 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-white/[0.05] p-4">
                  <p className="text-2xl font-semibold">{path.stages.length}</p>
                  <p className="mt-1 text-xs text-slate-400">技能目标</p>
                </div>
                <div className="rounded-2xl bg-white/[0.05] p-4">
                  <p className="text-2xl font-semibold">9</p>
                  <p className="mt-1 text-xs text-slate-400">固定技能词表</p>
                </div>
                <div className="rounded-2xl bg-violet-400/[0.07] p-4">
                  <p className="text-2xl font-semibold text-violet-200">
                    {metadata?.hiddenReviewCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">内部评审次数</p>
                </div>
              </div>
              <div className="mt-6 flex flex-wrap gap-2">
                {path.designPrinciples.map((principle) => (
                  <span
                    key={principle}
                    className="rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-slate-300"
                  >
                    {principle}
                  </span>
                ))}
              </div>
            </header>

            <div className="relative mt-10 space-y-6 sm:ml-12">
              <div className="absolute bottom-8 -left-8 top-8 hidden w-px bg-gradient-to-b from-violet-400 via-cyan-300/50 to-transparent sm:block" />
              {path.stages.map((stage, index) => (
                <StageCard
                  key={stage.stageId}
                  stage={stage}
                  index={index}
                  total={path.stages.length}
                />
              ))}
            </div>

            <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <p className="flex items-center gap-2 text-sm text-slate-300">
                <Target className="h-4 w-4 text-cyan-300" />
                路径只定义技能目标和顺序；具体教学内容与资源由后续模块处理。
              </p>
              {request && (
                <button
                  type="button"
                  onClick={() => void generatePath(request)}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 text-sm hover:bg-white/10"
                >
                  <RefreshCw className="h-4 w-4" /> 重新规划
                </button>
              )}
            </footer>
            <LearningCompanion path={path} />
          </>
        )}
      </div>
    </main>
  );
}
