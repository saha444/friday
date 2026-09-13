'use client';

import React, { useState } from 'react';
import { Plus, KeyRound, X } from 'lucide-react';
import { useWorkspaceStore } from '../../lib/store';
import { api } from '../../lib/api';

export default function HomeView() {
  const { user, bands, setBands, setActiveBand, setIsHomeView } = useWorkspaceStore();

  // Create / join modals
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [newBandName, setNewBandName] = useState('');
  const [newBandDesc, setNewBandDesc] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function openBand(id: string) {
    const band = bands.find((b) => b.id === id);
    if (!band) return;
    setActiveBand(band);
    setIsHomeView(false);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newBandName.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      const band = await api.post('/bands', {
        name: newBandName.trim(),
        description: newBandDesc.trim() || undefined,
      });
      setBands([...bands, band]);
      setIsCreateOpen(false);
      setNewBandName('');
      setNewBandDesc('');
      setActiveBand(band);
      setIsHomeView(false);
    } catch (err: any) {
      setError(err.message || 'Could not create the band.');
    } finally {
      setLoading(false);
    }
  }

  async function handleJoin(e: React.FormEvent) {
    e.preventDefault();
    if (!joinCode.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      await api.post('/bands/join', { joinCode: joinCode.trim().toUpperCase() });
      const updated = await api.get('/bands/my');
      setBands(updated || []);
      setIsJoinOpen(false);
      setJoinCode('');
    } catch (err: any) {
      setError(err.message || 'Could not join the band.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex-1 h-full overflow-y-auto bg-[#000000] select-none">
      <div className="max-w-5xl mx-auto px-8 py-10">
        {/* Heading */}
        <div className="mb-8">
          <p className="text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1">
            {user ? `Welcome back, ${user.displayName}` : 'Friday'}
          </p>
          <h1 className="text-2xl font-bold text-white tracking-tight">Your Bands</h1>
        </div>

        {/* Band tiles */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {bands.map((b) => (
            <button
              key={b.id}
              onClick={() => openBand(b.id)}
              className="group p-5 rounded-2xl bg-[#0a0a0a] border border-[#1f1f1f] hover:border-[#3a3a3a] hover:bg-[#0e0e0e] transition-all text-left flex flex-col space-y-3 min-h-[148px]"
            >
              <div className="w-12 h-12 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center font-bold text-base text-[#C4B5FD] group-hover:scale-105 transition-transform">
                {b.name.substring(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">{b.name}</p>
                {b.role && (
                  <p className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mt-0.5">
                    {b.role}
                  </p>
                )}
              </div>
              <p className="text-xs text-zinc-500 leading-relaxed line-clamp-2 min-h-[2rem]">
                {b.description || 'No description yet.'}
              </p>
            </button>
          ))}

          {/* Create band tile */}
          <button
            onClick={() => setIsCreateOpen(true)}
            className="p-5 rounded-2xl border border-dashed border-[#2c2c2c] hover:border-violet-400/50 hover:bg-violet-500/5 transition-all flex flex-col items-center justify-center gap-2.5 min-h-[148px] text-zinc-500 hover:text-[#C4B5FD]"
          >
            <div className="w-12 h-12 rounded-xl border border-dashed border-[#333333] flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold">Create a Band</span>
          </button>

          {/* Join band tile */}
          <button
            onClick={() => setIsJoinOpen(true)}
            className="p-5 rounded-2xl border border-dashed border-[#2c2c2c] hover:border-violet-400/50 hover:bg-violet-500/5 transition-all flex flex-col items-center justify-center gap-2.5 min-h-[148px] text-zinc-500 hover:text-[#C4B5FD]"
          >
            <div className="w-12 h-12 rounded-xl border border-dashed border-[#333333] flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <span className="text-xs font-semibold">Join with code</span>
          </button>
        </div>

        {bands.length === 0 && (
          <p className="text-center text-sm text-zinc-600 mt-8">
            You are not part of any Band yet — create one or join with a code to start planning.
          </p>
        )}
      </div>

      {/* Create Band modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md p-6 rounded-2xl bg-[#0e0e0e] border border-[#262626] shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Create a Band</h3>
              <button onClick={() => setIsCreateOpen(false)} className="text-zinc-500 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">
              A Band is a dedicated project workspace — shared canvas, requirements, and code.
            </p>
            {error && (
              <div className="p-2.5 rounded bg-rose-950/40 border border-rose-800 text-xs text-rose-300">
                {error}
              </div>
            )}
            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Band Name</label>
                <input
                  type="text"
                  value={newBandName}
                  onChange={(e) => setNewBandName(e.target.value)}
                  placeholder="e.g. Phoenix Engine"
                  autoFocus
                  required
                  className="w-full bg-[#141414] border border-[#262626] rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-zinc-400"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">Description</label>
                <textarea
                  value={newBandDesc}
                  onChange={(e) => setNewBandDesc(e.target.value)}
                  placeholder="What is this project building?"
                  className="w-full bg-[#141414] border border-[#262626] rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-zinc-400 h-20 resize-none"
                />
              </div>
              <div className="flex items-center justify-end space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-sm text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !newBandName.trim()}
                  className="px-4 py-1.5 rounded-lg bg-neutral-100 hover:bg-white text-sm font-semibold text-black disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Creating…' : 'Create Band'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Join Band modal */}
      {isJoinOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm p-6 rounded-2xl bg-[#0e0e0e] border border-[#262626] shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Join a Band</h3>
              <button onClick={() => setIsJoinOpen(false)} className="text-zinc-500 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-sm text-zinc-400 leading-relaxed">
              Enter the join code shared by the Band lead.
            </p>
            {error && (
              <div className="p-2.5 rounded bg-rose-950/40 border border-rose-800 text-xs text-rose-300">
                {error}
              </div>
            )}
            <form onSubmit={handleJoin} className="space-y-3">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value)}
                placeholder="e.g. A0E3-SVY9"
                autoFocus
                required
                className="w-full bg-[#141414] border border-[#262626] rounded-lg px-3 py-2 text-base font-mono tracking-wider text-center text-white uppercase placeholder-zinc-600 focus:outline-none focus:border-zinc-400"
              />
              <div className="flex items-center justify-end space-x-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsJoinOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-sm text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading || !joinCode.trim()}
                  className="px-4 py-1.5 rounded-lg bg-neutral-100 hover:bg-white text-sm font-semibold text-black disabled:opacity-50 transition-colors"
                >
                  {loading ? 'Joining…' : 'Join Band'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
