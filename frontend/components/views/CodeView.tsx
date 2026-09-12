'use client';

import React, { useState, useEffect, useRef } from 'react';
import Editor from '@monaco-editor/react';
import {
  MessageSquarePlus,
  Sparkles,
  ShieldCheck,
  GitCommit,
  GitPullRequest,
  FileCode,
  X,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { useWorkspaceStore } from '../../lib/store';
import { api } from '../../lib/api';

function detectLanguage(filePath: string): string {
  if (filePath.endsWith('.ts') || filePath.endsWith('.tsx')) return 'typescript';
  if (filePath.endsWith('.js') || filePath.endsWith('.jsx') || filePath.endsWith('.mjs')) return 'javascript';
  if (filePath.endsWith('.json')) return 'json';
  if (filePath.endsWith('.css')) return 'css';
  if (filePath.endsWith('.md')) return 'markdown';
  if (filePath.endsWith('.prisma')) return 'prisma';
  if (filePath.endsWith('.sql')) return 'sql';
  if (filePath.endsWith('.html')) return 'html';
  if (filePath.endsWith('.yml') || filePath.endsWith('.yaml')) return 'yaml';
  return 'plaintext';
}

const sampleFiles: Record<string, { language: string; content: string }> = {
  'prisma/schema.prisma': {
    language: 'prisma',
    content: `datasource db {
  provider  = "postgresql"
  url       = env("DATABASE_URL")
  directUrl = env("DIRECT_URL")
}

generator client {
  provider = "prisma-client-js"
}

model User {
  id          String   @id @default(cuid())
  username    String   @unique
  displayName String   @map("display_name")
  email       String?  @unique
  createdAt   DateTime @default(now())
}`,
  },
  'backend/src/modules/requirements/requirements.service.ts': {
    language: 'typescript',
    content: `import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class RequirementsService {
  constructor(private readonly prisma: PrismaService) {}

  async getLivingPrd(bandId: string) {
    return this.prisma.livingPrd.findUnique({
      where: { bandId },
      include: { requirements: true, versions: true },
    });
  }
}`,
  },
  'backend/src/modules/requirements/requirements.controller.ts': {
    language: 'typescript',
    content: `import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { RequirementsService } from './requirements.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@Controller('bands/:bandId/requirements')
@UseGuards(JwtAuthGuard)
export class RequirementsController {
  constructor(private readonly service: RequirementsService) {}

  @Get()
  async getRequirements(@Param('bandId') bandId: string) {
    return this.service.findAll(bandId);
  }
}`,
  },
  'backend/src/app.module.ts': {
    language: 'typescript',
    content: `import { Module } from '@nestjs/common';
import { RequirementsModule } from './modules/requirements/requirements.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { DecisionsModule } from './modules/decisions/decisions.module';

@Module({
  imports: [RequirementsModule, TasksModule, DecisionsModule],
})
export class AppModule {}`,
  },
  'prd.md': {
    language: 'markdown',
    content: `# Friday — Project-Centric Collaborative Workspace
Connected to Friday Code & Architecture Memory.
Traceability links code commits directly to PRD requirements.`,
  },
};

export default function CodeView() {
  const {
    activeBand,
    activeFilePath,
    setActiveFilePath,
    inspectionContext,
    setInspectionContext,
  } = useWorkspaceStore();

  const selectedFile =
    activeFilePath ||
    inspectionContext?.files?.[0]?.filename ||
    'backend/src/modules/requirements/requirements.service.ts';

  const [fileContent, setFileContent] = useState<string>(
    sampleFiles[selectedFile]?.content ||
      `// Viewing ${selectedFile}\n// Connected to Friday Code & Architecture Memory\n`
  );
  const [isLoadingFile, setIsLoadingFile] = useState(false);
  const [viewMode, setViewMode] = useState<'diff' | 'code'>('diff');
  const [discussions, setDiscussions] = useState<any[]>([]);

  const activeFileDiff = inspectionContext?.files?.find((f) => f.filename === selectedFile)?.patch;

  // Column Resizing for Discussions Panel
  const [discussionsWidth, setDiscussionsWidth] = useState(320);
  const isDraggingDiscussionsRef = useRef(false);
  const dragStartXRef = useRef(0);
  const startWidthRef = useRef(0);

  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      if (isDraggingDiscussionsRef.current) {
        const delta = dragStartXRef.current - e.clientX;
        const newWidth = Math.max(220, Math.min(520, startWidthRef.current + delta));
        setDiscussionsWidth(newWidth);
      }
    }

    function handleMouseUp() {
      if (isDraggingDiscussionsRef.current) {
        isDraggingDiscussionsRef.current = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
      }
    }

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mouseup', handleMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, []);

  function startDiscussionsResize(e: React.MouseEvent) {
    isDraggingDiscussionsRef.current = true;
    dragStartXRef.current = e.clientX;
    startWidthRef.current = discussionsWidth;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }

  useEffect(() => {
    let isCancelled = false;
    async function fetchLiveFile() {
      setIsLoadingFile(true);
      if (activeBand) {
        try {
          const res = await api.get(`/github/bands/${activeBand.id}/file?path=${encodeURIComponent(selectedFile)}`);
          if (!isCancelled && res) {
            setFileContent(typeof res === 'string' ? res : res.content || '');
            setIsLoadingFile(false);
            return;
          }
        } catch {
          // Fallback to sample or generated file content
        }
      }

      if (!isCancelled) {
        const content =
          sampleFiles[selectedFile]?.content ||
          `// Content for ${selectedFile}\n// Linked to Living PRD & Architecture Graph\n`;
        setFileContent(content);
        setIsLoadingFile(false);
      }
    }

    fetchLiveFile();
    return () => {
      isCancelled = true;
    };
  }, [selectedFile, activeBand]);

  // Discussion create modal
  const [isDiscussionModalOpen, setIsDiscussionModalOpen] = useState(false);
  const [discussionTitle, setDiscussionTitle] = useState('');
  const [discussionSnippet, setDiscussionSnippet] = useState('');
  const [startLine, setStartLine] = useState(1);
  const [endLine, setEndLine] = useState(5);

  // AI Code Explanation
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [isExplaining, setIsExplaining] = useState(false);

  useEffect(() => {
    if (!activeBand) return;
    loadDiscussions();
  }, [activeBand, selectedFile]);

  async function loadDiscussions() {
    if (!activeBand) return;
    try {
      const data = await api.get(`/bands/${activeBand.id}/discussions?filePath=${encodeURIComponent(selectedFile)}`);
      setDiscussions(data || []);
    } catch (err) {
      console.error('Failed to load discussions', err);
    }
  }

  async function handleCreateDiscussion(e: React.FormEvent) {
    e.preventDefault();
    if (!activeBand || !discussionTitle.trim()) return;

    try {
      const created = await api.post(`/bands/${activeBand.id}/discussions`, {
        title: discussionTitle.trim(),
        filePath: selectedFile,
        startLine,
        endLine,
        codeContext: discussionSnippet,
        type: 'DISCUSSION',
        priority: 'MEDIUM',
      });
      setDiscussions([created, ...discussions]);
      setIsDiscussionModalOpen(false);
      setDiscussionTitle('');
      setDiscussionSnippet('');
    } catch (err: any) {
      alert(`Discussion error: ${err.message}`);
    }
  }

  async function handleExplainCode() {
    setIsExplaining(true);
    try {
      const res = await api.post('/ai/explain-code', {
        code: fileContent,
        language: sampleFiles[selectedFile]?.language || 'typescript',
      });
      setAiExplanation(res.explanation);
    } catch (err: any) {
      alert(`AI error: ${err.message}`);
    } finally {
      setIsExplaining(false);
    }
  }

function renderUnifiedDiff(patch: string) {
  const lines = patch.split('\n');
  return (
    <div className="font-mono text-xs overflow-auto h-full p-4 select-text bg-[#030303] text-zinc-300">
      {lines.map((line, idx) => {
        let lineClass = 'text-zinc-400 hover:bg-[#0c0c0c]';
        let gutter = ' ';
        if (line.startsWith('+') && !line.startsWith('+++')) {
          lineClass = 'bg-emerald-950/40 text-emerald-300 border-l-2 border-emerald-500';
          gutter = '+';
        } else if (line.startsWith('-') && !line.startsWith('---')) {
          lineClass = 'bg-red-950/40 text-red-300 border-l-2 border-red-500';
          gutter = '-';
        } else if (line.startsWith('@@')) {
          lineClass = 'bg-purple-950/30 text-purple-300 py-1 my-1 border-y border-purple-900/30 font-bold';
          gutter = '@';
        }
        return (
          <div key={idx} className={`flex items-start px-2 py-0.5 font-mono leading-relaxed ${lineClass}`}>
            <span className="w-9 text-zinc-600 text-right pr-3 select-none text-[11px] shrink-0">{idx + 1}</span>
            <span className="w-4 select-none font-bold text-center shrink-0">{gutter}</span>
            <span className="whitespace-pre flex-1">{line.slice(1) || ' '}</span>
          </div>
        );
      })}
    </div>
  );
}

  return (
    <div className="flex-1 flex h-full bg-[#000000] overflow-hidden select-none font-inconsolata">
      {/* Monaco Editor Container */}
      <div className="flex-1 flex flex-col min-w-0 bg-[#000000]">
        {/* Inspection Banner (if inspecting commit or PR) */}
        {inspectionContext && (
          <div className="border-b border-[#222222] bg-[#0c0c0c] px-4 py-2 flex items-center justify-between shrink-0">
            <div className="flex items-center space-x-3 min-w-0 flex-1 pr-4">
              <div className="flex items-center space-x-2 shrink-0">
                {inspectionContext.type === 'commit' ? (
                  <GitCommit className="w-4 h-4 text-emerald-400" />
                ) : (
                  <GitPullRequest className="w-4 h-4 text-purple-400" />
                )}
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  Inspecting {inspectionContext.type === 'commit' ? 'Commit' : 'Pull Request'} [{inspectionContext.id.substring(0, 7)}]
                </span>
              </div>
              <span className="text-xs text-zinc-400 truncate max-w-sm">"{inspectionContext.title}"</span>

              {/* Files in this commit/PR pill strip */}
              {inspectionContext.files && inspectionContext.files.length > 1 && (
                <div className="flex items-center space-x-1.5 overflow-x-auto shrink-0 pl-2">
                  <span className="text-[10px] text-zinc-500 uppercase font-mono">Files:</span>
                  {inspectionContext.files.map((f) => (
                    <button
                      key={f.filename}
                      onClick={() => setActiveFilePath(f.filename)}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition-colors ${
                        selectedFile === f.filename
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                          : 'bg-[#161616] text-zinc-400 hover:text-white border border-[#262626]'
                      }`}
                      title={f.filename}
                    >
                      {f.filename.split('/').pop()}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center space-x-2 shrink-0">
              {activeFileDiff && (
                <div className="flex items-center bg-[#161616] rounded-md border border-[#2a2a2a] p-0.5 text-xs font-mono">
                  <button
                    onClick={() => setViewMode('diff')}
                    className={`px-2.5 py-1 rounded transition-colors ${
                      viewMode === 'diff' ? 'bg-[#262626] text-white font-bold' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Diff Highlights
                  </button>
                  <button
                    onClick={() => setViewMode('code')}
                    className={`px-2.5 py-1 rounded transition-colors ${
                      viewMode === 'code' ? 'bg-[#262626] text-white font-bold' : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Full File
                  </button>
                </div>
              )}

              <button
                onClick={() => setInspectionContext(null)}
                className="px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold transition-colors flex items-center space-x-1 border border-zinc-700"
                title="Exit inspection and return to live codebase"
              >
                <X className="w-3.5 h-3.5" />
                <span>Exit Inspection</span>
              </button>
            </div>
          </div>
        )}

        {/* Editor Tab bar */}
        <div className="h-11 border-b border-[#1a1a1a] px-4 flex items-center justify-between bg-[#0a0a0a] shrink-0">
          <div className="flex items-center space-x-2.5">
            <span className="text-sm font-mono text-zinc-200">{selectedFile}</span>
            <span className="text-xs text-zinc-500 font-mono">
              ({detectLanguage(selectedFile)})
            </span>
            {isLoadingFile && <RefreshCw className="w-3 h-3 text-zinc-500 animate-spin" />}
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                setDiscussionSnippet(fileContent.split('\n').slice(0, 10).join('\n'));
                setIsDiscussionModalOpen(true);
              }}
              className="px-3 py-1 rounded bg-[#181818] hover:bg-[#222222] border border-[#2c2c2c] text-xs font-semibold text-zinc-200 flex items-center space-x-1.5 transition-colors"
            >
              <MessageSquarePlus className="w-3.5 h-3.5 text-zinc-400" />
              <span>Discuss Code</span>
            </button>

            <button
              onClick={handleExplainCode}
              disabled={isExplaining}
              className="px-3 py-1 rounded bg-[#181818] border border-[#2c2c2c] hover:bg-[#222222] text-xs font-semibold text-zinc-200 flex items-center space-x-1.5 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
              <span>{isExplaining ? 'Thinking...' : 'AI Explain'}</span>
            </button>
          </div>
        </div>

        {/* Editor or Diff View */}
        <div className="flex-1 relative bg-[#000000] overflow-hidden">
          {inspectionContext && viewMode === 'diff' && activeFileDiff ? (
            renderUnifiedDiff(activeFileDiff)
          ) : (
            <Editor
              height="100%"
              theme="vs-dark"
              language={detectLanguage(selectedFile)}
              value={fileContent}
              onChange={(val) => setFileContent(val || '')}
              options={{
                fontSize: 14,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                lineNumbers: 'on',
                folding: true,
                automaticLayout: true,
                readOnly: false,
              }}
            />
          )}
        </div>

        {/* AI Explanation Drawer (if active) */}
        {aiExplanation && (
          <div className="h-40 border-t border-[#1a1a1a] bg-[#0c0c0c] p-3.5 overflow-y-auto shrink-0 select-text">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-bold text-zinc-300 flex items-center space-x-1.5">
                <Sparkles className="w-3.5 h-3.5 text-zinc-400" />
                <span>AI Code Analysis</span>
              </span>
              <button
                onClick={() => setAiExplanation(null)}
                className="text-zinc-500 hover:text-zinc-300 text-xs"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-zinc-300 leading-relaxed font-mono whitespace-pre-wrap">
              {aiExplanation}
            </p>
          </div>
        )}
      </div>

      {/* Drag Resizer Handle for Discussions Panel */}
      <div
        onMouseDown={startDiscussionsResize}
        className="w-1 bg-[#1a1a1a] hover:bg-zinc-500 cursor-col-resize active:bg-white transition-colors shrink-0 z-10"
        title="Drag to resize discussions"
      />

      {/* Right Column: Code-Anchored Discussions */}
      <div
        style={{ width: `${discussionsWidth}px` }}
        className="border-l border-[#1a1a1a] bg-[#080808] flex flex-col shrink-0 select-none"
      >
        <div className="p-3 border-b border-[#1a1a1a] bg-[#0e0e0e] flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
            Anchored Discussions ({discussions.length})
          </span>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {discussions.map((d) => (
            <div
              key={d.id}
              className="p-3.5 rounded-lg bg-[#121212] border border-[#222222] space-y-2 select-text"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-zinc-100">{d.title}</span>
                <span className="text-xs font-mono px-1.5 py-0.5 rounded bg-[#1c1c1c] text-zinc-300 border border-[#2c2c2c]">
                  L{d.startLine}-{d.endLine}
                </span>
              </div>
              {d.codeContext && (
                <pre className="text-xs font-mono p-2 rounded bg-[#090909] text-zinc-300 overflow-x-auto border border-[#1f1f1f]">
                  {d.codeContext}
                </pre>
              )}
              <div className="flex items-center justify-between text-xs text-zinc-400">
                <span>by {d.author?.displayName || 'User'}</span>
                <span className="text-emerald-400 font-semibold flex items-center space-x-1">
                  <ShieldCheck className="w-3 h-3" />
                  <span>Anchored</span>
                </span>
              </div>
            </div>
          ))}

          {discussions.length === 0 && (
            <div className="h-44 flex flex-col items-center justify-center text-center text-zinc-500 p-4">
              <p className="text-sm">No discussions anchored on this file</p>
              <button
                onClick={() => {
                  setDiscussionSnippet(fileContent.split('\n').slice(0, 10).join('\n'));
                  setIsDiscussionModalOpen(true);
                }}
                className="mt-2 text-xs text-zinc-400 hover:text-white underline"
              >
                Start a discussion
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Create Discussion Modal */}
      {isDiscussionModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#0e0e0e] border border-[#262626] w-full max-w-md p-5 rounded-xl shadow-2xl">
            <h3 className="text-sm font-bold text-white mb-1">Anchor Code Discussion</h3>
            <p className="text-xs text-zinc-400 mb-3">
              Anchor this discussion to lines {startLine}-{endLine} of {selectedFile}.
            </p>
            <form onSubmit={handleCreateDiscussion} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Discussion Topic
                </label>
                <input
                  type="text"
                  value={discussionTitle}
                  onChange={(e) => setDiscussionTitle(e.target.value)}
                  placeholder="e.g. Ensure TLS support for cloud redis pool"
                  className="w-full bg-[#161616] border border-[#262626] rounded-lg px-3 py-2 text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-400"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1">
                  Anchored Code Snippet
                </label>
                <textarea
                  value={discussionSnippet}
                  onChange={(e) => setDiscussionSnippet(e.target.value)}
                  className="w-full bg-[#161616] border border-[#262626] rounded-lg p-2.5 text-xs font-mono text-zinc-300 focus:outline-none focus:border-zinc-400 h-24 resize-none"
                />
              </div>

              <div className="flex items-center justify-end space-x-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDiscussionModalOpen(false)}
                  className="px-3 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white transition-colors"
                >
                  Create Anchor
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
