'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  BookOpen,
  CheckCircle2,
  Clock3,
  Cpu,
  Database,
  ExternalLink,
  FlaskConical,
  Loader2,
  MapPin,
  RefreshCw,
  Rocket,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  Target,
} from 'lucide-react';
import type { FinalLearningPath, LearnerProfile, PathStage } from '@/lib/learning-path/workflow';
import { getCurrentModelConfig } from '@/lib/utils/model-config';
import { LearningCompanion } from '@/components/learning-path/learning-companion';
import { VideoPack } from '@/components/learning-path/video-pack';
import styles from './learning-path.module.css';

interface LearningPathSelections {
  age?: string;
  subject?: string;
  goal?: string;
  style?: string;
}

interface LearningPathRequest {
  requirement: string;
  selections?: LearningPathSelections;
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

const LOADING_MESSAGES = [
  '正在分析你的年龄、学科与学习目标…',
  '正在铺设循序渐进的学习路线…',
  '正在从上海交通大学资源目录中寻找合适内容…',
  '正在为每一站准备活动与完成标准…',
  '正在进行最后的安全与可行性检查…',
];

const stageIcons = [Atom, Cpu, FlaskConical, Rocket];

function StageCard({ stage, index }: { stage: PathStage; index: number }) {
  const MarkerIcon = stageIcons[index % stageIcons.length];
  const fromCatalog = stage.resources.length > 0;
  const stageText = [stage.title, stage.objective, ...stage.activities].join(' ');
  const stageNeedsSafety = /化学|实验室|实验|试剂|反应/.test(stageText);

  return (
    <li id={`stage-${stage.id}`} className={styles.stage} data-tone={index % 4}>
      <div className={styles.routeMarker} aria-hidden="true">
        <span>{index + 1}</span>
        <MarkerIcon />
      </div>

      <article className={styles.stageCard}>
        <header className={styles.stageHeader}>
          <div>
            <p>
              第 {index + 1} 站 ·{' '}
              {index === 0
                ? '热身出发'
                : index === 1
                  ? '发现规律'
                  : index === 2
                    ? '动手挑战'
                    : '作品冲刺'}
            </p>
            <h2>{stage.title}</h2>
          </div>
          <span className={styles.stageDuration}>
            <Clock3 size={15} /> 大约 {stage.estimatedHours}&nbsp;小时
          </span>
        </header>

        <p className={styles.objective}>{stage.objective}</p>
        {stage.prerequisites.length > 0 && (
          <p className={styles.prerequisites}>
            <ArrowRight size={14} aria-hidden="true" /> 完成本阶段前，建议先掌握：
            {stage.prerequisites.join('、')}
          </p>
        )}

        <div className={styles.studyGrid}>
          <section className={styles.studySection}>
            <h3>
              <BookOpen size={17} /> 这一站怎么玩
            </h3>
            <ul className={styles.list}>
              {stage.activities.map((activity) => (
                <li key={activity}>{activity}</li>
              ))}
            </ul>
          </section>
          <section className={styles.studySection}>
            <h3>
              <CheckCircle2 size={17} /> 过关挑战
            </h3>
            <ul className={styles.list}>
              {stage.evidence.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        </div>

        {stageNeedsSafety && (
          <p className={styles.safetyNotice}>
            <ShieldCheck size={17} aria-hidden="true" />
            涉及化学、实验室或器材操作时，须由成人或专业机构现场监管，并遵守场地安全规范。
          </p>
        )}

        <details className={styles.source}>
          <summary className={styles.sourceHeader}>
            <h3>
              {fromCatalog ? <Database size={18} /> : <Sparkles size={18} />}
              探索补给站
            </h3>
            <span>
              {fromCatalog ? `${stage.resources.length} 份真实资源` : '学习包与视频大纲'}
              <ArrowRight size={16} aria-hidden="true" />
            </span>
          </summary>

          <div className={styles.sourceBody}>
            {fromCatalog ? (
              <div className={styles.resources}>
                {stage.resources.map((resource) => {
                  const sourceUrls = [
                    ...(resource.sourceUrls ?? []),
                    ...(resource.sourceUrl ? [resource.sourceUrl] : []),
                  ].filter((url, linkIndex, values) => values.indexOf(url) === linkIndex);
                  const requiresConfirmation =
                    resource.availabilityStatus === 'requires-confirmation' ||
                    resource.verificationStatus === 'historical-unverified';
                  const needsSafety =
                    stageNeedsSafety ||
                    /化学|实验室|实验|试剂|反应/.test(
                      [resource.title, resource.description, ...resource.subjects].join(' '),
                    );

                  return (
                    <article key={resource.id} className={styles.resource}>
                      <div className={styles.resourceMain}>
                        <div className={styles.resourceTitleRow}>
                          <h4>{resource.title}</h4>
                          {sourceUrls[0] && (
                            <a
                              href={sourceUrls[0]}
                              target="_blank"
                              rel="noreferrer"
                              className={styles.resourceLink}
                            >
                              查看来源 <ExternalLink size={14} />
                            </a>
                          )}
                        </div>
                        <p>{resource.description}</p>
                        <p className={styles.matchReason}>
                          <Target size={15} aria-hidden="true" />
                          <span>匹配依据：{resource.matchReasons.join('；')}</span>
                        </p>
                        <p
                          className={styles.verification}
                          data-status={requiresConfirmation ? 'warning' : 'verified'}
                        >
                          {requiresConfirmation ? '使用前请确认当前开放状态' : '信息来自原始资料'}
                          {resource.sourceNote ? `；${resource.sourceNote}` : ''}
                        </p>
                        {needsSafety && (
                          <p className={styles.verification} data-status="warning">
                            实验活动必须在成人或专业机构监管下开展。
                          </p>
                        )}
                      </div>

                      {(resource.organizer || resource.schedule || resource.location) && (
                        <dl className={styles.resourceMeta}>
                          {resource.organizer && (
                            <div>
                              <dt>机构</dt>
                              <dd>{resource.organizer}</dd>
                            </div>
                          )}
                          {resource.schedule && (
                            <div>
                              <dt>时间</dt>
                              <dd>{resource.schedule}</dd>
                            </div>
                          )}
                          {resource.location && (
                            <div>
                              <dt>地点</dt>
                              <dd>{resource.location}</dd>
                            </div>
                          )}
                        </dl>
                      )}
                    </article>
                  );
                })}
              </div>
            ) : stage.generatedContent ? (
              <div className={styles.generated}>
                <p>{stage.generatedContent.summary}</p>
                <p className={styles.guidance}>
                  <Sparkles size={16} aria-hidden="true" />
                  <span>伙伴提示：{stage.generatedContent.learningGuidance}</span>
                </p>
                <div className={styles.generatedGrid}>
                  <section>
                    <h4>要带走的本领</h4>
                    <ul className={styles.list}>
                      {stage.generatedContent.keyPoints.map((point) => (
                        <li key={point}>{point}</li>
                      ))}
                    </ul>
                  </section>
                  <section>
                    <h4>动手挑战</h4>
                    <p>{stage.generatedContent.practiceTask}</p>
                  </section>
                </div>
                <VideoPack content={stage.generatedContent} />
              </div>
            ) : (
              <p className={styles.errorMessage}>本阶段暂时没有可用资料，请重新规划学习路径。</p>
            )}
          </div>
        </details>
      </article>
    </li>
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
        setError('没有找到评估结果，请返回首页完成四道选择题。');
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
      setError('评估结果读取失败，请返回首页重新选择。');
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
    <main className={styles.page}>
      <nav className={styles.topbar} aria-label="页面导航">
        <Link href="/" className={styles.brandLink}>
          <span className={styles.brandMark}>
            <Image
              src="/learning-path/sjtu-logo-official-red.png"
              alt="上海交通大学"
              width={4283}
              height={1408}
              priority
            />
          </span>
          <span>
            <strong>上海交通大学 STEM 学习路径</strong>
            <small>SJTU PERSONAL JOURNEY</small>
          </span>
        </Link>
        <Link href="/" className={styles.backLink}>
          <ArrowLeft size={16} /> 修改选择
        </Link>
      </nav>

      {isLoading && (
        <section className={styles.loading} aria-live="polite">
          <div className={styles.loadingScene} aria-hidden="true">
            <RouteIcon />
            <span />
            <Loader2 className="animate-spin" />
          </div>
          <p>路径生成中</p>
          <h1>正在为你铺设一条独特的 STEM 探索路线</h1>
          <strong>{LOADING_MESSAGES[loadingIndex]}</strong>
          <span>系统会逐项核对学习活动与资源，通常需要一到几分钟。</span>
        </section>
      )}

      {!isLoading && error && (
        <section className={styles.errorPanel} role="alert">
          <RouteIcon aria-hidden="true" />
          <p>路线暂时中断</p>
          <h1>学习路径没有生成成功</h1>
          <span className={styles.errorMessage}>{error}</span>
          <div className={styles.errorActions}>
            {request && (
              <button type="button" onClick={() => void generatePath(request)}>
                <RefreshCw size={16} /> 重新生成
              </button>
            )}
            <Link href="/">返回修改选择</Link>
          </div>
        </section>
      )}

      {!isLoading && path && (
        <div className={styles.content}>
          <header className={styles.hero}>
            <div className={styles.heroCopy}>
              <p>
                <RouteIcon size={17} /> 校园探险地图已经铺好
              </p>
              <h1>{path.title}</h1>
              <span>{path.summary}</span>
              {request?.selections && (
                <ul className={styles.selectionTags} aria-label="评估选择">
                  {Object.values(request.selections)
                    .filter(Boolean)
                    .map((selection) => (
                      <li key={selection}>{selection}</li>
                    ))}
                </ul>
              )}
            </div>

            <dl className={styles.facts}>
              {[
                { value: path.stages.length, label: '学习站点' },
                { value: totalHours, label: '预计小时' },
                { value: metadata?.matchedNodeCount ?? 0, label: '资源匹配' },
                { value: metadata?.generatedNodeCount ?? 0, label: '补充学习包' },
              ].map((item) => (
                <div key={item.label}>
                  <dd>{item.value}</dd>
                  <dt>{item.label}</dt>
                </div>
              ))}
            </dl>

            <figure className={styles.heroPhoto}>
              <Image
                src="/learning-path/sjtu-campus-cartoon-v2.png"
                alt="以上海交通大学庙门为原型的校园 STEM 探险插画"
                width={1536}
                height={1024}
                priority
              />
              <figcaption>
                <MapPin size={15} aria-hidden="true" /> 从上海交通大学校园出发
              </figcaption>
            </figure>
          </header>

          <nav className={styles.stageNavigator} aria-label="学习节点快捷导航">
            <div className={styles.navigatorHeading}>
              <RouteIcon aria-hidden="true" />
              <div>
                <p>先看看整张地图</p>
                <h2>{path.stages.length} 个学习节点，点击就能直达</h2>
                <span>也可以继续向下滑，一站一站完整探索。</span>
              </div>
            </div>
            <ol className={styles.navigatorList}>
              {path.stages.map((stage, index) => {
                const NavigatorIcon = stageIcons[index % stageIcons.length];
                return (
                  <li key={stage.id}>
                    <a href={`#stage-${stage.id}`}>
                      <span className={styles.navigatorNumber}>0{index + 1}</span>
                      <NavigatorIcon aria-hidden="true" />
                      <strong>{stage.title}</strong>
                      <small>{stage.objective}</small>
                      <ArrowRight aria-hidden="true" />
                    </a>
                  </li>
                );
              })}
            </ol>
          </nav>

          <figure className={styles.campusInterlude}>
            <Image
              src="/learning-path/sjtu-campus-spring.jpg"
              alt="上海交通大学校园春日实景"
              width={1920}
              height={530}
            />
            <figcaption>
              <strong>饮水思源，爱国荣校</strong>
              <span>把好奇心带进校园，把每一步都变成看得见的作品。</span>
            </figcaption>
          </figure>

          <ol className={styles.stages}>
            {path.stages.map((stage, index) => (
              <StageCard key={stage.id} stage={stage} index={index} />
            ))}
          </ol>

          <footer className={styles.pathFooter}>
            <div>
              <MapPin aria-hidden="true" />
              <p>
                <strong>饮水思源，探索未来</strong>
                资源信息可能随时间变化，参与活动前请通过来源页面确认开放时间、费用、名额和安全要求。
              </p>
            </div>
            <div className={styles.footerActions}>
              <Link href="/">修改选择</Link>
              {request && (
                <button type="button" onClick={() => void generatePath(request)}>
                  <RefreshCw size={16} /> 重新规划
                </button>
              )}
            </div>
          </footer>
          <LearningCompanion path={path} />
        </div>
      )}
    </main>
  );
}
