'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  FileText,
  Plus,
  Search,
  ChevronDown,
  PenTool,
  Trash2,
  X,
  CheckCircle2,
  Circle,
  GitPullRequest,
  Scale,
  ListChecks,
} from 'lucide-react';
import { useWorkspaceStore } from '../../lib/store';
import { api } from '../../lib/api';
import LoadingBuffer from '../ui/LoadingBuffer';
import { renderMarkdown, markdownFunctionalPoints } from '../../lib/markdown';
import { relativeTime } from '../../lib/canvas-store';

interface Criterion {
  text: string;
  done: boolean;
  completedAt: string | null;
}

interface Requirement {
  id: string;
  identifier: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  changeState: string;
  acceptanceCriteria: Criterion[];
  createdAt: string;
  createdBy?: { id: string; displayName: string; avatarUrl?: string | null };
  _count?: { decisions: number; changeRequests: number };
}

interface PrdFromCanvas {
  title: string;
  content: string;
  pageName?: string;
}

const STATUS_META: Record<string, { label: string; cls: string }> = {
  DRAFT: { label: 'Draft', cls: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30' },
  REVIEW_REQUIRED: { label: 'In review', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  APPROVED: { label: 'Approved', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  IMPLEMENTED: { label: 'Implemented', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  DEPRECATED: { label: 'Deprecated', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
};

const PRIORITY_CLS: Record<string, string> = {
  LOW: 'text-zinc-400 bg-zinc-500/10 border-zinc-500/30',
  MEDIUM: 'text-sky-300 bg-sky-500/10 border-sky-500/30',
  HIGH: 'text-amber-300 bg-amber-500/10 border-amber-500/30',
  CRITICAL: 'text-rose-300 bg-rose-500/10 border-rose-500/30',
};

/** Status workflow: the path a requirement takes to completion. */
const NEXT_STATUS: Record<string, { to: string; label: string }> = {
  DRAFT: { to: 'REVIEW_REQUIRED', label: 'Request review' },
  REVIEW_REQUIRED: { to: 'APPROVED', label: 'Approve' },
  APPROVED: { to: 'IMPLEMENTED', label: 'Mark implemented' },
};

export default function PrdView() {
  const { activeBand, setActiveTab } = useWorkspaceStore();
  const bandId = activeBand?.id;

  // ── PRD fetched from the canvas ───────────────────────────────────────────
  const [prd, setPrd] = useState<PrdFromCanvas | null>(null);
  const [prdLoading, setPrdLoading] = useState(true);
  const [prdOpen, setPrdOpen] = useState(true);

  // ── Requirements ──────────────────────────────────────────────────────────
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [reqLoading, setReqLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);

  // ── Create-requirement modal ──────────────────────────────────────────────
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState('MEDIUM');
  const [newCriteria, setNewCriteria] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const loadPrd = useCallback(async () => {
    if (!bandId) return;
    setPrdLoading(true);
    try {
      const canvas = await api.get<any>(`/bands/${bandId}/canvas`);
      const nodes: any[] = canvas?.nodes || [];
      // Prefer the first PRD node that actually has a markdown document.
      const prdNode =
        nodes.find((n) => n.type === 'PRD' && (n.data?.content || '').trim()) ||
        nodes.find((n) => n.type === 'PRD');
      if (prdNode) {
        const page = (canvas.pages || []).find((p: any) => p.id === prdNode.pageId);
        setPrd({
          title: (prdNode.data?.title as string) || 'PRD',
          content: (prdNode.data?.content as string) || '',
          pageName: page?.name,
        });
      } else {
        setPrd(null);
      }
    } catch {
      setPrd(null);
    }
    setPrdLoading(false);
  }, [bandId]);

  const loadRequirements = useCallback(async () => {
    if (!bandId) return;
    setReqLoading(true);
    try {
      const data = await api.get<Requirement[]>(`/bands/${bandId}/requirements`);
      setRequirements(data || []);
    } catch {
      setRequirements([]);
    }
    setReqLoading(false);
  }, [bandId]);

  useEffect(() => {
    loadPrd();
    loadRequirements();
  }, [loadPrd, loadRequirements]);

  // Single-requirement detail (includes linked decisions & change requests)
  useEffect(() => {
    if (!bandId || !selectedId) {
      setDetail(null);
      return;
    }
    api
      .get<any>(`/bands/${bandId}/requirements/${selectedId}`)
      .then(setDetail)
      .catch(() => setDetail(null));
  }, [bandId, selectedId]);

  const functionalPoints = useMemo(
    () => (prd ? markdownFunctionalPoints(prd.content) : []),
    [prd],
  );

  const filtered = useMemo(() => {
    return requirements.filter((r) => {
      if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (q) {
        const hay = `${r.identifier} ${r.title} ${r.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [requirements, statusFilter, searchQuery]);

  // ── Mutations ─────────────────────────────────────────────────────────────

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!bandId || !newTitle.trim() || !newDesc.trim() || isSubmitting) return;
    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const criteria: Criterion[] = newCriteria
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((text) => ({ text, done: false, completedAt: null }));
      const created = await api.post<Requirement>(`/bands/${bandId}/requirements`, {
        title: newTitle.trim(),
        description: newDesc.trim(),
        priority: newPriority,
        acceptanceCriteria: criteria,
      });
      setIsCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      setNewPriority('MEDIUM');
      setNewCriteria('');
      await loadRequirements();
      if (created?.id) setSelectedId(created.id);
    } catch (err: any) {
      setSubmitError(err.message || 'Could not create the requirement.');
    } finally {
      setIsSubmitting(false);
    }
  }

  function openCreateFromPoint(section: string, point: string) {
    setNewTitle(point);
    setNewDesc(`Functional point from the PRD section "${section}".`);
    setNewPriority('MEDIUM');
    setNewCriteria('');
    setSubmitError(null);
    setIsCreateOpen(true);
  }

  /** Advances the requirement along its fulfilment workflow. */
  async function advanceStatus(req: Requirement) {
    if (!bandId || busy) return;
    const next = NEXT_STATUS[req.status];
    if (!next) return;
    setBusy(true);
    try {
      const updated = await api.patch<Requirement>(`/bands/${bandId}/requirements/${req.id}`, {
        status: next.to,
      });
      setRequirements((rs) => rs.map((r) => (r.id === req.id ? { ...r, ...updated } : r)));
      if (selectedId === req.id) setDetail((d: any) => (d ? { ...d, ...updated } : d));
    } finally {
      setBusy(false);
    }
  }

  /** Toggles one acceptance criterion (fulfilment detail). */
  async function toggleCriterion(req: Requirement, index: number) {
    if (!bandId || busy) return;
    const criteria: Criterion[] = (req.acceptanceCriteria || []).map((c, i) =>
      i === index
        ? { ...c, done: !c.done, completedAt: !c.done ? new Date().toISOString() : null }
        : c,
    );
    setBusy(true);
    try {
      const updated = await api.patch<Requirement>(`/bands/${bandId}/requirements/${req.id}`, {
        acceptanceCriteria: criteria,
      });
      setRequirements((rs) => rs.map((r) => (r.id === req.id ? { ...r, ...updated } : r)));
      if (selectedId === req.id) setDetail((d: any) => (d ? { ...d, ...updated } : d));
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(req: Requirement) {
    if (!bandId || busy) return;
    if (!window.confirm(`Delete ${req.identifier} — "${req.title}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await api.delete(`/bands/${bandId}/requirements/${req.id}`);
      setRequirements((rs) => rs.filter((r) => r.id !== req.id));
      if (selectedId === req.id) setSelectedId(null);
    } finally {
      setBusy(false);
    }
  }

  const selected = requirements.find((r) => r.id === selectedId) || null;
  const detailCriteria: Criterion[] =
    detail?.acceptanceCriteria && Array.isArray(detail.acceptanceCriteria)
      ? detail.acceptanceCriteria
      : selected?.acceptanceCriteria || [];
  const doneCount = detailCriteria.filter((c) => c.done).length;

  if (prdLoading || reqLoading) {
    return (
      <LoadingBuffer
        fullScreen={false}
        label="Loading product requirements…"
        sublabel="Syncing latest PRD and tracked requirements"
        progress={65}
      />
    );
  }

  return (
    <div className="flex-1 p-6 overflow-y-auto bg-[#000000] select-none">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* ── Header ───────────────────────────────────────────────────────── */}
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white tracking-tight">Requirements</h1>
            <p className="text-sm text-zinc-400 mt-1">
              Living requirement set for <span className="text-zinc-200 font-semibold">{activeBand?.name}</span> —
              derived from the canvas PRD.
            </p>
          </div>
          <button
            onClick={() => {
              setNewTitle('');
              setNewDesc('');
              setNewPriority('MEDIUM');
              setNewCriteria('');
              setSubmitError(null);
              setIsCreateOpen(true);
            }}
            className="shrink-0 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold flex items-center space-x-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Requirement</span>
          </button>
        </div>

        {/* ── PRD (from canvas) ────────────────────────────────────────────── */}
        <section className="rounded-xl border border-[#1a1a1a] bg-[#0a0a0a] overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[#1a1a1a]">
            <button
              onClick={() => setPrdOpen((v) => !v)}
              className="flex items-center gap-2 text-sm font-bold text-white hover:text-zinc-200"
            >
              <ChevronDown className={`w-4 h-4 text-zinc-400 transition-transform ${prdOpen ? '' : '-rotate-90'}`} />
              <FileText className="w-4 h-4 text-sky-300" />
              <span>PRD · Markdown</span>
              {prd?.pageName && (
                <span className="text-[10px] font-mono text-zinc-500 bg-[#161616] border border-[#262626] rounded px-1.5 py-0.5">
                  {prd.pageName}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('canvas')}
              className="ml-auto text-xs text-zinc-400 hover:text-white flex items-center space-x-1"
            >
              <PenTool className="w-3 h-3" />
              <span>Edit in canvas</span>
            </button>
          </div>
          {prdOpen && (
            <div className="p-4">
              {prdLoading ? (
                <p className="text-sm text-zinc-500">Loading PRD from canvas…</p>
              ) : prd && prd.content.trim() ? (
                <div
                  className="md-preview md-preview-lg max-h-80 overflow-y-auto pr-2"
                  dangerouslySetInnerHTML={{ __html: renderMarkdown(prd.content) }}
                />
              ) : (
                <p className="text-sm text-zinc-500">
                  No PRD found on the canvas yet — add a PRD node in the canvas (generate, upload, or write it in
                  markdown) and it will appear here.
                </p>
              )}
            </div>
          )}
        </section>

        {/* ── Functional points from the PRD ───────────────────────────────── */}
        {functionalPoints.length > 0 && (
          <section>
            <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-3">
              Functional points (from PRD)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {functionalPoints.map((fp) => (
                <div key={fp.section} className="p-3.5 rounded-xl bg-[#0a0a0a] border border-[#1a1a1a]">
                  <p className="text-xs font-bold text-sky-300 mb-2">{fp.section}</p>
                  <ul className="space-y-1.5">
                    {fp.points.map((point) => (
                      <li key={point} className="group flex items-start gap-1.5 text-xs text-zinc-300">
                        <span className="text-zinc-600 mt-0.5 shrink-0">•</span>
                        <span className="flex-1 leading-snug">{point}</span>
                        <button
                          onClick={() => openCreateFromPoint(fp.section, point)}
                          title="Add as requirement"
                          className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-zinc-500 hover:text-violet-300 hover:bg-violet-500/10 transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Requirements list + detail inspector ─────────────────────────── */}
        <section className="flex gap-4 items-start">
          {/* List */}
          <div className={`${selected ? 'w-[46%]' : 'w-full'} min-w-0 transition-all`}>
            <div className="flex items-center gap-2 mb-3">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search requirements…"
                  className="w-full bg-[#121212] border border-[#222222] rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div className="flex items-center gap-1">
                {['ALL', 'DRAFT', 'REVIEW_REQUIRED', 'APPROVED', 'IMPLEMENTED'].map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors ${
                      statusFilter === s
                        ? 'bg-[#1e1e1e] text-white border-zinc-500'
                        : 'text-zinc-500 hover:text-zinc-300 border-transparent'
                    }`}
                  >
                    {s === 'ALL' ? `All (${requirements.length})` : STATUS_META[s]?.label || s}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              {reqLoading && <p className="text-sm text-zinc-500 py-4">Loading requirements…</p>}
              {!reqLoading && filtered.length === 0 && (
                <div className="p-6 rounded-xl border border-dashed border-[#222222] text-center">
                  <ListChecks className="w-6 h-6 text-zinc-600 mx-auto mb-2" />
                  <p className="text-sm text-zinc-500">
                    {requirements.length === 0
                      ? 'No requirements yet — add one, or promote a functional point from the PRD above.'
                      : 'No requirements match the current filter.'}
                  </p>
                </div>
              )}
              {filtered.map((r) => {
                const done = (r.acceptanceCriteria || []).filter((c) => c.done).length;
                const total = (r.acceptanceCriteria || []).length;
                const sm = STATUS_META[r.status] || STATUS_META.DRAFT;
                return (
                  <button
                    key={r.id}
                    onClick={() => setSelectedId(r.id === selectedId ? null : r.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                      selectedId === r.id
                        ? 'bg-[#101010] border-violet-500/40'
                        : 'bg-[#0a0a0a] border-[#1a1a1a] hover:border-[#333333]'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono font-bold text-zinc-400 bg-[#161616] border border-[#262626] rounded px-1.5 py-0.5">
                        {r.identifier}
                      </span>
                      <p className="text-sm font-semibold text-zinc-100 truncate flex-1">{r.title}</p>
                      <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border ${PRIORITY_CLS[r.priority] || PRIORITY_CLS.MEDIUM}`}>
                        {r.priority}
                      </span>
                      <span className={`text-[9px] font-mono uppercase px-1.5 py-0.5 rounded border ${sm.cls}`}>
                        {sm.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 mt-2">
                      {total > 0 ? (
                        <div className="flex items-center gap-2 flex-1">
                          <div className="h-1 rounded-full bg-[#1e1e1e] flex-1 max-w-[140px] overflow-hidden">
                            <div
                              className="h-full bg-emerald-400/80 transition-all"
                              style={{ width: `${(done / total) * 100}%` }}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-zinc-500">
                            {done}/{total} fulfilled
                          </span>
                        </div>
                      ) : (
                        <span className="flex-1" />
                      )}
                      {r._count && (r._count.decisions > 0 || r._count.changeRequests > 0) && (
                        <span className="text-[10px] font-mono text-zinc-500 flex items-center gap-2">
                          {r._count.decisions > 0 && (
                            <span className="flex items-center gap-1">
                              <Scale className="w-3 h-3" /> {r._count.decisions}
                            </span>
                          )}
                          {r._count.changeRequests > 0 && (
                            <span className="flex items-center gap-1">
                              <GitPullRequest className="w-3 h-3" /> {r._count.changeRequests}
                            </span>
                          )}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Detail inspector: fulfilment details */}
          {selected && (
            <div className="flex-1 min-w-0 p-4 rounded-xl bg-[#0a0a0a] border border-[#1a1a1a] space-y-4 sticky top-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono font-bold text-zinc-300 bg-[#161616] border border-[#262626] rounded px-2 py-0.5">
                  {selected.identifier}
                </span>
                <span className={`text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${STATUS_META[selected.status]?.cls}`}>
                  {STATUS_META[selected.status]?.label}
                </span>
                <span className={`ml-auto text-[10px] font-mono uppercase px-2 py-0.5 rounded border ${PRIORITY_CLS[selected.priority] || PRIORITY_CLS.MEDIUM}`}>
                  {selected.priority}
                </span>
              </div>

              <div>
                <h3 className="text-base font-bold text-white">{selected.title}</h3>
                <p className="text-xs text-zinc-400 mt-1.5 leading-relaxed whitespace-pre-wrap">
                  {selected.description}
                </p>
              </div>

              {/* Workflow */}
              <div className="flex items-center gap-2">
                {NEXT_STATUS[selected.status] && (
                  <button
                    onClick={() => advanceStatus(selected)}
                    disabled={busy}
                    className="px-3 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-white text-xs font-bold transition-colors"
                  >
                    {NEXT_STATUS[selected.status].label}
                  </button>
                )}
                {selected.status === 'IMPLEMENTED' && (
                  <span className="flex items-center gap-1.5 text-xs text-emerald-300">
                    <CheckCircle2 className="w-4 h-4" /> Requirement complete
                  </span>
                )}
                <button
                  onClick={() => handleDelete(selected)}
                  disabled={busy}
                  className="ml-auto p-1.5 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                  title="Delete requirement"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Acceptance criteria — fulfilment checklist */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider">
                    Fulfilment — acceptance criteria
                  </span>
                  {detailCriteria.length > 0 && (
                    <span className="text-[10px] font-mono text-zinc-500">
                      {doneCount}/{detailCriteria.length}
                    </span>
                  )}
                </div>
                {detailCriteria.length === 0 ? (
                  <p className="text-xs text-zinc-600">No acceptance criteria defined.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {detailCriteria.map((c, i) => (
                      <li key={i}>
                        <button
                          onClick={() => toggleCriterion(selected, i)}
                          disabled={busy}
                          className="w-full flex items-start gap-2 px-2.5 py-2 rounded-lg bg-[#101010] border border-[#1e1e1e] hover:border-[#333333] text-left transition-colors"
                        >
                          {c.done ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-zinc-600 shrink-0 mt-0.5" />
                          )}
                          <span
                            className={`text-xs leading-snug ${c.done ? 'text-zinc-500 line-through' : 'text-zinc-200'}`}
                          >
                            {c.text}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Linked fulfilment evidence: decisions & change requests */}
              {detail && (
                <div className="space-y-3 pt-1 border-t border-[#1a1a1a]">
                  <div>
                    <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                      <Scale className="w-3.5 h-3.5 text-zinc-500" /> Linked decisions
                    </span>
                    {detail.decisions?.length ? (
                      <ul className="mt-2 space-y-1">
                        {detail.decisions.map((d: any) => (
                          <li key={d.id} className="flex items-center gap-2 text-xs text-zinc-300 bg-[#101010] border border-[#1e1e1e] rounded-lg px-2.5 py-1.5">
                            <span className="font-mono text-[10px] text-zinc-500 shrink-0">{d.identifier}</span>
                            <span className="truncate flex-1">{d.title}</span>
                            <span className="text-[9px] font-mono uppercase text-amber-300 shrink-0">{d.status}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-zinc-600 mt-1.5">None recorded yet.</p>
                    )}
                  </div>
                  <div>
                    <span className="text-xs font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                      <GitPullRequest className="w-3.5 h-3.5 text-zinc-500" /> Linked change requests
                    </span>
                    {detail.changeRequests?.length ? (
                      <ul className="mt-2 space-y-1">
                        {detail.changeRequests.map((cr: any) => (
                          <li key={cr.id} className="flex items-center gap-2 text-xs text-zinc-300 bg-[#101010] border border-[#1e1e1e] rounded-lg px-2.5 py-1.5">
                            <span className="font-mono text-[10px] text-zinc-500 shrink-0">{cr.identifier}</span>
                            <span className="truncate flex-1">{cr.title}</span>
                            <span className="text-[9px] font-mono uppercase text-sky-300 shrink-0">{cr.status}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-zinc-600 mt-1.5">None recorded yet.</p>
                    )}
                  </div>
                  {selected.createdBy && (
                    <p className="text-[10px] text-zinc-600">
                      By {selected.createdBy.displayName} · {relativeTime(selected.createdAt)}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* ── Create requirement modal ───────────────────────────────────────── */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e0e0e] border border-[#2c2c2c] rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">New Requirement</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-zinc-500 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            {submitError && (
              <div className="p-2.5 rounded bg-rose-950/40 border border-rose-800 text-xs text-rose-300">
                {submitError}
              </div>
            )}
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Title</label>
                <input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Session-based authentication"
                  autoFocus
                  required
                  className="w-full bg-[#161616] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white outline-none focus:border-zinc-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Description</label>
                <textarea
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="What must be true for this requirement to be met?"
                  rows={3}
                  required
                  className="w-full bg-[#161616] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white outline-none focus:border-zinc-400 resize-none"
                />
              </div>
              <div className="flex items-center gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1">Priority</label>
                  <select
                    value={newPriority}
                    onChange={(e) => setNewPriority(e.target.value)}
                    className="bg-[#161616] border border-[#262626] rounded-lg px-2.5 py-1.5 text-sm text-white outline-none focus:border-zinc-400"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="CRITICAL">Critical</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Acceptance criteria <span className="text-zinc-600 font-normal">(one per line)</span>
                </label>
                <textarea
                  value={newCriteria}
                  onChange={(e) => setNewCriteria(e.target.value)}
                  placeholder={'Renders on all supported breakpoints\nError states show recovery actions'}
                  rows={3}
                  className="w-full bg-[#161616] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white outline-none focus:border-zinc-400 resize-none"
                />
              </div>
              <div className="flex items-center justify-end space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white border border-[#222222] hover:bg-[#181818] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newTitle.trim() || !newDesc.trim() || isSubmitting}
                  className="px-4 py-1.5 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {isSubmitting ? 'Creating…' : 'Create Requirement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
