'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  GitBranch,
  GitCommitHorizontal,
  GitPullRequest,
  PenTool,
  Plus,
  X,
  ExternalLink,
  FileText,
  ListChecks,
  ArrowRight,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';
import { useWorkspaceStore } from '../../lib/store';
import { api } from '../../lib/api';
import LoadingBuffer from '../ui/LoadingBuffer';
import { relativeTime } from '../../lib/canvas-store';

interface RepoInfo {
  owner: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  htmlUrl: string;
}

interface RequirementItem {
  id: string;
  identifier: string;
  title: string;
  description: string;
  priority: string;
  status: string;
  changeState?: string;
  acceptanceCriteria?: Array<{ text: string; done: boolean; completedAt?: string | null }>;
  createdAt: string;
  createdBy?: { id: string; displayName: string; avatarUrl?: string | null };
}

const STATUS_META: Record<string, { label: string; badge: string; dot: string }> = {
  DRAFT: { label: 'Draft', badge: 'bg-zinc-500/15 text-zinc-300 border-zinc-500/30', dot: 'bg-zinc-400' },
  REVIEW_REQUIRED: { label: 'In Review', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30', dot: 'bg-amber-400' },
  APPROVED: { label: 'Approved', badge: 'bg-sky-500/15 text-sky-300 border-sky-500/30', dot: 'bg-sky-400' },
  IMPLEMENTED: { label: 'Implemented', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30', dot: 'bg-emerald-400' },
  DEPRECATED: { label: 'Deprecated', badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30', dot: 'bg-rose-400' },
};

const PRIORITY_META: Record<string, { label: string; cls: string }> = {
  LOW: { label: 'Low', cls: 'text-zinc-400 bg-zinc-500/10 border-zinc-500/30' },
  MEDIUM: { label: 'Med', cls: 'text-sky-300 bg-sky-500/10 border-sky-500/30' },
  HIGH: { label: 'High', cls: 'text-amber-300 bg-amber-500/10 border-amber-500/30' },
  CRITICAL: { label: 'Crit', cls: 'text-rose-300 bg-rose-500/10 border-rose-500/30' },
};

export default function OverviewView() {
  const { activeBand, setActiveTab } = useWorkspaceStore();
  const bandId = activeBand?.id;

  const [repo, setRepo] = useState<RepoInfo | null>(null);
  const [prdVersions, setPrdVersions] = useState<any[]>([]);
  const [prdError, setPrdError] = useState<string | null>(null);
  const [requirements, setRequirements] = useState<RequirementItem[]>([]);
  const [reqFilter, setReqFilter] = useState<string>('ALL');
  const [commits, setCommits] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [pulls, setPulls] = useState<any[]>([]);
  const [gitLoading, setGitLoading] = useState(true);

  // Connect-repository modal
  const [connectOpen, setConnectOpen] = useState(false);
  const [owner, setOwner] = useState('');
  const [repoName, setRepoName] = useState('');
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!bandId) {
      setRepo(null);
      setCommits([]);
      setBranches([]);
      setPulls([]);
      setPrdVersions([]);
      setRequirements([]);
      return;
    }
    setRepo(null);
    setCommits([]);
    setBranches([]);
    setPulls([]);
    setGitLoading(true);

    const [repoRes, prdRes, reqRes] = await Promise.all([
      api.get<RepoInfo>(`/github/bands/${bandId}/repository`).catch(() => null),
      api.get<any[]>(`/bands/${bandId}/prd/versions`).catch(() => null),
      api.get<RequirementItem[]>(`/bands/${bandId}/requirements`).catch(() => []),
    ]);

    setRepo(repoRes);
    setRequirements(Array.isArray(reqRes) ? reqRes : []);

    if (prdRes && prdRes.length > 0) {
      setPrdVersions(prdRes);
      setPrdError(null);
    } else {
      setPrdVersions([]);
      setPrdError('No PRD versions yet — save a version from Product Requirements.');
    }

    if (repoRes) {
      const [c, b, p] = await Promise.all([
        api.get(`/github/bands/${bandId}/commits?limit=12`).catch(() => []),
        api.get(`/github/bands/${bandId}/branches`).catch(() => []),
        api.get(`/github/bands/${bandId}/pulls?state=open`).catch(() => []),
      ]);
      setCommits(c || []);
      setBranches(b || []);
      setPulls(p || []);
    }
    setGitLoading(false);
  }, [bandId]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    if (!bandId || !owner.trim() || !repoName.trim() || connecting) return;
    setConnecting(true);
    setConnectError(null);
    try {
      await api.post(`/github/bands/${bandId}/repository`, {
        owner: owner.trim(),
        repo: repoName.trim(),
      });
      setConnectOpen(false);
      setOwner('');
      setRepoName('');
      await loadAll();
    } catch (err: any) {
      setConnectError(err.message || 'Could not connect the repository.');
    } finally {
      setConnecting(false);
    }
  }

  const defaultBranch = repo?.defaultBranch;

  // Filtered requirements
  const filteredRequirements = useMemo(() => {
    if (reqFilter === 'ALL') return requirements;
    return requirements.filter((r) => r.status === reqFilter);
  }, [requirements, reqFilter]);

  const reqCounts = useMemo(() => {
    return {
      ALL: requirements.length,
      APPROVED: requirements.filter((r) => r.status === 'APPROVED').length,
      REVIEW_REQUIRED: requirements.filter((r) => r.status === 'REVIEW_REQUIRED').length,
      IMPLEMENTED: requirements.filter((r) => r.status === 'IMPLEMENTED').length,
      DRAFT: requirements.filter((r) => r.status === 'DRAFT').length,
    };
  }, [requirements]);

  if (gitLoading) {
    return (
      <LoadingBuffer
        fullScreen={false}
        label="Loading project overview…"
        sublabel="Fetching repository, PRD versions & requirements"
        progress={65}
      />
    );
  }

  return (
    <div className="flex-1 p-6 overflow-y-auto bg-[#000000] space-y-6 select-none">
      {/* ── 1. Band title & description (left-aligned) ─────────────────────── */}
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight text-left">
          {activeBand?.name || 'Workspace'}
        </h1>
        <p className="text-sm text-zinc-400 max-w-2xl mt-1.5 leading-relaxed text-left">
          {activeBand?.description || 'No description yet.'}
        </p>
      </div>

      {/* ── 2. Actions ─────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2.5">
        {repo ? (
          <a
            href={repo.htmlUrl}
            target="_blank"
            rel="noreferrer"
            className="px-4 py-2 rounded-lg bg-[#86efac]/10 hover:bg-[#86efac]/20 border border-[#86efac]/30 text-[#bbf7d0] text-xs font-bold shadow-sm flex items-center space-x-2 transition-all"
          >
            <GitBranch className="w-4 h-4 text-[#86efac]" />
            <span className="max-w-[280px] truncate">{repo.fullName}</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </a>
        ) : (
          <button
            onClick={() => setConnectOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#86efac]/10 hover:bg-[#86efac]/20 border border-[#86efac]/30 text-[#bbf7d0] text-xs font-bold shadow-sm flex items-center space-x-2 transition-all"
          >
            <Plus className="w-4 h-4 text-[#86efac]" />
            <span>Connect GitHub repo</span>
          </button>
        )}
        <button
          onClick={() => setActiveTab('canvas')}
          className="px-4 py-2 rounded-lg bg-[#ddd6fe]/15 hover:bg-[#ddd6fe]/25 border border-[#ddd6fe]/40 text-[#ede9fe] text-xs font-bold shadow-sm flex items-center space-x-2 transition-all"
        >
          <PenTool className="w-4 h-4 text-[#ddd6fe]" />
          <span>Go to canvas</span>
        </button>
      </div>

      {/* ── 3. PRD version history row ─────────────────────────────────────── */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center space-x-2">
            <FileText className="w-3.5 h-3.5" />
            <span>PRD Version History</span>
          </h2>
          <button
            onClick={() => setActiveTab('prd')}
            className="text-xs text-[#bfdbfe] hover:text-white flex items-center space-x-1 transition-colors"
          >
            <span>Open PRD</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
        {prdError ? (
          <div className="p-5 rounded-xl border border-dashed border-[#222222] text-center">
            <p className="text-sm text-zinc-500">{prdError}</p>
          </div>
        ) : (
          <div className="flex gap-3 overflow-x-auto pb-1.5 no-scrollbar">
            {prdVersions.map((v) => (
              <div
                key={v.id}
                onClick={() => setActiveTab('prd')}
                className="min-w-[240px] max-w-[264px] shrink-0 p-3.5 rounded-xl bg-[#0a0a0a] border border-[#1f1f1f] hover:border-[#333333] transition-colors cursor-pointer group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono font-bold text-[#bfdbfe]">
                    v{v.versionNumber}
                  </span>
                  <span className="text-[10px] text-zinc-500">{relativeTime(v.createdAt)}</span>
                </div>
                <p className="text-sm font-semibold text-zinc-200 truncate mt-1.5 group-hover:text-white transition-colors">{v.title}</p>
                <p className="text-xs text-zinc-400 mt-1 leading-relaxed line-clamp-3 h-[3rem]">
                  {v.changeSummary || 'No change summary for this version.'}
                </p>
                <div className="flex items-center space-x-1.5 mt-2.5 text-[10px] text-zinc-500">
                  {v.createdBy?.avatarUrl ? (
                    <img
                      src={v.createdBy.avatarUrl}
                      alt=""
                      className="w-4 h-4 rounded-full border border-[#2a2a2a]"
                    />
                  ) : (
                    <span className="w-4 h-4 rounded-full bg-[#1c1c1c] flex items-center justify-center text-[8px] font-bold text-zinc-400">
                      {(v.createdBy?.displayName || '?')
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                  )}
                  <span className="truncate">{v.createdBy?.displayName || 'Unknown'}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ── 4. Features & Functional Requirements Tracker ────────────────── */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <h2 className="text-xs font-bold text-zinc-400 uppercase tracking-wider flex items-center space-x-2">
              <ListChecks className="w-3.5 h-3.5 text-violet-400" />
              <span>Features & Requirements ({requirements.length})</span>
            </h2>
          </div>

          {/* Status filter pills & PRD shortcut */}
          <div className="flex items-center space-x-2">
            <div className="flex items-center bg-[#0d0d0d] border border-[#1f1f1f] rounded-lg p-0.5 text-[11px]">
              {(['ALL', 'APPROVED', 'REVIEW_REQUIRED', 'IMPLEMENTED', 'DRAFT'] as const).map((key) => {
                const count = reqCounts[key] || 0;
                const label = key === 'ALL' ? 'All' : key === 'REVIEW_REQUIRED' ? 'In Review' : STATUS_META[key]?.label || key;
                const active = reqFilter === key;
                return (
                  <button
                    key={key}
                    onClick={() => setReqFilter(key)}
                    className={`px-2 py-1 rounded-md transition-colors font-medium flex items-center space-x-1 ${
                      active
                        ? 'bg-[#1e1e1e] text-white shadow-sm font-semibold'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <span>{label}</span>
                    <span className="text-[10px] text-zinc-500 font-mono">({count})</span>
                  </button>
                );
              })}
            </div>

            <button
              onClick={() => setActiveTab('prd')}
              className="px-3 py-1.5 rounded-lg bg-violet-500/15 hover:bg-violet-500/25 border border-violet-500/30 text-violet-200 text-xs font-semibold flex items-center space-x-1.5 transition-all"
            >
              <Plus className="w-3.5 h-3.5 text-violet-400" />
              <span>Add Feature</span>
            </button>
          </div>
        </div>

        {filteredRequirements.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-[#222222] text-center bg-[#070707]">
            <ListChecks className="w-5 h-5 text-zinc-600 mx-auto mb-2" />
            <p className="text-sm text-zinc-400 font-medium">
              {reqFilter === 'ALL'
                ? 'No functional features or requirements documented yet.'
                : `No requirements matching status "${reqFilter}".`}
            </p>
            <p className="text-xs text-zinc-600 mt-1">
              Define functional requirements (FR-xxx) in Product Requirements to track criteria and architecture alignment.
            </p>
            <button
              onClick={() => setActiveTab('prd')}
              className="mt-3.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white transition-colors inline-flex items-center space-x-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Create in PRD</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredRequirements.map((req) => {
              const statusMeta = STATUS_META[req.status] || STATUS_META.DRAFT;
              const prioMeta = PRIORITY_META[req.priority] || PRIORITY_META.MEDIUM;
              const criteria = req.acceptanceCriteria || [];
              const doneCount = criteria.filter((c) => c.done).length;
              const progressPct = criteria.length > 0 ? Math.round((doneCount / criteria.length) * 100) : 0;

              return (
                <div
                  key={req.id}
                  onClick={() => setActiveTab('prd')}
                  className="p-3.5 rounded-xl bg-[#0a0a0a] border border-[#1c1c1c] hover:border-[#333333] transition-all cursor-pointer group flex flex-col justify-between"
                >
                  <div>
                    {/* Header tags: Identifier, Priority, Status */}
                    <div className="flex items-center justify-between gap-1.5 mb-2">
                      <div className="flex items-center space-x-1.5 min-w-0">
                        <span className="text-[11px] font-mono font-bold text-violet-300 bg-violet-500/10 px-1.5 py-0.5 rounded border border-violet-500/20 shrink-0">
                          {req.identifier}
                        </span>
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border uppercase shrink-0 ${prioMeta.cls}`}>
                          {prioMeta.label}
                        </span>
                      </div>

                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border flex items-center space-x-1 shrink-0 ${statusMeta.badge}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                        <span>{statusMeta.label}</span>
                      </span>
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-sm font-semibold text-zinc-100 group-hover:text-white transition-colors line-clamp-1">
                      {req.title}
                    </h3>
                    <p className="text-xs text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                      {req.description || 'No detailed requirement description provided.'}
                    </p>
                  </div>

                  {/* Criteria completion bar & author */}
                  <div className="mt-3.5 pt-2.5 border-t border-[#171717] space-y-2">
                    {criteria.length > 0 ? (
                      <div>
                        <div className="flex items-center justify-between text-[10px] text-zinc-400 mb-1 font-mono">
                          <span>Criteria</span>
                          <span className={doneCount === criteria.length ? 'text-emerald-400 font-bold' : ''}>
                            {doneCount}/{criteria.length} done
                          </span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-[#1c1c1c] overflow-hidden">
                          <div
                            className={`h-full transition-all duration-300 rounded-full ${
                              progressPct === 100 ? 'bg-emerald-500' : 'bg-violet-500'
                            }`}
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center text-[10px] text-zinc-500">
                        <Clock className="w-3 h-3 mr-1 opacity-70" />
                        <span>No criteria specified</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between text-[10px] text-zinc-500 pt-0.5">
                      <div className="flex items-center space-x-1.5 truncate">
                        {req.createdBy?.avatarUrl ? (
                          <img src={req.createdBy.avatarUrl} alt="" className="w-3.5 h-3.5 rounded-full border border-[#2a2a2a]" />
                        ) : (
                          <span className="w-3.5 h-3.5 rounded-full bg-[#1c1c1c] flex items-center justify-center text-[7px] font-bold text-zinc-400">
                            {(req.createdBy?.displayName || '?').slice(0, 2).toUpperCase()}
                          </span>
                        )}
                        <span className="truncate">{req.createdBy?.displayName || 'Teammate'}</span>
                      </div>
                      <span className="font-mono text-zinc-600">{relativeTime(req.createdAt)}</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── 5. Git: commits / branches / pull requests ─────────────────────── */}
      {repo ? (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Commits */}
          <div className="p-4 rounded-xl bg-[#0a0a0a] border border-[#1a1a1a]">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2 mb-3">
              <GitCommitHorizontal className="w-4 h-4 text-zinc-300" />
              <span>Commits</span>
              <span className="ml-auto text-[10px] font-normal text-zinc-500">
                {defaultBranch ? `on ${defaultBranch}` : ''}
              </span>
            </h3>
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {gitLoading && <p className="text-xs text-zinc-500 py-4 text-center">Loading…</p>}
              {!gitLoading && commits.length === 0 && (
                <p className="text-xs text-zinc-500 py-4 text-center">No commits found</p>
              )}
              {commits.map((c) => (
                <a
                  key={c.sha}
                  href={c.htmlUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="block p-2.5 rounded-lg bg-[#101010] border border-[#1e1e1e] hover:border-[#333333] transition-colors"
                >
                  <p className="text-xs text-zinc-200 leading-snug line-clamp-2">
                    {c.message?.split('\n')[0]}
                  </p>
                  <div className="flex items-center space-x-2 mt-1.5 text-[10px] text-zinc-500 font-mono">
                    <span className="text-zinc-400">{c.authorName}</span>
                    <span>{c.sha?.slice(0, 7)}</span>
                    <span className="ml-auto">{relativeTime(c.committedAt)}</span>
                  </div>
                </a>
              ))}
            </div>
          </div>

          {/* Branches */}
          <div className="p-4 rounded-xl bg-[#0a0a0a] border border-[#1a1a1a]">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2 mb-3">
              <GitBranch className="w-4 h-4 text-zinc-300" />
              <span>Branches</span>
              <span className="ml-auto text-[10px] font-normal text-zinc-500">
                {branches.length}
              </span>
            </h3>
            <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
              {gitLoading && <p className="text-xs text-zinc-500 py-4 text-center">Loading…</p>}
              {!gitLoading && branches.length === 0 && (
                <p className="text-xs text-zinc-500 py-4 text-center">No branches found</p>
              )}
              {branches.map((b: any) => (
                <div
                  key={b.name}
                  className="flex items-center space-x-2 px-2.5 py-2 rounded-lg bg-[#101010] border border-[#1e1e1e]"
                >
                  <GitBranch className="w-3 h-3 text-zinc-500 shrink-0" />
                  <span className="text-xs text-zinc-200 font-mono truncate">{b.name}</span>
                  {b.name === defaultBranch && (
                    <span className="ml-auto text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#86efac]/10 text-[#86efac] border border-[#86efac]/30 shrink-0">
                      default
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Pull requests */}
          <div className="p-4 rounded-xl bg-[#0a0a0a] border border-[#1a1a1a]">
            <h3 className="text-sm font-bold text-white flex items-center space-x-2 mb-3">
              <GitPullRequest className="w-4 h-4 text-zinc-300" />
              <span>Pull Requests</span>
              <span className="ml-auto text-[10px] font-normal text-zinc-500">open</span>
            </h3>
            <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
              {gitLoading && <p className="text-xs text-zinc-500 py-4 text-center">Loading…</p>}
              {!gitLoading && pulls.length === 0 && (
                <p className="text-xs text-zinc-500 py-4 text-center">No open pull requests</p>
              )}
              {pulls.map((pr: any) => (
                <a
                  key={pr.number}
                  href={pr.html_url}
                  target="_blank"
                  rel="noreferrer"
                  className="block p-2.5 rounded-lg bg-[#101010] border border-[#1e1e1e] hover:border-[#333333] transition-colors"
                >
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-mono text-[#86efac] shrink-0">
                      #{pr.number}
                    </span>
                    <p className="text-xs text-zinc-200 truncate">{pr.title}</p>
                    {pr.draft && (
                      <span className="ml-auto text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-[#262626] text-zinc-400 shrink-0">
                        draft
                      </span>
                    )}
                  </div>
                  <div className="flex items-center space-x-2 mt-1.5 text-[10px] text-zinc-500">
                    {pr.user?.avatar_url ? (
                      <img src={pr.user.avatar_url} alt="" className="w-3.5 h-3.5 rounded-full" />
                    ) : null}
                    <span className="truncate">{pr.user?.login}</span>
                    <span className="ml-auto">{relativeTime(pr.updated_at)}</span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>
      ) : (
        <section className="p-5 rounded-xl border border-dashed border-[#222222] text-center">
          <GitBranch className="w-6 h-6 text-zinc-600 mx-auto mb-2" />
          <p className="text-sm text-zinc-500">
            No GitHub repository connected — commits, branches, and pull requests will appear
            here.
          </p>
        </section>
      )}

      {/* ── Connect repository modal ───────────────────────────────────────── */}
      {connectOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e0e0e] border border-[#2c2c2c] rounded-2xl max-w-sm w-full p-5 space-y-4 shadow-2xl animate-fade-in">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Connect GitHub repo</h3>
              <button
                onClick={() => setConnectOpen(false)}
                className="text-zinc-500 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-500 leading-relaxed">
              Enter the owner and repository name of the GitHub project this Band builds.
            </p>
            {connectError && (
              <div className="p-2.5 rounded bg-rose-950/40 border border-rose-800 text-xs text-rose-300">
                {connectError}
              </div>
            )}
            <form onSubmit={handleConnect} className="space-y-3">
              <input
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="owner (e.g. my-org)"
                autoFocus
                required
                className="w-full bg-[#161616] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white outline-none focus:border-zinc-400"
              />
              <input
                value={repoName}
                onChange={(e) => setRepoName(e.target.value)}
                placeholder="repository (e.g. friday-app)"
                required
                className="w-full bg-[#161616] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white outline-none focus:border-zinc-400"
              />
              <div className="flex items-center justify-end space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConnectOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-zinc-300 hover:text-white border border-[#222222] hover:bg-[#181818] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!owner.trim() || !repoName.trim() || connecting}
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold disabled:opacity-50"
                >
                  {connecting ? 'Connecting…' : 'Connect'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
