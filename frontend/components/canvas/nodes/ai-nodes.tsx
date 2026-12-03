'use client';

import React, { memo, useRef, useState } from 'react';
import { Handle, Position, type NodeProps } from '@xyflow/react';
import { FileText, Eye, FileUp, Loader2, PenLine, AlertTriangle, Check } from 'lucide-react';
import GeminiIcon from '../GeminiIcon';
import { useCanvasNodeActions } from './node-context';
import { renderMarkdown, sectionsToMarkdown } from '../../../lib/markdown';

interface ShellProps {
  selected: boolean;
  accent?: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}

function Card({ selected, accent = 'border-violet-400/70', children, style }: ShellProps) {
  return (
    <div
      className={`rounded-lg border bg-[#101010] shadow-[0_4px_16px_rgba(0,0,0,0.5)] transition-colors ${
        selected ? `${accent} nowheel` : 'border-[#2a2a2a]'
      }`}
      style={{ width: 'var(--node-width, 320px)', ...style }}
    >
      {children}
    </div>
  );
}

function Handles() {
  return (
    <>
      <Handle
        type="target"
        position={Position.Left}
        className="!w-2 !h-2 !min-w-0 !min-h-0 !bg-[#3a3a3a] !border-2 !border-[#101010] opacity-0 hover:opacity-100 transition-opacity"
      />
      <Handle
        type="source"
        position={Position.Right}
        className="!w-2 !h-2 !min-w-0 !min-h-0 !bg-[#3a3a3a] !border-2 !border-[#101010] opacity-0 hover:opacity-100 transition-opacity"
      />
    </>
  );
}

// ─── GEMINI QUESTION ─────────────────────────────────────────────────────────

export const GeminiCanvasNode = memo(({ id, data, selected }: NodeProps) => {
  const { updateNodeData, askGeminiForNode } = useCanvasNodeActions();
  const question = (data.question as string) || '';
  const answer = (data.answer as string) || '';
  const status = (data.status as string) || 'idle'; // idle | loading | error

  return (
    <Card selected={selected} accent="border-violet-400/80" style={{ minHeight: data._minHeight as number | undefined }}>
      <Handles />
      <div className="px-3 pt-2.5 pb-1 flex items-center gap-2">
        <GeminiIcon className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-600">Ask Gemini</span>
      </div>
      <div className="px-3 pb-3 space-y-2">
        <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-mono">Question</div>
        <textarea
          value={question}
          onChange={(e) => updateNodeData(id, { question: e.target.value })}
          onPointerDown={(e) => e.stopPropagation()}
          placeholder="How should authentication work for this product?"
          rows={3}
          className="w-full resize-none bg-[#161616] border border-[#262626] rounded-md px-2.5 py-1.5 text-xs text-zinc-200 outline-none focus:border-violet-400/50 placeholder:text-zinc-600"
        />
        <button
          disabled={status === 'loading' || !question.trim()}
          onClick={() => askGeminiForNode(id, question.trim())}
          onPointerDown={(e) => e.stopPropagation()}
          className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-md bg-violet-500/15 hover:bg-violet-500/25 disabled:opacity-40 text-violet-200 text-xs font-semibold border border-violet-500/30 transition-colors"
        >
          {status === 'loading' ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" /> Thinking…
            </>
          ) : (
            <>
              <GeminiIcon className="w-3.5 h-3.5" /> {answer ? 'Ask again' : 'Ask Gemini'}
            </>
          )}
        </button>
        {status === 'error' && (
          <div className="flex items-start gap-1.5 text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-md px-2 py-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{(data.error as string) || 'AI is unavailable right now.'}</span>
          </div>
        )}
        {answer && (
          <>
            <div className="text-[10px] uppercase tracking-wider text-zinc-500 font-mono pt-1">Answer</div>
            <div
              className="md-preview bg-[#161616] border border-[#262626] rounded-md px-2.5 py-2 max-h-56 overflow-y-auto"
              dangerouslySetInnerHTML={{ __html: renderMarkdown(answer) }}
            />
          </>
        )}
      </div>
    </Card>
  );
});
GeminiCanvasNode.displayName = 'GeminiCanvasNode';

// ─── PRD (markdown) ──────────────────────────────────────────────────────────

/**
 * The canvas PRD is a single markdown document. Three ways to create it:
 * generate (AI), upload a .md/.txt file, or write it manually. Legacy nodes
 * stored structured sections — those are rendered as a markdown fallback so
 * nothing is lost, and any edit migrates the node to markdown.
 */
export const PrdCanvasNode = memo(({ id, data, selected }: NodeProps) => {
  const { updateNodeData, generatePrdForNode, savePrdForNode } = useCanvasNodeActions();
  const status = (data.status as string) || 'idle'; // idle | loading | error
  const source = (data.source as string) || 'manual'; // generated | uploaded | manual
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      await savePrdForNode(id);
      setJustSaved(true);
      setTimeout(() => setJustSaved(false), 1600);
    } finally {
      setSaving(false);
    }
  }

  const legacyMarkdown = !data.content && Array.isArray(data.sections)
    ? sectionsToMarkdown(
        (data.title as string) || '',
        (data.description as string) || '',
        (data.sections as Array<{ title: string; items: string[] }>) || [],
      )
    : '';
  const content = (data.content as string) || legacyMarkdown;

  function setContent(next: string) {
    updateNodeData(id, { content: next, ...(source === 'manual' && !data.content ? { source: 'manual' } : {}) });
  }

  function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 1024 * 1024) {
      updateNodeData(id, { status: 'error', error: 'File too large (max 1 MB)' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      if (!text.trim()) {
        updateNodeData(id, { status: 'error', error: 'File is empty' });
        return;
      }
      const firstHeading = text.match(/^#\s+(.+)$/m);
      updateNodeData(id, {
        content: text,
        source: 'uploaded',
        status: 'idle',
        error: undefined,
        ...(firstHeading && !(data.title as string) ? { title: firstHeading[1].trim() } : {}),
      });
    };
    reader.onerror = () => updateNodeData(id, { status: 'error', error: 'Could not read the file' });
    reader.readAsText(file);
  }

  return (
    <Card selected={selected} accent="border-sky-400/70" style={{ minHeight: data._minHeight as number | undefined }}>
      <Handles />
      <div className="px-3 pt-2.5 pb-1 flex items-center gap-2">
        <FileText className="w-3.5 h-3.5 text-sky-300 shrink-0" />
        <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-600">PRD · Markdown</span>
        {source === 'generated' && (
          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">
            generated
          </span>
        )}
        {source === 'uploaded' && (
          <span className="text-[9px] font-mono uppercase px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            uploaded
          </span>
        )}
        <div className="ml-auto flex items-center gap-1.5">
          <div className="flex items-center rounded-md border border-[#262626] overflow-hidden">
            <button
              onClick={() => setMode('write')}
              onPointerDown={(e) => e.stopPropagation()}
              title="Write markdown"
              className={`px-1.5 py-0.5 ${mode === 'write' ? 'bg-[#1e1e1e] text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
              <PenLine className="w-3 h-3" />
            </button>
            <button
              onClick={() => setMode('preview')}
              onPointerDown={(e) => e.stopPropagation()}
              title="Preview"
              className={`px-1.5 py-0.5 ${mode === 'preview' ? 'bg-[#1e1e1e] text-white' : 'text-zinc-500 hover:text-zinc-300'}`}
            >
              <Eye className="w-3 h-3" />
            </button>
          </div>
          <button
            onClick={handleSave}
            onPointerDown={(e) => e.stopPropagation()}
            disabled={saving || !content.trim()}
            title={justSaved ? 'Saved to Band' : 'Save PRD to Band (saves + regenerates architecture)'}
            className={`flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition-colors disabled:opacity-40 ${
              justSaved
                ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                : 'bg-[#161616] border-[#2c2c2c] text-zinc-300 hover:text-white hover:border-zinc-500'
            }`}
          >
            {saving ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Check className={`w-3 h-3 ${justSaved ? 'text-emerald-300' : ''}`} />
            )}
            <span className={justSaved ? '' : 'hidden sm:inline'}>{justSaved ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>
      <div className="px-3 pb-3 space-y-2">
        <input
          value={(data.title as string) || ''}
          onChange={(e) => updateNodeData(id, { title: e.target.value })}
          onPointerDown={(e) => e.stopPropagation()}
          placeholder="PRD title"
          className="w-full bg-transparent text-[13px] font-semibold text-zinc-100 outline-none placeholder:text-zinc-600"
        />

        {mode === 'write' ? (
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onPointerDown={(e) => e.stopPropagation()}
            placeholder={'# Product Requirements\n\n## Problem\nWhat problem does this solve?\n\n## Functional Points\n- Capability one\n- Capability two\n\n## Non-functional\n- Performance / security / UX targets'}
            rows={12}
            spellCheck={false}
            className="w-full resize-y bg-[#161616] border border-[#262626] rounded-md px-2.5 py-1.5 text-[11px] leading-relaxed text-zinc-200 outline-none focus:border-sky-400/50 placeholder:text-zinc-600 font-mono"
          />
        ) : (
          <div
            className="md-preview w-full max-h-72 overflow-y-auto bg-[#161616] border border-[#262626] rounded-md px-2.5 py-2"
            dangerouslySetInnerHTML={{ __html: renderMarkdown(content) || '<p class="opacity-50">Nothing to preview yet — write or generate the PRD first.</p>' }}
          />
        )}

        {status === 'error' && (
          <div className="flex items-start gap-1.5 text-[11px] text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-md px-2 py-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span>{(data.error as string) || 'PRD operation failed.'}</span>
          </div>
        )}

        {/* Generate: brief in, markdown PRD out */}
        <div className="space-y-1.5 pt-0.5">
          <div className="flex items-center gap-1.5">
            <textarea
              value={(data.brief as string) || ''}
              onChange={(e) => updateNodeData(id, { brief: e.target.value })}
              onPointerDown={(e) => e.stopPropagation()}
              placeholder="Brief: what is the product, who is it for, key capabilities…"
              rows={2}
              className="flex-1 resize-none bg-[#161616] border border-[#262626] rounded-md px-2.5 py-1.5 text-[11px] text-zinc-200 outline-none focus:border-violet-400/50 placeholder:text-zinc-600"
            />
            <input
              ref={fileRef}
              type="file"
              accept=".md,.markdown,.mdx,.txt"
              className="hidden"
              onChange={handleUpload}
            />
            <div className="flex flex-col gap-1">
              <button
                disabled={status === 'loading' || !((data.brief as string) || '').trim()}
                onClick={() => generatePrdForNode(id, (data.brief as string).trim())}
                onPointerDown={(e) => e.stopPropagation()}
                title="Generate a markdown PRD from the brief"
                className="flex items-center justify-center gap-1 px-2 py-1 rounded-md bg-violet-500/15 hover:bg-violet-500/25 disabled:opacity-40 text-violet-200 text-[10px] font-semibold border border-violet-500/30 transition-colors"
              >
                {status === 'loading' ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <GeminiIcon className="w-3 h-3" />
                )}
                Generate
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileRef.current?.click();
                }}
                onPointerDown={(e) => e.stopPropagation()}
                title="Upload a .md or .txt file as the PRD"
                className="nodrag nopan flex items-center justify-center gap-1 px-2 py-1 rounded-md bg-[#1a1a1a] hover:bg-[#242424] text-zinc-300 text-[10px] font-semibold border border-[#2c2c2c] transition-colors cursor-pointer"
              >
                <FileUp className="w-3 h-3" />
                Upload
              </button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
});
PrdCanvasNode.displayName = 'PrdCanvasNode';
