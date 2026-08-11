'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock3,
  Database,
  ExternalLink,
  Loader2,
  RefreshCw,
  Route as RouteIcon,
  Sparkles,
  Target,
  Video,
} from 'lucide-react';
import type { FinalLearningPath, LearnerProfile, PathStage } from '@/lib/learning-path/workflow';
import { useSettingsStore } from '@/lib/store/settings';
import { getCurrentModelConfig } from '@/lib/utils/model-config';
import { LearningCompanion } from '@/components/learning-path/learning-companion';

interface LearningPathRequest {
  requirement: string;
  profile: LearnerProfile;
  mode: 'learning-science' | 'baseline';
}

interface LearningPathMetadata {
  resourceCount: number;
  matchedNodeCount: number;
  generatedNodeCount: number;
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

type VideoState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'error'; message: string };

const LOADING_MESSAGES = [
  '正在分析你的 STEM 学习目标…',
  '正在生成循序渐进的学习节点…',
  '正在用资料库逐一匹配学习资源…',
  '正在为缺少资源的节点补充 AI 学习内容…',
  '正在检查前置关系、练习与学习成果…',
];

function StageCard({
  stage,
  index,
  total,
  videoState,
  onGenerateVideo,
}: {
  stage: PathStage;
  index: number;
  total: number;
  videoState: VideoState;
  onGenerateVideo: (stage: PathStage) => void;
}) {
  const settings = useSettingsStore();
  const videoConfig = settings.videoProvidersConfig?.[settings.videoProviderId];
  const canGenerateVideo = Boolean(
    settings.videoGenerationEnabled && (videoConfig?.apiKey || videoConfig?.isServerConfigured),
  );
  const fromCatalog = stage.resources.length > 0;

  return (
    <article className="relative rounded-3xl border border-white/10 bg-slate-900/75 p-5 shadow-2xl shadow-black/10 backdrop-blur sm:p-7">
      <div className="absolute -left-[3.2rem] top-6 hidden h-10 w-10 items-center justify-center rounded-full border border-violet-400/50 bg-violet-500 text-sm font-bold text-white shadow-lg shadow-violet-500/30 sm:flex">
        {index + 1}
      </div>

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="mb-2 text-xs font-medium uppercase tracking-[0.2em] text-violet-300">
            学习节点 {index + 1} / {total}
          </p>
          <h2 className="text-xl font-semibold text-white sm:text-2xl">{stage.title}</h2>
          <p className="mt-3 leading-7 text-slate-300">{stage.objective}</p>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-white/5 px-3 py-2 text-sm text-slate-300">
          <Clock3 className="h-4 w-4" />
          {stage.estimatedHours} 小时
        </div>
      </div>

      {stage.prerequisites.length > 0 && (
        <p className="mt-4 text-sm text-slate-400">前置节点：{stage.prerequisites.join('、')}</p>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="rounded-2xl bg-white/[0.04] p-4">
          <h3 className="flex items-center gap-2 font-medium text-slate-100">
            <BookOpen className="h-4 w-4 text-cyan-300" /> 学习活动
          </h3>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
            {stage.activities.map((activity) => (
              <li key={activity} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-300" />
                {activity}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl bg-white/[0.04] p-4">
          <h3 className="flex items-center gap-2 font-medium text-slate-100">
            <CheckCircle2 className="h-4 w-4 text-emerald-300" /> 完成标志
          </h3>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
            {stage.evidence.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-300" />
                {item}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-white/10 bg-slate-950/55 p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-2 font-semibold text-white">
            {fromCatalog ? (
              <Database className="h-5 w-5 text-emerald-300" />
            ) : (
              <Sparkles className="h-5 w-5 text-violet-300" />
            )}
            {fromCatalog ? '资料库匹配资源' : 'AI 补充学习内容'}
          </h3>
          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              fromCatalog
                ? 'bg-emerald-400/10 text-emerald-200'
                : 'bg-violet-400/10 text-violet-200'
            }`}
          >
            {fromCatalog ? `已匹配 ${stage.resources.length} 项` : '资料库暂无匹配'}
          </span>
        </div>

        {fromCatalog ? (
          <div className="mt-4 space-y-3">
            {stage.resources.map((resource) => {
              const sourceUrls = [
                ...(resource.sourceUrls ?? []),
                ...(resource.sourceUrl ? [resource.sourceUrl] : []),
              ].filter((url, index, values) => values.indexOf(url) === index);
              const requiresConfirmation =
                resource.availabilityStatus === 'requires-confirmation' ||
                resource.verificationStatus === 'historical-unverified';
              return (
                <div
                  key={resource.id}
                  className="rounded-xl border border-emerald-300/10 bg-emerald-300/[0.04] p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="font-medium text-emerald-100">{resource.title}</h4>
                      <p className="mt-1 text-sm leading-6 text-slate-300">
                        {resource.description}
                      </p>
                    </div>
                    {sourceUrls[0] && (
                      <a
                        href={sourceUrls[0]}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-sm text-cyan-300 hover:text-cyan-200"
                      >
                        打开资源 <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                  {(resource.organizer || resource.schedule || resource.location) && (
                    <dl className="mt-3 grid gap-2 rounded-lg bg-black/10 p-3 text-xs text-slate-300 sm:grid-cols-2">
                      {resource.organizer && (
                        <div>
                          <dt className="text-slate-500">学院/机构</dt>
                          <dd className="mt-0.5">{resource.organizer}</dd>
                        </div>
                      )}
                      {resource.schedule && (
                        <div>
                          <dt className="text-slate-500">时间</dt>
                          <dd className="mt-0.5">{resource.schedule}</dd>
                        </div>
                      )}
                      {resource.location && (
                        <div className="sm:col-span-2">
                          <dt className="text-slate-500">地点/平台</dt>
                          <dd className="mt-0.5">{resource.location}</dd>
                        </div>
                      )}
                    </dl>
                  )}
                  <p className="mt-3 text-xs leading-5 text-slate-400">
                    匹配依据：{resource.matchReasons.join('；')}
                  </p>
                  {sourceUrls.length > 1 && (
                    <div className="mt-2 flex flex-wrap gap-3 text-xs">
                      {sourceUrls.map((url, index) => (
                        <a
                          key={url}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-cyan-300 hover:text-cyan-200"
                        >
                          资源链接 {index + 1}
                        </a>
                      ))}
                    </div>
                  )}
                  {sourceUrls.length === 0 && (
                    <p className="mt-2 text-xs text-slate-500">原始资料未提供直达网址。</p>
                  )}
                  <p
                    className={`mt-2 text-xs ${requiresConfirmation ? 'text-amber-300/90' : 'text-emerald-300/80'}`}
                  >
                    {requiresConfirmation ? '使用前需确认当前开放状态' : '信息来自原始资料'}
                    {resource.sourceNote ? `；${resource.sourceNote}` : ''}
                  </p>
                </div>
              );
            })}
          </div>
        ) : stage.generatedContent ? (
          <div className="mt-4 space-y-5">
            <div>
              <p className="leading-7 text-slate-200">{stage.generatedContent.summary}</p>
              <p className="mt-3 rounded-xl bg-violet-400/[0.06] p-3 text-sm leading-6 text-violet-100">
                学习建议：{stage.generatedContent.learningGuidance}
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h4 className="text-sm font-medium text-slate-100">关键知识点</h4>
                <ul className="mt-2 space-y-2 text-sm leading-6 text-slate-300">
                  {stage.generatedContent.keyPoints.map((point) => (
                    <li key={point} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-300" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-xl bg-white/[0.04] p-4">
                <h4 className="text-sm font-medium text-slate-100">实践任务</h4>
                <p className="mt-2 text-sm leading-6 text-slate-300">
                  {stage.generatedContent.practiceTask}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-fuchsia-300/10 bg-fuchsia-300/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h4 className="flex items-center gap-2 font-medium text-fuchsia-100">
                    <Video className="h-4 w-4" /> {stage.generatedContent.videoTitle}
                  </h4>
                  <p className="mt-1 text-xs text-slate-400">AI 已准备好短视频脚本与画面提示词</p>
                </div>
                <button
                  type="button"
                  disabled={!canGenerateVideo || videoState.status === 'loading'}
                  onClick={() => onGenerateVideo(stage)}
                  className="inline-flex items-center gap-2 rounded-full bg-fuchsia-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-fuchsia-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                >
                  {videoState.status === 'loading' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Video className="h-4 w-4" />
                  )}
                  生成节点视频
                </button>
              </div>
              {!canGenerateVideo && (
                <p className="mt-3 text-xs leading-5 text-amber-300/90">
                  尚未启用并配置视频生成服务；当前先提供可直接使用的视频脚本。
                </p>
              )}
              {videoState.status === 'error' && (
                <p className="mt-3 text-xs text-rose-300">{videoState.message}</p>
              )}
              {videoState.status === 'ready' && (
                <video
                  controls
                  preload="metadata"
                  src={videoState.url}
                  className="mt-4 aspect-video w-full rounded-xl bg-black"
                />
              )}
              <details className="mt-4 text-sm text-slate-300">
                <summary className="cursor-pointer text-fuchsia-200">查看 60–90 秒视频脚本</summary>
                <p className="mt-3 whitespace-pre-wrap leading-6">
                  {stage.generatedContent.videoScript}
                </p>
              </details>
            </div>
          </div>
        ) : (
          <p className="mt-4 text-sm text-amber-300">
            该节点暂未获得资料库资源或 AI 补充内容，请重试生成。
          </p>
        )}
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
  const [videos, setVideos] = useState<Record<string, VideoState>>({});
  const hasStartedRef = useRef(false);

  const totalHours = useMemo(
    () => path?.stages.reduce((sum, stage) => sum + stage.estimatedHours, 0) ?? 0,
    [path],
  );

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
          reviewMode: 'fast',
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
        if (cached.requirement === parsed.requirement && cached.finalPath?.stages?.length) {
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

  const generateVideo = async (stage: PathStage) => {
    if (!stage.generatedContent) return;
    const settings = useSettingsStore.getState();
    const config = settings.videoProvidersConfig?.[settings.videoProviderId];
    setVideos((current) => ({ ...current, [stage.id]: { status: 'loading' } }));
    try {
      const response = await fetch('/api/generate/video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-video-provider': settings.videoProviderId,
          'x-video-model': settings.videoModelId,
          'x-api-key': config?.apiKey || '',
          'x-base-url': config?.baseUrl || '',
        },
        body: JSON.stringify({
          prompt: stage.generatedContent.videoPrompt,
          duration: 5,
          aspectRatio: '16:9',
          resolution: '720p',
        }),
      });
      const data = (await response.json()) as {
        success?: boolean;
        result?: { url?: string };
        error?: string;
      };
      if (!response.ok || !data.success || !data.result?.url) {
        throw new Error(data.error || '视频生成失败');
      }
      setVideos((current) => ({
        ...current,
        [stage.id]: { status: 'ready', url: data.result!.url! },
      }));
    } catch (cause) {
      setVideos((current) => ({
        ...current,
        [stage.id]: {
          status: 'error',
          message: cause instanceof Error ? cause.message : '视频生成失败',
        },
      }));
    }
  };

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
              系统会生成多个有前置关系的学习节点，并逐项核对资料库；这个过程可能需要几分钟。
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
                <RouteIcon className="h-4 w-4" /> 你的完整 STEM 学习路径
              </p>
              <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">{path.title}</h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-slate-300 sm:text-lg">
                {path.summary}
              </p>
              <div className="mt-7 grid gap-3 sm:grid-cols-4">
                <div className="rounded-2xl bg-white/[0.05] p-4">
                  <p className="text-2xl font-semibold">{path.stages.length}</p>
                  <p className="mt-1 text-xs text-slate-400">学习节点</p>
                </div>
                <div className="rounded-2xl bg-white/[0.05] p-4">
                  <p className="text-2xl font-semibold">{totalHours}</p>
                  <p className="mt-1 text-xs text-slate-400">预计总小时</p>
                </div>
                <div className="rounded-2xl bg-emerald-400/[0.07] p-4">
                  <p className="text-2xl font-semibold text-emerald-200">
                    {metadata?.matchedNodeCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">资料库匹配节点</p>
                </div>
                <div className="rounded-2xl bg-violet-400/[0.07] p-4">
                  <p className="text-2xl font-semibold text-violet-200">
                    {metadata?.generatedNodeCount ?? 0}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">AI 补充节点</p>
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
                  key={stage.id}
                  stage={stage}
                  index={index}
                  total={path.stages.length}
                  videoState={videos[stage.id] ?? { status: 'idle' }}
                  onGenerateVideo={(item) => void generateVideo(item)}
                />
              ))}
            </div>

            <footer className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.04] p-5">
              <p className="flex items-center gap-2 text-sm text-slate-300">
                <Target className="h-4 w-4 text-cyan-300" />
                路径已按前置关系排序；建议完成每个节点的“完成标志”后再进入下一节点。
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
