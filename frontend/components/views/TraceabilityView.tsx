'use client';

import React, { useState, useEffect } from 'react';
import {
  GitBranch,
  ArrowRight,
  FileText,
  Network,
  Code2,
  MessageSquare,
  GitCommit,
} from 'lucide-react';
import { useWorkspaceStore } from '../../lib/store';
import { api } from '../../lib/api';

const artifactIcons: Record<string, React.ReactNode> = {
  PRD: <FileText className="w-4 h-4 text-zinc-300" />,
  ARCHITECTURE: <Network className="w-4 h-4 text-zinc-300" />,
  CODE: <Code2 className="w-4 h-4 text-zinc-300" />,
  DISCUSSION: <MessageSquare className="w-4 h-4 text-zinc-300" />,
  COMMIT: <GitCommit className="w-4 h-4 text-zinc-300" />,
};

export default function TraceabilityView() {
  const { activeBand } = useWorkspaceStore();
  const [summary, setSummary] = useState<any | null>(null);
  const [relationships, setRelationships] = useState<any[]>([]);

  useEffect(() => {
    if (!activeBand) return;
    loadTraceability();
  }, [activeBand]);

  async function loadTraceability() {
    if (!activeBand) return;
    try {
      const data = await api.get(`/bands/${activeBand.id}/memory/summary`);
      setSummary(data);
      setRelationships(data.relationships || []);
    } catch (err) {
      console.error('Failed to load traceability', err);
    }
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-[#000000] overflow-y-auto p-6 space-y-6 select-none font-inconsolata">
      {/* Header Banner */}
      <div className="p-5 rounded-xl bg-[#0c0c0c] border border-[#1a1a1a] shadow-sm flex items-center justify-between">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono uppercase tracking-wider text-zinc-400 mb-1">
            <GitBranch className="w-4 h-4" />
            <span>Project Memory & Traceability Chain</span>
          </div>
          <h2 className="text-xl font-bold text-white">Full Traceability Graph</h2>
          <p className="text-sm text-zinc-400 mt-1 max-w-xl">
            Every code change traces back to an architectural component, and every architectural
            component satisfies a documented PRD requirement.
          </p>
        </div>
      </div>

      {/* Traceability Flow Diagram */}
      <div className="p-6 rounded-2xl bg-[#0a0a0a] border border-[#1a1a1a]">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-4">
          Core Traceability Chain
        </h3>

        <div className="flex items-center justify-between p-4 rounded-xl bg-[#121212] border border-[#202020] overflow-x-auto">
          {/* Step 1: PRD */}
          <div className="flex flex-col items-center p-3 rounded-lg bg-[#181818] border border-[#282828] w-44 text-center shrink-0">
            <div className="w-10 h-10 rounded-full bg-[#222222] flex items-center justify-center mb-2 border border-[#333333]">
              <FileText className="w-5 h-5 text-zinc-200" />
            </div>
            <span className="text-sm font-bold text-white">1. Requirement</span>
            <span className="text-xs text-zinc-400 mt-0.5">PRD Spec Verified</span>
          </div>

          <ArrowRight className="w-5 h-5 text-zinc-600 shrink-0 mx-2" />

          {/* Step 2: Architecture */}
          <div className="flex flex-col items-center p-3 rounded-lg bg-[#181818] border border-[#282828] w-44 text-center shrink-0">
            <div className="w-10 h-10 rounded-full bg-[#222222] flex items-center justify-center mb-2 border border-[#333333]">
              <Network className="w-5 h-5 text-zinc-200" />
            </div>
            <span className="text-sm font-bold text-white">2. Architecture</span>
            <span className="text-xs text-zinc-400 mt-0.5">Approved Baseline</span>
          </div>

          <ArrowRight className="w-5 h-5 text-zinc-600 shrink-0 mx-2" />

          {/* Step 3: Code */}
          <div className="flex flex-col items-center p-3 rounded-lg bg-[#181818] border border-[#282828] w-44 text-center shrink-0">
            <div className="w-10 h-10 rounded-full bg-[#222222] flex items-center justify-center mb-2 border border-[#333333]">
              <Code2 className="w-5 h-5 text-zinc-200" />
            </div>
            <span className="text-sm font-bold text-white">3. Implementation</span>
            <span className="text-xs text-zinc-400 mt-0.5">Anchored Code</span>
          </div>

          <ArrowRight className="w-5 h-5 text-zinc-600 shrink-0 mx-2" />

          {/* Step 4: Discussion / Review */}
          <div className="flex flex-col items-center p-3 rounded-lg bg-[#181818] border border-[#282828] w-44 text-center shrink-0">
            <div className="w-10 h-10 rounded-full bg-[#222222] flex items-center justify-center mb-2 border border-[#333333]">
              <MessageSquare className="w-5 h-5 text-zinc-200" />
            </div>
            <span className="text-sm font-bold text-white">4. Review Gate</span>
            <span className="text-xs text-zinc-400 mt-0.5">Concerns Verified</span>
          </div>

          <ArrowRight className="w-5 h-5 text-zinc-600 shrink-0 mx-2" />

          {/* Step 5: Git Commit */}
          <div className="flex flex-col items-center p-3 rounded-lg bg-[#181818] border border-[#282828] w-44 text-center shrink-0">
            <div className="w-10 h-10 rounded-full bg-[#222222] flex items-center justify-center mb-2 border border-[#333333]">
              <GitCommit className="w-5 h-5 text-zinc-200" />
            </div>
            <span className="text-sm font-bold text-white">5. Git Commit</span>
            <span className="text-xs text-zinc-400 mt-0.5">Merged to Main</span>
          </div>
        </div>
      </div>

      {/* Linked Artifacts List */}
      <div className="p-5 rounded-2xl bg-[#0a0a0a] border border-[#1a1a1a]">
        <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-400 mb-3">
          Active Traceability Links
        </h3>

        <div className="space-y-2">
          {relationships.map((rel) => (
            <div
              key={rel.id}
              className="p-3 rounded-lg bg-[#121212] border border-[#202020] flex items-center justify-between text-sm text-zinc-300"
            >
              <div className="flex items-center space-x-3">
                <span className="flex items-center space-x-1 font-mono text-zinc-200 font-bold">
                  {artifactIcons[rel.fromType]}
                  <span>{rel.fromType}</span>
                </span>
                <span className="text-zinc-500">→</span>
                <span className="font-mono text-emerald-400 font-semibold">{rel.relationshipType}</span>
                <span className="text-zinc-500">→</span>
                <span className="flex items-center space-x-1 font-mono text-zinc-200 font-bold">
                  {artifactIcons[rel.toType]}
                  <span>{rel.toType}</span>
                </span>
              </div>
              <span className="text-xs text-zinc-500 font-mono">
                {new Date(rel.createdAt).toLocaleDateString()}
              </span>
            </div>
          ))}

          {relationships.length === 0 && (
            <div className="text-center py-6 text-zinc-500 text-sm">
              Initial links automatically registered upon PRD and Architecture creation
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
