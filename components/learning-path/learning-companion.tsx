'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, Loader2, MessageCircle, Send, X } from 'lucide-react';
import type { LearningPathViewModel } from '@/lib/learning-path/resource-matching';
import { getCurrentModelConfig } from '@/lib/utils/model-config';
import styles from '@/app/learning-path/learning-path.module.css';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const greeting: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    '嗨，我是你的 STEM 探索伙伴。你可以问我当前技能目标为什么这样安排，或请我结合这一站的资源陪你继续探索。',
};

export function LearningCompanion({ path }: { path: LearningPathViewModel }) {
  const [open, setOpen] = useState(false);
  const [stageId, setStageId] = useState(path.stages[0]?.stageId ?? '');
  const [messages, setMessages] = useState<ChatMessage[]>([greeting]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const storageKey = useMemo(() => `stem-companion:${path.title}`, [path.title]);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(storageKey);
      if (stored) setMessages(JSON.parse(stored) as ChatMessage[]);
    } catch {
      // A broken chat cache should never block the learning path.
    }
  }, [storageKey]);

  useEffect(() => {
    if (messages.length > 1) sessionStorage.setItem(storageKey, JSON.stringify(messages));
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
    });
  }, [messages, storageKey]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    const content = input.trim();
    if (!content || loading) return;

    const userMessage: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content,
    };
    const assistantId = `assistant-${Date.now()}`;
    const nextMessages = [...messages, userMessage];
    setMessages([...nextMessages, { id: assistantId, role: 'assistant', content: '' }]);
    setInput('');
    setError('');
    setLoading(true);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const model = getCurrentModelConfig();
      const response = await fetch('/api/learning-path/companion', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-model': model.modelString,
          'x-api-key': model.apiKey,
          'x-base-url': model.baseUrl,
          'x-provider-type': model.providerType || '',
        },
        body: JSON.stringify({
          path,
          currentStageId: stageId,
          messages: nextMessages.map(({ role, content: text }) => ({ role, content: text })),
        }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const result = (await response.json().catch(() => ({}))) as {
          error?: string;
          details?: string;
        };
        throw new Error(result.details || result.error || '学习同伴连接失败');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        fullText += decoder.decode(value, { stream: true });
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantId ? { ...message, content: fullText } : message,
          ),
        );
      }
      if (!fullText.trim()) throw new Error('学习同伴没有返回内容，请重试');
    } catch (cause) {
      if (controller.signal.aborted) return;
      setMessages((current) => current.filter((message) => message.id !== assistantId));
      setError(cause instanceof Error ? cause.message : '学习同伴连接失败');
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setLoading(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={styles.companionTrigger}
        aria-expanded="false"
        aria-controls="learning-companion"
      >
        <MessageCircle size={18} />
        学习同伴
      </button>
    );
  }

  return (
    <aside id="learning-companion" className={styles.companion} aria-label="STEM 学习同伴">
      <header className={styles.companionHeader}>
        <div className={styles.companionTitleRow}>
          <div className={styles.companionIdentity}>
            <Bot size={22} aria-hidden="true" />
            <div>
              <h2>STEM 学习同伴</h2>
              <p>围绕当前章节回答</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="关闭学习同伴"
            onClick={() => setOpen(false)}
            className={styles.closeButton}
          >
            <X size={18} />
          </button>
        </div>
        <label>
          <span className="sr-only">当前学习章节</span>
          <select
            value={stageId}
            onChange={(event) => setStageId(event.target.value)}
            className={styles.stageSelect}
          >
            {path.stages.map((stage, index) => (
              <option key={stage.stageId} value={stage.stageId}>
                第 {index + 1} 章 · {stage.skillGoal}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div ref={scrollRef} className={styles.messages} aria-live="polite">
        {messages.map((message) => (
          <div key={message.id} className={styles.messageRow} data-role={message.role}>
            <div className={styles.message}>
              {message.content || (
                <span>
                  <Loader2 size={16} className="animate-spin" /> 正在整理回答…
                </span>
              )}
            </div>
          </div>
        ))}
        {error && <p className={styles.chatError}>{error}</p>}
      </div>

      <form onSubmit={sendMessage} className={styles.chatForm}>
        <div className={styles.composer}>
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }}
            rows={1}
            aria-label="给学习同伴发送消息"
            placeholder="询问当前技能目标或配套资源…"
          />
          <button
            type="submit"
            aria-label="发送消息"
            disabled={!input.trim() || loading}
            className={styles.sendButton}
            data-state={loading ? 'loading' : 'default'}
          >
            {loading ? <Loader2 size={17} className="animate-spin" /> : <Send size={17} />}
          </button>
        </div>
      </form>
    </aside>
  );
}
