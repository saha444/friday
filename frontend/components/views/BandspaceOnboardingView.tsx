'use client';

import React, { useState } from 'react';
import { Plus, KeyRound, ArrowRight, Layers, Loader2, Sparkles } from 'lucide-react';
import { useWorkspaceStore } from '../../lib/store';
import { api } from '../../lib/api';

export default function BandspaceOnboardingView() {
  const { user, bands, setBands, setActiveBand, setActiveTab, setIsHomeView } =
    useWorkspaceStore();

  const [mode, setMode] = useState<'browse' | 'create' | 'join'>(
    bands.length === 0 ? 'create' : 'browse',
  );
  const [bandName, setBandName] = useState('');
  const [bandDesc, setBandDesc] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!bandName.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const created = await api.post('/bands', {
        name: bandName.trim(),
        description: bandDesc.trim() || undefined,
      });
      const updated = await api.get('/bands/my');
      setBands(updated || []);
      setActiveBand(created);
      setActiveTab('canvas');
      setIsHomeView(false);
    } catch (err: any) {
      setError(err?.message || 'Could not create band');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const joined = await api.post('/bands/join', {
        joinCode: joinCode.trim().toUpperCase(),
      });
      const updated = await api.get('/bands/my');
      setBands(updated || []);
      const target =
        (updated || []).find((b: any) => b.id === joined?.bandId || b.id === joined?.id) ||
        updated?.[0];
      if (target) {
        setActiveBand(target);
        setActiveTab('canvas');
        setIsHomeView(false);
      }
    } catch (err: any) {
      setError(err?.message || 'Invalid join code');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex-1 h-full bg-[#000000] text-zinc-200 overflow-y-auto">
      <div className="max-w-5xl mx-auto px-6 py-12 space-y-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#1c1c1c] pb-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-500/10 border border-violet-500/25 text-[11px] font-mono text-violet-300">
              <Sparkles className="w-3 h-3" />
              <span>Bandspace</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Welcome{user?.displayName ? `, ${user.displayName.split(' ')[0]}` : ''}
            </h1>
            <p className="text-sm text-zinc-400">
              {bands.length === 0
                ? 'Create your first Band or join your team with an invite code to start collaborating.'
                : 'Select a Band to open its workspace, or create / join a new one.'}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode(mode === 'create' ? 'browse' : 'create');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Create Band</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setError(null);
                setMode(mode === 'join' ? 'browse' : 'join');
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#141414] hover:bg-[#1e1e1e] border border-[#2a2a2a] text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Join with Code</span>
            </button>
          </div>
        </div>

        {/* Existing Bands Grid */}
        {bands.length > 0 && (
          <div className="space-y-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-zinc-500">
              Your Bands ({bands.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {bands.map((band) => (
                <button
                  key={band.id}
                  type="button"
                  onClick={() => {
                    setActiveBand(band);
                    setActiveTab('canvas');
                    setIsHomeView(false);
                  }}
                  className="group text-left p-5 rounded-xl bg-[#0c0c0c] hover:bg-[#121212] border border-[#222222] hover:border-violet-500/40 transition-all flex flex-col justify-between gap-4 cursor-pointer"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-9 h-9 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300 font-bold text-sm">
                        {band.name.slice(0, 2).toUpperCase()}
                      </div>
                      {band.role && (
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#181818] border border-[#2a2a2a] text-zinc-400">
                          {band.role}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-white group-hover:text-violet-200 transition-colors truncate">
                      {band.name}
                    </h3>
                    <p className="text-xs text-zinc-400 line-clamp-2 min-h-[2rem]">
                      {band.description || 'Collaborative product & architecture workspace.'}
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-[#1a1a1a] text-xs">
                    <span className="font-mono text-[11px] text-zinc-500">
                      Code: {band.joinCode}
                    </span>
                    <span className="inline-flex items-center gap-1 text-violet-300 font-semibold group-hover:translate-x-0.5 transition-transform">
                      Open <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Create / Join Panels */}
        {(mode === 'create' || mode === 'join' || bands.length === 0) && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Create Band Card */}
            <form
              onSubmit={handleCreate}
              className={`p-6 rounded-2xl border bg-[#0b0b0b] space-y-4 transition-colors ${
                mode === 'create' ? 'border-violet-500/50' : 'border-[#222222]'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-lg bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300">
                  <Layers className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Create a New Band</h3>
                  <p className="text-xs text-zinc-500">
                    Start a fresh product canvas, PRD, and architecture space.
                  </p>
                </div>
              </div>

              {error && mode === 'create' && (
                <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/60 text-xs text-rose-300">
                  {error}
                </div>
              )}

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Band Name
                  </label>
                  <input
                    type="text"
                    value={bandName}
                    onFocus={() => setMode('create')}
                    onChange={(e) => setBandName(e.target.value)}
                    placeholder="e.g. Acme Mobile App"
                    className="w-full px-3 py-2 rounded-lg bg-[#141414] border border-[#2a2a2a] focus:border-violet-500/60 text-sm text-white outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Description <span className="text-zinc-600">(optional)</span>
                  </label>
                  <input
                    type="text"
                    value={bandDesc}
                    onFocus={() => setMode('create')}
                    onChange={(e) => setBandDesc(e.target.value)}
                    placeholder="What are you building together?"
                    className="w-full px-3 py-2 rounded-lg bg-[#141414] border border-[#2a2a2a] focus:border-violet-500/60 text-sm text-white outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !bandName.trim()}
                className="w-full py-2.5 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submitting && mode === 'create' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Creating Band…
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" /> Create & Open Band
                  </>
                )}
              </button>
            </form>

            {/* Join Band Card */}
            <form
              onSubmit={handleJoin}
              className={`p-6 rounded-2xl border bg-[#0b0b0b] space-y-4 flex flex-col justify-between transition-colors ${
                mode === 'join' ? 'border-violet-500/50' : 'border-[#222222]'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-lg bg-zinc-800/70 border border-zinc-700/60 flex items-center justify-center text-zinc-200">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">Join an Existing Band</h3>
                    <p className="text-xs text-zinc-500">
                      Enter the invite code shared by your teammate.
                    </p>
                  </div>
                </div>

                {error && mode === 'join' && (
                  <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-800/60 text-xs text-rose-300">
                    {error}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">
                    Band Join Code
                  </label>
                  <input
                    type="text"
                    value={joinCode}
                    onFocus={() => setMode('join')}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="e.g. FRI-8X2K"
                    className="w-full px-3 py-2 rounded-lg bg-[#141414] border border-[#2a2a2a] focus:border-violet-500/60 text-sm text-white font-mono uppercase tracking-wider outline-none"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || !joinCode.trim()}
                className="w-full py-2.5 rounded-lg bg-[#181818] hover:bg-[#222222] border border-[#2e2e2e] disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {submitting && mode === 'join' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" /> Joining Band…
                  </>
                ) : (
                  <>
                    <ArrowRight className="w-3.5 h-3.5" /> Join Band
                  </>
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
