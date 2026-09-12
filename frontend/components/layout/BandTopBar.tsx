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
    setIsHomeView,
  } = useWorkspaceStore();

  const { isConnected } = useRealtimeCollaboration();

  const tabLabels: Record<string, string> = {
    overview: 'PRODUCT OVERVIEW',
    prd: 'PRODUCT REQUIREMENTS',
    stage: 'STAGE CANVAS',
    architecture: 'ARCHITECTURE',
    decisions: 'DECISION LOGS',
    code: activeFilePath ? activeFilePath.split('/').pop() || 'CODE EDITOR' : 'CODE EDITOR',
    tasks: 'TASKLIST',
    traceability: 'GIT & TRACEABILITY',
  };

  const clientPortalUrl = activeBand?.slug ? `/client/${activeBand.slug}` : '/client/friday-core';

  return (
    <header className="h-11 border-b border-[#1a1a1a] bg-[#000000] px-3.5 flex items-center justify-between select-none z-20 shrink-0 font-inconsolata">
      {/* Left: Logo & Breadcrumbs */}
      <div className="flex items-center space-x-3">
        {/* Friday "fri" Logo */}
        <div
          onClick={() => setIsHomeView(true)}
          className="flex items-center space-x-0.5 cursor-pointer group hover:opacity-85 transition-opacity mr-1 select-none"
          title="Home"
        >
          <span className="font-inconsolata font-black text-2xl tracking-tighter text-white">fri</span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#C4B5FD] shadow-[0_0_8px_#C4B5FD] mt-0.5" />
        </div>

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
          <span className="text-zinc-300 font-medium">{tabLabels[activeTab] || activeTab}</span>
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
