'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  MessageSquare,
  Search,
  Minus,
  X,
  Send,
  ArrowLeft,
  Code2,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import { api } from '../../lib/api';
import { getSocket } from '../../lib/socket';
import { useWorkspaceStore } from '../../lib/store';
import { signatureColorFor } from '../../lib/signature-colors';
import { relativeTime } from '../../lib/canvas-store';

interface AnchorDiscussion {
  id: string;
  title: string;
  description?: string | null;
  filePath: string;
  startLine?: number | null;
  endLine?: number | null;
  codeContext?: string | null;
  status: string;
  author: { id: string; displayName: string; avatarUrl?: string | null; signatureColor?: string | null };
  _count?: { replies: number };
  createdAt: string;
}

interface ThreadDiscussion extends AnchorDiscussion {
  replies: Array<{
    id: string;
    content: string;
    createdAt: string;
    author: { id: string; displayName: string; avatarUrl?: string | null; signatureColor?: string | null };
  }>;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  OPEN: { label: 'Open', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  IN_PROGRESS: { label: 'In progress', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  RESOLVED: { label: 'Resolved', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  CLOSED: { label: 'Closed', cls: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30' },
};

function fileBase(path: string) {
  const parts = (path || '').split('/');
  return parts[parts.length - 1] || path;
}

/**
 * Floating, minimizable window on the canvas for the band's ANCHORED code
 * discussions — the discussions pinned to a line/range of code in Code View.
 * This is the only chat on the site. New discussions and replies arrive in
 * realtime over the socket (no refresh).
 */
export default function CodeDiscussionsWindow({
  bandId,
  open,
  onClose,
}: {
  bandId: string;
  open: boolean;
  onClose: () => void;
}) {
  const user = useWorkspaceStore((s) => s.user);
  const [minimized, setMinimized] = useState(false);
  const [discussions, setDiscussions] = useState<AnchorDiscussion[]>([]);
  const [listLoading, setListLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [active, setActive] = useState<ThreadDiscussion | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [replyInput, setReplyInput] = useState('');
  const [sending, setSending] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef(search);
  const activeIdRef = useRef<string | null>(null);
  searchRef.current = search;
  activeIdRef.current = active?.id ?? null;

  // Re-open always starts expanded
  useEffect(() => {
    if (open) setMinimized(false);
  }, [open]);

  const loadList = useCallback(
    async (query?: string) => {
      if (!bandId) return;
      setListLoading(true);
      try {
        const params = new URLSearchParams({ anchored: 'true' });
        const q = (query ?? searchRef.current).trim();
        if (q) params.set('search', q);
        const data = await api.get<AnchorDiscussion[]>(
          `/bands/${bandId}/discussions?${params.toString()}`,
        );
        setDiscussions(data || []);
      } catch {
        setDiscussions([]);
      }
      setListLoading(false);
    },
    [bandId],
  );

  const loadThread = useCallback(
    async (id: string) => {
      if (!bandId) return;
      setThreadLoading(true);
      try {
        const full = await api.get<ThreadDiscussion>(`/bands/${bandId}/discussions/${id}`);
        setActive((cur) => (cur?.id === id ? full : cur));
      } catch {
        setActive(null);
      }
      setThreadLoading(false);
    },
    [bandId],
  );

  // Load the list when the window opens / band changes
  useEffect(() => {
    if (!open) return;
    loadList('');
  }, [open, bandId, loadList]);

  // Debounced server-side search (matches title, description, code, replies)
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => loadList(search), 250);
    return () => clearTimeout(t);
  }, [search, open, loadList]);

  // Keep the open thread pinned to the newest message
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight });
  }, [active?.replies?.length, active?.id]);

  // ── Realtime: new discussions/replies/status changes without a refresh ────
  useEffect(() => {
    if (!open || !bandId) return;
    const socket = getSocket();

    const onCreated = (d: AnchorDiscussion) => {
      if (!d?.filePath) return; // anchored only
      loadList();
      if (activeIdRef.current === d.id) loadThread(d.id);
    };
    const onReply = (data: { discussionId: string; reply: { id: string; content: string } }) => {
      if (!data?.discussionId || !data.reply) return;
      if (activeIdRef.current === data.discussionId) {
        setActive((cur) => {
          if (!cur || cur.id !== data.discussionId) return cur;
          // De-dup: my own reply was already appended optimistically on send.
          if ((cur.replies || []).some((r) => r.id === data.reply.id)) return cur;
          return { ...cur, replies: [...(cur.replies || []), data.reply as any] };
        });
      }
      setDiscussions((prev) =>
        prev.map((d) =>
          d.id === data.discussionId
            ? { ...d, _count: { ...d._count, replies: (d._count?.replies || 0) + 1 } }
            : d,
        ),
      );
    };
    const onUpdated = (d: AnchorDiscussion) => {
      if (!d?.id) return;
      setDiscussions((prev) => prev.map((x) => (x.id === d.id ? { ...x, status: d.status } : x)));
      setActive((cur) => (cur && cur.id === d.id ? { ...cur, status: d.status } : cur));
    };
    const onDeleted = (data: { id: string }) => {
      if (!data?.id) return;
      setDiscussions((prev) => prev.filter((x) => x.id !== data.id));
      if (activeIdRef.current === data.id) {
        setActive(null);
        setReplyInput('');
      }
    };

    socket.on('discussion:created', onCreated);
    socket.on('discussion:reply', onReply);
    socket.on('discussion:updated', onUpdated);
    socket.on('discussion:deleted', onDeleted);
    return () => {
      socket.off('discussion:created', onCreated);
      socket.off('discussion:reply', onReply);
      socket.off('discussion:updated', onUpdated);
      socket.off('discussion:deleted', onDeleted);
    };
  }, [open, bandId, loadList, loadThread]);

  async function openDiscussion(d: AnchorDiscussion) {
    setActive({ ...d, replies: [] });
    setReplyInput('');
    await loadThread(d.id);
  }

  function closeThread() {
    setActive(null);
    setReplyInput('');
  }

  async function sendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!active || !replyInput.trim() || sending) return;
    setSending(true);
    try {
      const reply = await api.post<{ id: string; content: string; author: any; createdAt: string }>(
        `/bands/${bandId}/discussions/${active.id}/replies`,
        { content: replyInput.trim() },
      );
      // Optimistic local append; the socket event for my own reply is also
      // received but de-duplicated by the thread's message keys.
      setActive((cur) =>
        cur && cur.id === active.id
          ? { ...cur, replies: [...(cur.replies || []), reply] }
          : cur,
      );
      setReplyInput('');
      requestAnimationFrame(() => {
        listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
      });
    } catch (err: any) {
      alert(`Could not send reply: ${err?.message || 'unknown error'}`);
    } finally {
      setSending(false);
    }
  }

  async function changeStatus(status: string) {
    if (!active || statusBusy) return;
    setStatusBusy(true);
    try {
      await api.patch(`/bands/${bandId}/discussions/${active.id}/status`, { status });
    } finally {
      setStatusBusy(false);
    }
  }

  if (!open) return null;

  if (minimized) {
    return (
      <button
        onClick={() => setMinimized(false)}
        className="absolute top-3 right-3 z-30 flex items-center gap-1.5 px-2.5 h-8 rounded-lg bg-[#0c0c0c]/95 backdrop-blur-md border border-[#262626] shadow-xl text-xs font-semibold text-zinc-300 hover:text-white transition-colors"
        title="Restore Code Discussions"
      >
        <MessageSquare className="w-3.5 h-3.5 text-violet-300" />
        <span>Code Discussions</span>
      </button>
    );
  }

  return (
    <div className="absolute top-3 right-3 z-30 w-[380px] h-[460px] rounded-xl bg-[#0c0c0c]/[0.97] backdrop-blur-md border border-[#262626] shadow-2xl flex flex-col overflow-hidden">
      {active ? (
        /* ── Thread view ─────────────────────────────────────────────────── */
        <div className="flex items-center gap-2 px-3 h-10 border-b border-[#1f1f1f] shrink-0">
          <button
            onClick={closeThread}
            title="Back to discussions"
            className="p-1 rounded text-zinc-500 hover:text-white hover:bg-[#1a1a1a] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-bold text-white truncate flex-1">{active.title}</span>
          <button
            onClick={() => setMinimized(true)}
            title="Minimize"
            className="p-1 rounded text-zinc-500 hover:text-white hover:bg-[#1a1a1a] transition-colors"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            title="Close"
            className="p-1 rounded text-zinc-500 hover:text-white hover:bg-[#1a1a1a] transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        /* ── List view header ────────────────────────────────────────────── */
        <div className="flex items-center gap-2 px-3 h-10 border-b border-[#1f1f1f] shrink-0">
          <MessageSquare className="w-3.5 h-3.5 text-violet-300 shrink-0" />
          <span className="text-xs font-bold text-white whitespace-nowrap">Code Discussions</span>
          <div className="relative ml-1 flex-1 min-w-0">
            <Search className="w-3 h-3 text-zinc-600 absolute left-2 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search discussions & chat…"
              className="w-full bg-[#141414] border border-[#242424] rounded-md pl-6.5 pr-2 py-1 text-[11px] text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-500"
            />
          </div>
          <button
            onClick={() => setMinimized(true)}
            title="Minimize"
            className="p-1 rounded text-zinc-500 hover:text-white hover:bg-[#1a1a1a] transition-colors shrink-0"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            title="Close"
            className="p-1 rounded text-zinc-500 hover:text-white hover:bg-[#1a1a1a] transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {active ? (
        <>
          {/* Anchor context */}
          <div className="px-3 py-2 border-b border-[#1f1f1f] shrink-0">
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-zinc-400">
              <Code2 className="w-3 h-3 text-[#bfdbfe]" />
              <span className="truncate">{active.filePath}</span>
              {active.startLine != null && active.endLine != null && (
                <span className="text-[#bfdbfe] shrink-0">
                  L{active.startLine}-{active.endLine}
                </span>
              )}
              <span
                className={`ml-auto text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                  STATUS_META[active.status]?.cls || STATUS_META.OPEN.cls
                }`}
              >
                {STATUS_META[active.status]?.label || active.status}
              </span>
            </div>
            {active.codeContext && (
              <pre className="mt-1.5 text-[10px] font-mono p-2 rounded bg-[#090909] text-zinc-400 overflow-x-auto border border-[#1f1f1f] max-h-20">
                {active.codeContext}
              </pre>
            )}
          </div>

          {/* Thread */}
          <div ref={listRef} className="flex-1 overflow-y-auto px-3 py-2.5 space-y-3">
            {threadLoading && (
              <p className="text-[11px] text-zinc-500 text-center py-6">Loading thread…</p>
            )}
            {!threadLoading && active.description && (
              <div className="p-2.5 rounded-lg bg-[#101010] border border-[#1e1e1e]">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className="text-[11px] font-bold"
                    style={{ color: signatureColorFor(active.author) }}
                  >
                    {active.author?.displayName || 'Unknown'}
                  </span>
                  <span className="text-[9px] font-mono text-zinc-600">
                    {relativeTime(active.createdAt)}
                  </span>
                </div>
                <p className="text-xs text-zinc-300 leading-snug mt-1 whitespace-pre-wrap break-words">
                  {active.description}
                </p>
              </div>
            )}
            {active.replies?.map((r) => {
              const color = signatureColorFor(r.author);
              return (
                <div key={r.id} className="flex items-start gap-2 select-text">
                  <div
                    className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center overflow-hidden border"
                    style={{ borderColor: color, backgroundColor: `${color}22` }}
                  >
                    {r.author?.avatarUrl ? (
                      <img src={r.author.avatarUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-[8px] font-bold" style={{ color }}>
                        {(r.author?.displayName || '?').slice(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-[11px] font-bold truncate" style={{ color }}>
                        {r.author?.displayName || 'Unknown'}
                      </span>
                      <span className="text-[9px] font-mono text-zinc-600 shrink-0">
                        {relativeTime(r.createdAt)}
                      </span>
                      {r.author?.id === user?.id && (
                        <span className="text-[9px] text-zinc-600 shrink-0">(you)</span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-200 leading-snug break-words mt-0.5 whitespace-pre-wrap">
                      {r.content}
                    </p>
                  </div>
                </div>
              );
            })}
            {!threadLoading && (!active.replies || active.replies.length === 0) && !active.description && (
              <p className="text-[11px] text-zinc-500 text-center py-6">
                No replies yet — start the discussion.
              </p>
            )}
          </div>

          {/* Thread actions + composer */}
          <div className="border-t border-[#1f1f1f] shrink-0">
            <div className="flex items-center gap-2 px-2.5 pt-1.5">
              {active.status !== 'RESOLVED' && active.status !== 'CLOSED' ? (
                <button
                  onClick={() => changeStatus('RESOLVED')}
                  disabled={statusBusy}
                  className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 disabled:opacity-50 transition-colors"
                >
                  <CheckCircle2 className="w-3 h-3" /> Resolve
                </button>
              ) : (
                <button
                  onClick={() => changeStatus('OPEN')}
                  disabled={statusBusy}
                  className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-[#1a1a1a] hover:bg-[#242424] text-zinc-300 border border-[#2c2c2c] disabled:opacity-50 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" /> Reopen
                </button>
              )}
            </div>
            <form onSubmit={sendReply} className="p-2.5">
              <div className="flex items-center gap-2">
                <input
                  value={replyInput}
                  onChange={(e) => setReplyInput(e.target.value)}
                  placeholder="Reply to this discussion… (Enter to send)"
                  className="flex-1 min-w-0 bg-[#141414] border border-[#242424] rounded-lg px-3 py-1.5 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-zinc-500"
                />
                <button
                  type="submit"
                  disabled={!replyInput.trim() || sending}
                  title="Send"
                  className="p-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-30 text-white transition-colors shrink-0"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>
        </>
      ) : (
        /* ── List view ─────────────────────────────────────────────────── */
        <div className="flex-1 overflow-y-auto px-2.5 py-2 space-y-2">
          {listLoading && discussions.length === 0 && (
            <p className="text-[11px] text-zinc-500 text-center py-6">Loading discussions…</p>
          )}
          {!listLoading && discussions.length === 0 && (
            <div className="py-10 text-center">
              <MessageSquare className="w-6 h-6 text-zinc-600 mx-auto mb-2" />
              <p className="text-xs text-zinc-500">
                {search
                  ? `No discussions match “${search}”`
                  : 'No anchored discussions yet — pin one to code in Code View.'}
              </p>
            </div>
          )}
          {discussions.map((d) => {
            const color = signatureColorFor(d.author);
            return (
              <button
                key={d.id}
                onClick={() => openDiscussion(d)}
                className="w-full text-left p-2.5 rounded-lg bg-[#101010] border border-[#1e1e1e] hover:border-[#333333] transition-colors"
                style={{ borderLeft: `3px solid ${color}` }}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-100 truncate flex-1">{d.title}</span>
                  <span
                    className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border shrink-0 ${
                      STATUS_META[d.status]?.cls || STATUS_META.OPEN.cls
                    }`}
                  >
                    {STATUS_META[d.status]?.label || d.status}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1.5 text-[10px] font-mono text-zinc-500">
                  <Code2 className="w-3 h-3 text-zinc-600 shrink-0" />
                  <span className="truncate">{fileBase(d.filePath)}</span>
                  {d.startLine != null && d.endLine != null && (
                    <span className="text-[#bfdbfe] shrink-0">
                      L{d.startLine}-{d.endLine}
                    </span>
                  )}
                  <span className="ml-auto flex items-center gap-1 shrink-0">
                    <MessageSquare className="w-3 h-3" />
                    {d._count?.replies ?? 0}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1.5 text-[10px]">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: color }} />
                  <span className="truncate font-semibold" style={{ color }}>
                    {d.author?.displayName || 'User'}
                  </span>
                  <span className="ml-auto text-zinc-600 shrink-0">{relativeTime(d.createdAt)}</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
