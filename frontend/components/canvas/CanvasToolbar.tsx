'use client';

import React, { useState } from 'react';
import {
  FileText,
  Box,
  Workflow,
  Type as TypeIcon,
  CheckSquare,
  ImageUp,
  ChevronDown,
  MessageSquare,
  Play,
  Square,
  Diamond,
  Circle,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import type { CanvasNodeType } from '../../lib/canvas-types';
import { FLOW_TEMPLATES } from './flowchart-templates';
import GeminiIcon from './GeminiIcon';

export type FlowShape = 'start' | 'process' | 'decision' | 'end';

const MIME = 'application/friday-canvas';

export function setDragPayload(e: React.DragEvent, payload: Record<string, any>) {
  e.dataTransfer.setData(MIME, JSON.stringify(payload));
  e.dataTransfer.effectAllowed = 'copy';
}

export function getDragPayload(e: React.DragEvent): Record<string, any> | null {
  try {
    const raw = e.dataTransfer.getData(MIME);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

interface ToolbarItemProps {
  icon: React.ReactNode;
  label: string;
  onClick?: () => void;
  onDragStart?: (e: React.DragEvent) => void;
  active?: boolean;
  accent?: string;
}

function ToolbarItem({ icon, label, onClick, onDragStart, active, accent }: ToolbarItemProps) {
  return (
    <button
      draggable={!!onDragStart}
      onDragStart={onDragStart}
      onClick={onClick}
      title={label}
      className={`group relative flex items-center gap-1.5 px-2.5 h-8 rounded-md text-xs font-medium transition-all cursor-grab active:cursor-grabbing ${
        active
          ? 'bg-[#1e1e1e] text-white'
          : 'text-zinc-400 hover:text-white hover:bg-[#1a1a1a]'
      }`}
    >
      <span className={`shrink-0 ${accent || ''}`}>{icon}</span>
      <span className="hidden sm:inline whitespace-nowrap">{label}</span>
      {/* Tooltip */}
      <span className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 px-2 py-1 rounded-md bg-[#1c1c1c] border border-[#2c2c2c] text-[10px] text-zinc-200 whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity z-50 shadow-lg">
        {label}
      </span>
    </button>
  );
}

interface CanvasToolbarProps {
  onCreateAtCenter: (type: CanvasNodeType) => void;
  onGenerateArchitecture: () => void;
  onPlaceTemplate: (templateId: string) => void;
  onOpenDiscussions?: () => void;
  /** Manual flowchart: add a node of the given shape at the viewport center. */
  onAddFlowNode?: (shape: FlowShape) => void;
  /** Manual flowchart: enter arrow-drawing (connect) mode. */
  onStartConnect?: () => void;
}

export default function CanvasToolbar({
  onCreateAtCenter,
  onGenerateArchitecture,
  onPlaceTemplate,
  onOpenDiscussions,
  onAddFlowNode,
  onStartConnect,
}: CanvasToolbarProps) {
  const [flowMenuOpen, setFlowMenuOpen] = useState(false);

  const flowShapes: Array<{ shape: FlowShape; label: string; icon: React.ReactNode }> = [
    { shape: 'start', label: 'Start', icon: <Play className="w-4 h-4 text-emerald-300" /> },
    { shape: 'process', label: 'Step', icon: <Square className="w-4 h-4 text-sky-300" /> },
    { shape: 'decision', label: 'Decision', icon: <Diamond className="w-4 h-4 text-amber-300" /> },
    { shape: 'end', label: 'End', icon: <Circle className="w-4 h-4 text-rose-300" /> },
  ];

  return (
    <div className="absolute bottom-5 left-1/2 -translate-x-1/2 z-20 select-none">
      {flowMenuOpen && (
        <div className="absolute bottom-11 left-1/2 -translate-x-1/2 w-64 rounded-xl bg-[#101010] border border-[#2c2c2c] shadow-2xl overflow-hidden animate-fade-in">
          {/* Manual flowchart builder */}
          <div className="px-3 py-2.5 border-b border-[#1e1e1e]">
            <div className="text-[10px] font-mono uppercase tracking-wider text-zinc-500 mb-2">
              Manual flowchart
            </div>
            <div className="grid grid-cols-4 gap-1">
              {flowShapes.map((s) => (
                <button
                  key={s.shape}
                  onClick={() => onAddFlowNode?.(s.shape)}
                  title={`Add a ${s.label} node`}
                  className="flex flex-col items-center gap-1 px-1 py-2 rounded-lg bg-[#141414] border border-[#262626] hover:border-zinc-500 hover:bg-[#181818] transition-colors"
                >
                  {s.icon}
                  <span className="text-[9px] text-zinc-400">{s.label}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => {
                onStartConnect?.();
                setFlowMenuOpen(false);
              }}
              className="mt-2 w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg bg-[#141414] border border-[#262626] hover:border-zinc-500 hover:bg-[#181818] text-[11px] font-medium text-zinc-200 transition-colors"
              title="Draw an arrow between two nodes"
            >
              <ArrowRight className="w-3.5 h-3.5 text-teal-300" />
              Connect two nodes
            </button>
            <p className="mt-2 flex items-center gap-1 text-[9px] text-zinc-600">
              <Trash2 className="w-3 h-3 shrink-0" />
              Select a node and press Delete (or drop it on the trash) to discard it.
            </p>
          </div>
          {/* Templates */}
          <div className="px-3 py-2 border-b border-[#1e1e1e] text-[10px] font-mono uppercase tracking-wider text-zinc-500">
            Flowchart templates
          </div>
          {FLOW_TEMPLATES.map((tpl) => (
            <button
              key={tpl.id}
              draggable
              onDragStart={(e) => setDragPayload(e, { kind: 'template', id: tpl.id })}
              onClick={() => {
                onPlaceTemplate(tpl.id);
                setFlowMenuOpen(false);
              }}
              className="w-full text-left px-3 py-2 hover:bg-[#181818] transition-colors cursor-grab active:cursor-grabbing"
              title={`${tpl.description} — click to place at center, or drag onto the canvas`}
            >
              <div className="text-xs font-semibold text-zinc-100">{tpl.name}</div>
              <div className="text-[10px] text-zinc-500 truncate">{tpl.description}</div>
            </button>
          ))}
        </div>
      )}
      <div className="flex items-center gap-0.5 rounded-xl bg-[#0c0c0c]/95 backdrop-blur-md border border-[#262626] shadow-2xl px-1.5 py-1">
        <ToolbarItem
          icon={<GeminiIcon className="w-4 h-4" />}
          label="Ask Gemini"
          onClick={() => onCreateAtCenter('GEMINI')}
          onDragStart={(e) => setDragPayload(e, { kind: 'node', type: 'GEMINI' })}
        />
        <div className="w-px h-5 bg-[#222222] mx-0.5" />
        <ToolbarItem
          icon={<FileText className="w-4 h-4 text-sky-300" />}
          label="PRD"
          onClick={() => onCreateAtCenter('PRD')}
          onDragStart={(e) => setDragPayload(e, { kind: 'node', type: 'PRD' })}
        />
        <ToolbarItem
          icon={<Box className="w-4 h-4 text-violet-300" />}
          label="Architecture"
          onClick={onGenerateArchitecture}
        />
        <div className="relative">
          <ToolbarItem
            icon={<Workflow className="w-4 h-4 text-teal-300" />}
            label="Flow"
            active={flowMenuOpen}
            onClick={() => setFlowMenuOpen((v) => !v)}
          />
          {flowMenuOpen && (
            <button
              className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#1e1e1e] border border-[#2c2c2c] text-zinc-400 flex items-center justify-center"
              onClick={() => setFlowMenuOpen(false)}
            >
              <ChevronDown className="w-3 h-3" />
            </button>
          )}
        </div>
        <div className="w-px h-5 bg-[#222222] mx-0.5" />
        <ToolbarItem
          icon={<TypeIcon className="w-4 h-4" />}
          label="Text"
          onClick={() => onCreateAtCenter('TEXT')}
          onDragStart={(e) => setDragPayload(e, { kind: 'node', type: 'TEXT' })}
        />
        <ToolbarItem
          icon={<CheckSquare className="w-4 h-4 text-amber-300" />}
          label="Todo"
          onClick={() => onCreateAtCenter('CHECKLIST')}
          onDragStart={(e) => setDragPayload(e, { kind: 'node', type: 'CHECKLIST' })}
        />
        <ToolbarItem
          icon={<ImageUp className="w-4 h-4" />}
          label="Upload"
          onClick={() => onCreateAtCenter('IMAGE')}
          onDragStart={(e) => setDragPayload(e, { kind: 'node', type: 'IMAGE' })}
        />
        <div className="w-px h-5 bg-[#222222] mx-0.5" />
        <ToolbarItem
          icon={<MessageSquare className="w-4 h-4 text-violet-300" />}
          label="Code Discussions"
          onClick={onOpenDiscussions}
        />
      </div>
    </div>
  );
}
