'use client';

import React from 'react';
import {
  Search,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  ExternalLink,
  ChevronRight,
} from 'lucide-react';
import { useWorkspaceStore } from '../../lib/store';
import { useRealtimeCollaboration } from '../../lib/socket';

export default function BandTopBar() {
  const {
    activeBand,
    activeTab,
    activeFilePath,
    isLeftExplorerOpen,
    toggleLeftExplorer,
    isRightPanelOpen,
    toggleRightPanel,
  } = useWorkspaceStore();

  const { isConnected } = useRealtimeCollaboration();

  const tabStyles: Record<string, { label: string; badge: string }> = {
    overview: { label: 'PRODUCT OVERVIEW', badge: 'bg-[#a7f3d0]/10 text-[#a7f3d0] border-[#a7f3d0]/30' },
    prd: { label: 'PRODUCT REQUIREMENTS', badge: 'bg-[#bfdbfe]/10 text-[#bfdbfe] border-[#bfdbfe]/30' },
    stage: { label: 'STAGE CANVAS', badge: 'bg-[#fbcfe8]/10 text-[#fbcfe8] border-[#fbcfe8]/30' },
    architecture: { label: 'ARCHITECTURE', badge: 'bg-[#ddd6fe]/10 text-[#ddd6fe] border-[#ddd6fe]/30' },
    decisions: { label: 'DECISION LOGS', badge: 'bg-[#fef08a]/10 text-[#fef08a] border-[#fef08a]/30' },
    code: { label: activeFilePath ? activeFilePath.split('/').pop() || 'CODE EDITOR' : 'CODE EDITOR', badge: 'bg-[#cbd5e1]/10 text-[#cbd5e1] border-[#cbd5e1]/30' },
    tasks: { label: 'TASKLIST', badge: 'bg-[#fed7aa]/10 text-[#fed7aa] border-[#fed7aa]/30' },
    traceability: { label: 'GIT & TRACEABILITY', badge: 'bg-[#99f6e4]/10 text-[#99f6e4] border-[#99f6e4]/30' },
  };

  const clientPortalUrl = activeBand?.slug ? `/client/${activeBand.slug}` : '/client/friday-core';
  const currentTab = tabStyles[activeTab] || { label: activeTab, badge: 'bg-zinc-800 text-zinc-300 border-zinc-700' };

  return (
    <header className="h-11 border-b border-[#1a1a1a] bg-[#000000] px-3.5 flex items-center justify-between select-none z-20 shrink-0">
      {/* Left: Breadcrumbs & Explorer Toggle */}
      <div className="flex items-center space-x-2">
        <button
          onClick={toggleLeftExplorer}
          title={isLeftExplorerOpen ? 'Hide File Explorer' : 'Show File Explorer'}
          className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-[#181818] transition-colors"
        >
          {isLeftExplorerOpen ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
        </button>

        {/* IDE Breadcrumb Trail */}
        <div className="flex items-center space-x-2 text-sm text-zinc-400">
          <span className="text-zinc-200 font-semibold">{activeBand?.name || 'Workspace'}</span>
          <ChevronRight className="w-3.5 h-3.5 text-zinc-600" />
          <span className={`text-xs px-2 py-0.5 rounded-md font-semibold border ${currentTab.badge}`}>
            {currentTab.label}
          </span>
        </div>
      </div>

      {/* Center: IDE Search / Command Bar */}
      <div className="hidden md:flex items-center w-96 h-8 rounded-lg bg-[#0e0e0e] border border-[#222222] px-3 text-sm text-zinc-400 justify-between cursor-pointer hover:border-zinc-500 transition-colors">
        <div className="flex items-center space-x-2">
          <Search className="w-4 h-4 text-zinc-500" />
          <span className="text-xs text-zinc-400 truncate">Search commands, symbols, or files...</span>
        </div>
        <kbd className="text-xs font-mono bg-[#1c1c1c] text-zinc-300 px-1.5 py-0.5 rounded border border-[#2c2c2c]">
          ⌘K
        </kbd>
      </div>

      {/* Right Controls: Live Sync, Client Link, Right Panel Toggle */}
      <div className="flex items-center space-x-2.5">
        {/* Realtime Status */}
        <div
          className={`flex items-center space-x-1.5 px-2.5 py-1 rounded-full text-xs font-mono border ${
            isConnected
              ? 'bg-emerald-950/40 text-emerald-300 border-emerald-800/50'
              : 'bg-zinc-900 text-zinc-400 border-zinc-800'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-400 animate-pulse' : 'bg-zinc-500'}`}
          />
          <span className="hidden sm:inline">{isConnected ? 'Live Sync' : 'Offline'}</span>
        </div>

        {/* Client Portal Link */}
        <a
          href={clientPortalUrl}
          target="_blank"
          rel="noreferrer"
          className="px-2.5 py-1 rounded-md text-xs font-semibold text-zinc-300 hover:text-white hover:bg-[#181818] border border-[#262626] flex items-center space-x-1.5 transition-colors"
          title="Open Client Portal projection"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Client View</span>
        </a>

        {/* Toggle Right Crew Panel */}
        <button
          onClick={toggleRightPanel}
          title={isRightPanelOpen ? 'Hide Crew' : 'Show Crew'}
          className="p-1.5 rounded text-zinc-400 hover:text-white hover:bg-[#181818] transition-colors"
        >
          {isRightPanelOpen ? (
            <PanelRightClose className="w-4 h-4" />
          ) : (
            <PanelRightOpen className="w-4 h-4" />
          )}
        </button>
      </div>
    </header>
  );
}
