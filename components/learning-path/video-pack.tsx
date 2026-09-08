'use client';

import { useState } from 'react';
import { Check, Clapperboard, Copy, Loader2, Play, Video } from 'lucide-react';
import type { GeneratedNodeContent } from '@/lib/learning-path/resource-matching';
import { useSettingsStore } from '@/lib/store/settings';
import styles from '@/app/learning-path/learning-path.module.css';

interface VideoPackProps {
  content: GeneratedNodeContent;
}

type VideoState = 'idle' | 'outline' | 'generating' | 'ready' | 'error';

export function VideoPack({ content }: VideoPackProps) {
  const videoGenerationEnabled = useSettingsStore((state) => state.videoGenerationEnabled);
  const providerId = useSettingsStore((state) => state.videoProviderId);
  const modelId = useSettingsStore((state) => state.videoModelId);
  const providerConfig = useSettingsStore(
    (state) => state.videoProvidersConfig?.[state.videoProviderId],
  );
  const [state, setState] = useState<VideoState>('idle');
  const [videoUrl, setVideoUrl] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const generateVideo = async () => {
    if (!videoGenerationEnabled) {
      setState('outline');
      return;
    }

    setState('generating');
    setError('');
    try {
      const response = await fetch('/api/generate/video', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-video-provider': providerId || '',
          'x-video-model': modelId || '',
          'x-api-key': providerConfig?.apiKey || '',
          'x-base-url': providerConfig?.baseUrl || '',
        },
        body: JSON.stringify({
          prompt: content.videoPrompt,
          aspectRatio: '16:9',
        }),
      });
      const result = (await response.json()) as {
        success?: boolean;
        result?: { url?: string };
        error?: string;
        details?: string;
      };
      if (!response.ok || !result.success || !result.result?.url) {
        throw new Error(result.details || result.error || '视频生成暂时不可用');
      }
      setVideoUrl(result.result.url);
      setState('ready');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '视频生成暂时不可用');
      setState('error');
    }
  };

  const copyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(
        `标题：${content.videoTitle}\n\n解说脚本：\n${content.videoScript}\n\n画面提示词：\n${content.videoPrompt}`,
      );
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setError('浏览器没有允许复制，请手动选择下方脚本和提示词');
      setState('error');
    }
  };

  const outlineVisible = state !== 'idle';

  return (
    <section className={styles.videoPack} aria-label="AI 视频学习资料">
      <div className={styles.videoPackLead}>
        <span className={styles.videoGlyph} aria-hidden="true">
          <Clapperboard />
        </span>
        <div>
          <p>把这一站变成一段 60–90 秒的微课</p>
          <h4>{content.videoTitle}</h4>
          <span>
            {videoGenerationEnabled
              ? '已检测到视频服务，可直接生成。'
              : '当前未接入视频服务，先为你准备可直接使用的大纲、脚本和画面提示词。'}
          </span>
        </div>
        <button
          type="button"
          className={styles.videoButton}
          onClick={() => void generateVideo()}
          disabled={state === 'generating'}
          data-state={state}
        >
          {state === 'generating' ? (
            <Loader2 className="animate-spin" />
          ) : videoGenerationEnabled ? (
            <Play />
          ) : (
            <Video />
          )}
          {state === 'generating'
            ? '正在生成'
            : videoGenerationEnabled
              ? '生成 AI 视频'
              : '生成视频大纲'}
        </button>
      </div>

      {videoUrl && (
        <video className={styles.generatedVideo} controls preload="metadata" src={videoUrl}>
          你的浏览器暂不支持视频播放。
        </video>
      )}

      {outlineVisible && (
        <div className={styles.videoOutline}>
          {error && (
            <p className={styles.videoError}>
              {error}。视频大纲仍可正常使用，接入新的生成 API 后无需修改学习路径数据。
            </p>
          )}
          <div>
            <h5>解说脚本</h5>
            <p>{content.videoScript}</p>
          </div>
          <div>
            <h5>画面提示词</h5>
            <p>{content.videoPrompt}</p>
          </div>
          <button type="button" className={styles.copyPrompt} onClick={() => void copyPrompt()}>
            {copied ? <Check /> : <Copy />}
            {copied ? '已复制' : '复制完整生成包'}
          </button>
        </div>
      )}
    </section>
  );
}
