'use client';

import { FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { Bot, ChevronDown, Loader2, MessageCircle, Send, Sparkles, X } from 'lucide-react';
import type { FinalLearningPath } from '@/lib/learning-path/workflow';
import { getCurrentModelConfig } from '@/lib/utils/model-config';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const greeting: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    '嗨，我是你的 STEM 探索伙伴。你可以问我当前技能目标为什么这样安排，或它与前后目标有什么关系。',
};

export function LearningCompanion({ path }: { path: FinalLearningPath }) {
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
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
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
        className="fixed bottom-6 right-5 z-50 flex items-center gap-3 rounded-full border border-teal-300/30 bg-teal-500 px-5 py-3 font-medium text-white shadow-2xl shadow-teal-500/30 transition hover:-translate-y-0.5 hover:bg-teal-400 sm:bottom-8 sm:right-8"
      >
        <MessageCircle className="h-5 w-5" />
        学习同伴
        <span className="absolute -right-1 -top-1 h-3 w-3 rounded-full border-2 border-[#050b1d] bg-emerald-300" />
      </button>
    );
  }

  return (
    <aside className="fixed inset-x-3 bottom-3 z-50 flex h-[min(680px,calc(100vh-24px))] flex-col overflow-hidden rounded-3xl border border-teal-300/20 bg-slate-950/95 shadow-2xl shadow-black/50 backdrop-blur-xl sm:inset-x-auto sm:bottom-6 sm:right-6 sm:w-[390px]">
      <header className="border-b border-white/10 bg-gradient-to-r from-teal-500/15 to-cyan-400/5 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-teal-400/15 text-teal-200">
              <Bot className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <h2 className="truncate font-semibold text-white">STEM 探索伙伴</h2>
              <p className="flex items-center gap-1 text-xs text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" /> 实时陪伴中
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="关闭学习同伴"
            onClick={() => setOpen(false)}
            className="rounded-full p-2 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <label className="relative mt-3 block">
          <span className="sr-only">当前学习节点</span>
          <select
            value={stageId}
            onChange={(event) => setStageId(event.target.value)}
            className="w-full appearance-none rounded-xl border border-white/10 bg-white/[0.06] px-3 py-2 pr-9 text-sm text-slate-200 outline-none focus:border-teal-300/50"
          >
            {path.stages.map((stage, index) => (
              <option key={stage.stageId} value={stage.stageId} className="bg-slate-900">
                目标 {index + 1}：{stage.skillGoal}
              </option>
            ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        </label>
      </header>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[86%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                message.role === 'user'
                  ? 'rounded-br-md bg-violet-500 text-white'
                  : 'rounded-bl-md border border-white/10 bg-white/[0.06] text-slate-200'
              }`}
            >
              {message.content || (
                <span className="flex items-center gap-2 text-teal-200">
                  <Loader2 className="h-4 w-4 animate-spin" /> 正在思考…
                </span>
              )}
            </div>
          </div>
        ))}
        {error && <p className="rounded-xl bg-rose-400/10 p-3 text-xs text-rose-200">{error}</p>}
      </div>

      <form onSubmit={sendMessage} className="border-t border-white/10 p-3">
        <div className="flex items-end gap-2 rounded-2xl border border-white/10 bg-white/[0.05] p-2 focus-within:border-teal-300/40">
          <Sparkles className="mb-2 ml-1 h-4 w-4 shrink-0 text-teal-300" />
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
            placeholder="问问当前技能目标为什么这样安排…"
            className="max-h-28 min-h-9 flex-1 resize-none bg-transparent px-1 py-2 text-sm text-white outline-none placeholder:text-slate-500"
          />
          <button
            type="submit"
            aria-label="发送消息"
            disabled={!input.trim() || loading}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-500 text-white hover:bg-teal-400 disabled:cursor-not-allowed disabled:bg-slate-700"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </button>
        </div>
      </form>
    </aside>
  );
}
