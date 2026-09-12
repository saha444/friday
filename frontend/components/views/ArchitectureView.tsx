'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ReactFlow,
  Controls,
  Background,
  applyNodeChanges,
  applyEdgeChanges,
  Node,
  Edge,
  NodeChange,
  EdgeChange,
  Connection,
  addEdge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  Network,
  ShieldCheck,
  Plus,
  Boxes,
  KeyRound,
  Database,
  Server,
  Monitor,
  HardDrive,
  Save,
  Link as LinkIcon,
  X,
} from 'lucide-react';
import { useWorkspaceStore } from '../../lib/store';
import { api } from '../../lib/api';

const NODE_THEMES: Record<string, { border: string; bg: string; text: string; icon: string }> = {
  frontend: { border: '#383838', bg: '#141414', text: '#ffffff', icon: 'monitor' },
  backend: { border: '#383838', bg: '#141414', text: '#ffffff', icon: 'server' },
  api: { border: '#383838', bg: '#141414', text: '#ffffff', icon: 'network' },
  service: { border: '#383838', bg: '#141414', text: '#ffffff', icon: 'cpu' },
  database: { border: '#383838', bg: '#141414', text: '#ffffff', icon: 'database' },
  queue: { border: '#383838', bg: '#141414', text: '#ffffff', icon: 'boxes' },
  storage: { border: '#383838', bg: '#141414', text: '#ffffff', icon: 'hard-drive' },
  auth: { border: '#383838', bg: '#141414', text: '#ffffff', icon: 'key' },
  default: { border: '#383838', bg: '#141414', text: '#ffffff', icon: 'server' },
};

interface ArchitectureNodeData extends Record<string, unknown> {
  label: string;
  type: string;
  description?: string;
  technology?: string;
  requirementIdentifier?: string;
}

type ArchitectureNode = Node<ArchitectureNodeData>;

export default function ArchitectureView() {
  const { activeBand, setActiveTab } = useWorkspaceStore();
  const [nodes, setNodes] = useState<ArchitectureNode[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const [versions, setVersions] = useState<any[]>([]);
  const [currentVersionNumber, setCurrentVersionNumber] = useState<number>(1);
  const [isApproved, setIsApproved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);

  // Inspector & Selection State
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [requirements, setRequirements] = useState<any[]>([]);

  // Column Resizing for Inspector
  const [inspectorWidth, setInspectorWidth] = useState(320);
  const isDraggingInspectorRef = useRef(false);
  const dragStartXRef = useRef(0);
  const startWidthRef = useRef(0);

  useEffect(() => {
    function handleMouseMove(e: MouseEvent) {
      if (isDraggingInspectorRef.current) {
        const delta = dragStartXRef.current - e.clientX;
        const newWidth = Math.max(220, Math.min(520, startWidthRef.current + delta));
        setInspectorWidth(newWidth);
      }
    }

    function handleMouseUp() {
      if (isDraggingInspectorRef.current) {
        isDraggingInspectorRef.current = false;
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

  function startInspectorResize(e: React.MouseEvent) {
    isDraggingInspectorRef.current = true;
    dragStartXRef.current = e.clientX;
    startWidthRef.current = inspectorWidth;
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  }

  // Version change summary modal
  const [changeSummary, setChangeSummary] = useState('');

  useEffect(() => {
    if (!activeBand) return;
    loadArchitecture();
    loadRequirements();
  }, [activeBand]);

  async function loadArchitecture() {
    if (!activeBand) return;
    try {
      const arch = await api.get(`/bands/${activeBand.id}/architecture`);
      if (arch) {
        setIsApproved(arch.isApproved || false);
        setVersions(arch.versions || []);

        const targetVer = arch.currentVersion;
        if (targetVer && targetVer.nodes?.length > 0) {
          setCurrentVersionNumber(targetVer.versionNumber);
          const mappedNodes: ArchitectureNode[] = targetVer.nodes.map((n: any) => {
            const theme = NODE_THEMES[n.type] || NODE_THEMES.default;
            return {
              id: n.nodeId,
              position: { x: n.positionX, y: n.positionY },
              data: {
                label: n.label,
                type: n.type,
                description: n.description,
                technology: n.technology,
                requirementIdentifier: n.data?.requirementIdentifier,
              },
              style: {
                background: theme.bg,
                border: `1px solid ${theme.border}`,
                borderRadius: '10px',
                padding: '12px',
                fontSize: '13px',
                width: 220,
                color: '#fff',
                boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
              },
            };
          });

          const mappedEdges: Edge[] = targetVer.edges.map((e: any) => ({
            id: e.edgeId,
            source: e.source,
            target: e.target,
            label: e.label || '',
            animated: e.animated,
            style: { stroke: '#555555' },
          }));

          setNodes(mappedNodes);
          setEdges(mappedEdges);
        } else {
          createStarterArchitecture();
        }
      }
    } catch (err) {
      console.error('Failed to load architecture', err);
    }
  }

  async function loadRequirements() {
    if (!activeBand) return;
    try {
      const reqs = await api.get(`/bands/${activeBand.id}/requirements`);
      setRequirements(reqs || []);
    } catch (err) {
      console.error('Failed to load requirements', err);
    }
  }

  function createStarterArchitecture() {
    const starterNodes: ArchitectureNode[] = [
      {
        id: 'node-client',
        position: { x: 60, y: 120 },
        data: {
          label: 'Client Web Workspace',
          type: 'frontend',
          technology: 'Next.js 16 + React 19',
          description: 'Living PRD, Stage canvas, and Architecture planner UI',
          requirementIdentifier: 'FR-001',
        },
        style: {
          background: NODE_THEMES.frontend.bg,
          border: `1px solid ${NODE_THEMES.frontend.border}`,
          borderRadius: '10px',
          padding: '12px',
          width: 220,
          color: '#fff',
        },
      },
      {
        id: 'node-api',
        position: { x: 360, y: 120 },
        data: {
          label: 'Friday Modular Gateway',
          type: 'backend',
          technology: 'NestJS + WebSocket Socket.IO',
          description: 'RESTful domain modules, authentication, and event broadcasting',
          requirementIdentifier: 'FR-001',
        },
        style: {
          background: NODE_THEMES.backend.bg,
          border: `1px solid ${NODE_THEMES.backend.border}`,
          borderRadius: '10px',
          padding: '12px',
          width: 230,
          color: '#fff',
        },
      },
      {
        id: 'node-db',
        position: { x: 680, y: 50 },
        data: {
          label: 'Persistent Relational DB',
          type: 'database',
          technology: 'PostgreSQL + Prisma ORM',
          description: 'PRD versions, requirements, ADRs, tasks, and audit log',
          requirementIdentifier: 'FR-002',
        },
        style: {
          background: NODE_THEMES.database.bg,
          border: `1px solid ${NODE_THEMES.database.border}`,
          borderRadius: '10px',
          padding: '12px',
          width: 220,
          color: '#fff',
        },
      },
      {
        id: 'node-cache',
        position: { x: 680, y: 220 },
        data: {
          label: 'Distributed State / Queue',
          type: 'queue',
          technology: 'Redis + BullMQ',
          description: 'Realtime ephemeral cursors, lock coordination, and background jobs',
        },
        style: {
          background: NODE_THEMES.queue.bg,
          border: `1px solid ${NODE_THEMES.queue.border}`,
          borderRadius: '10px',
          padding: '12px',
          width: 220,
          color: '#fff',
        },
      },
    ];

    const starterEdges: Edge[] = [
      {
        id: 'edge-client-api',
        source: 'node-client',
        target: 'node-api',
        label: 'HTTP & WS',
        animated: true,
        style: { stroke: '#555555' },
      },
      {
        id: 'edge-api-db',
        source: 'node-api',
        target: 'node-db',
        label: 'Prisma Queries',
        style: { stroke: '#555555' },
      },
      {
        id: 'edge-api-cache',
        source: 'node-api',
        target: 'node-cache',
        label: 'BullMQ PubSub',
        style: { stroke: '#555555' },
      },
    ];

    setNodes(starterNodes);
    setEdges(starterEdges);
  }

  const onNodesChange = useCallback(
    (changes: NodeChange[]) => setNodes((nds) => applyNodeChanges(changes, nds) as ArchitectureNode[]),
    [],
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange[]) => setEdges((eds) => applyEdgeChanges(changes, eds)),
    [],
  );

  const onConnect = useCallback(
    (params: Connection) =>
      setEdges((eds) =>
        addEdge(
          {
            ...params,
            animated: true,
            style: { stroke: '#555555' },
          },
          eds,
        ),
      ),
    [],
  );

  function handleAddNode(type: string, label: string, tech: string) {
    const theme = NODE_THEMES[type] || NODE_THEMES.default;
    const newNode: ArchitectureNode = {
      id: `node-${Date.now()}`,
      position: { x: 300 + Math.random() * 100, y: 150 + Math.random() * 100 },
      data: {
        label,
        type,
        technology: tech,
        description: `New ${type} component`,
      },
      style: {
        background: theme.bg,
        border: `1px solid ${theme.border}`,
        borderRadius: '10px',
        padding: '12px',
        fontSize: '13px',
        width: 220,
        color: '#fff',
      },
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(newNode.id);
  }

  async function handleSaveVersion() {
    if (!activeBand) return;
    setIsSaving(true);
    setSaveStatus(null);
    try {
      const payloadNodes = nodes.map((n) => ({
        nodeId: n.id,
        label: (n.data as ArchitectureNodeData).label,
        type: (n.data as ArchitectureNodeData).type,
        positionX: n.position.x,
        positionY: n.position.y,
        technology: (n.data as ArchitectureNodeData).technology,
        description: (n.data as ArchitectureNodeData).description,
        data: {
          requirementIdentifier: (n.data as ArchitectureNodeData).requirementIdentifier,
        },
      }));

      const payloadEdges = edges.map((e) => ({
        edgeId: e.id,
        source: e.source,
        target: e.target,
        label: (e.label as string) || undefined,
        animated: !!e.animated,
      }));

      const newVer = await api.post(`/bands/${activeBand.id}/architecture/versions`, {
        nodes: payloadNodes,
        edges: payloadEdges,
        changeSummary: changeSummary || 'Architecture iteration snapshot',
      });

      setVersions([newVer, ...versions]);
      setCurrentVersionNumber(newVer.versionNumber);
      setSaveStatus(`Saved v${newVer.versionNumber}`);
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (err: any) {
      alert(`Failed to save architecture: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleApprove() {
    if (!activeBand) return;
    try {
      const res = await api.patch(`/bands/${activeBand.id}/architecture/approval`, {
        isApproved: !isApproved,
      });
      setIsApproved(res.isApproved);
    } catch (err: any) {
      alert(`Approval error: ${err.message}`);
    }
  }

  const selectedNode = useMemo(
    () => nodes.find((n) => n.id === selectedNodeId) || null,
    [nodes, selectedNodeId],
  );

  function updateSelectedNode(updates: Partial<ArchitectureNodeData>) {
    if (!selectedNodeId) return;
    setNodes((prev) =>
      prev.map((n) => {
        if (n.id !== selectedNodeId) return n;
        const updatedData = { ...n.data, ...updates };
        const theme = NODE_THEMES[updatedData.type] || NODE_THEMES.default;
        return {
          ...n,
          data: updatedData,
          style: {
            ...n.style,
            background: theme.bg,
            border: `1px solid ${theme.border}`,
          },
        };
      }),
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full bg-[#000000] overflow-hidden select-none font-inconsolata">
      {/* Top Toolbar */}
      <div className="h-12 border-b border-[#1a1a1a] px-4 flex items-center justify-between bg-[#0a0a0a] shrink-0">
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2">
            <Network className="w-4 h-4 text-zinc-300" />
            <span className="text-sm font-bold text-white">System Architecture</span>
            <span className="text-xs font-mono px-2 py-0.5 rounded bg-[#1c1c1c] text-zinc-300 border border-[#2c2c2c]">
              v{currentVersionNumber}
            </span>
          </div>

          <span className="text-zinc-600">|</span>

          {/* Quick Add Node Palette */}
          <div className="flex items-center space-x-1.5">
            <button
              onClick={() => handleAddNode('frontend', 'Frontend App', 'React / Next.js')}
              className="px-2.5 py-1 rounded text-xs font-semibold bg-[#141414] text-zinc-200 border border-[#262626] hover:bg-[#202020] transition-all flex items-center space-x-1"
            >
              <Monitor className="w-3 h-3 text-zinc-400" />
              <span>+ Frontend</span>
            </button>
            <button
              onClick={() => handleAddNode('backend', 'Backend Service', 'NestJS / Node')}
              className="px-2.5 py-1 rounded text-xs font-semibold bg-[#141414] text-zinc-200 border border-[#262626] hover:bg-[#202020] transition-all flex items-center space-x-1"
            >
              <Server className="w-3 h-3 text-zinc-400" />
              <span>+ Backend</span>
            </button>
            <button
              onClick={() => handleAddNode('database', 'Database', 'PostgreSQL')}
              className="px-2.5 py-1 rounded text-xs font-semibold bg-[#141414] text-zinc-200 border border-[#262626] hover:bg-[#202020] transition-all flex items-center space-x-1"
            >
              <Database className="w-3 h-3 text-zinc-400" />
              <span>+ Database</span>
            </button>
            <button
              onClick={() => handleAddNode('queue', 'Queue / Cache', 'Redis / BullMQ')}
              className="px-2.5 py-1 rounded text-xs font-semibold bg-[#141414] text-zinc-200 border border-[#262626] hover:bg-[#202020] transition-all flex items-center space-x-1"
            >
              <Boxes className="w-3 h-3 text-zinc-400" />
              <span>+ Queue</span>
            </button>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          {saveStatus && (
            <span className="text-xs text-emerald-400 flex items-center space-x-1 font-mono">
              <span>{saveStatus}</span>
            </span>
          )}

          <button
            onClick={handleToggleApprove}
            className={`px-3 py-1.5 rounded-md text-xs font-bold flex items-center space-x-1.5 transition-all border ${
              isApproved
                ? 'bg-[#1c1c1c] text-emerald-400 border-emerald-500/40 hover:bg-[#222222]'
                : 'bg-[#141414] text-zinc-400 border-[#262626] hover:text-white'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>{isApproved ? 'Approved Plan' : 'Mark Approved'}</span>
          </button>

          <button
            onClick={handleSaveVersion}
            disabled={isSaving}
            className="px-3.5 py-1.5 rounded-md bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-white flex items-center space-x-1.5 transition-all disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{isSaving ? 'Saving...' : 'Save Version'}</span>
          </button>
        </div>
      </div>

      {/* Main Flow Canvas & Inspector */}
      <div className="flex-1 flex overflow-hidden relative bg-[#000000]">
        {/* Center: React Flow Canvas */}
        <div className="flex-1 relative w-full h-full bg-[#000000]">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeClick={(_, node) => setSelectedNodeId(node.id)}
            fitView
            className="bg-[#000000]"
          >
            <Background color="#222222" gap={20} size={1} />
            <Controls className="bg-[#121212] border border-[#262626] text-zinc-300 fill-zinc-300" />
          </ReactFlow>

          {/* Canvas Legend */}
          <div className="absolute top-4 left-4 p-3 rounded-xl bg-[#0e0e0e]/90 border border-[#222222] backdrop-blur-md text-xs space-y-1 select-none pointer-events-none">
            <div className="font-bold text-white flex items-center space-x-1.5">
              <Network className="w-3.5 h-3.5 text-zinc-300" />
              <span>Interactive Architecture Graph</span>
            </div>
            <p className="text-xs text-zinc-400">
              Click any node to link requirements or inspect technologies
            </p>
          </div>
        </div>

        {/* Drag Resizer Handle for Inspector */}
        {selectedNode && (
          <div
            onMouseDown={startInspectorResize}
            className="w-1 bg-[#1a1a1a] hover:bg-zinc-500 cursor-col-resize active:bg-white transition-colors shrink-0 z-10"
            title="Drag to resize inspector"
          />
        )}

        {/* Right: Component Inspector Panel */}
        {selectedNode && (
          <div
            style={{ width: `${inspectorWidth}px` }}
            className="border-l border-[#1a1a1a] bg-[#080808] flex flex-col shrink-0 overflow-y-auto p-4 space-y-4 select-none"
          >
            <div className="flex items-center justify-between pb-2 border-b border-[#1a1a1a]">
              <span className="text-xs font-bold uppercase tracking-wider text-zinc-400 flex items-center space-x-1.5">
                <Boxes className="w-3.5 h-3.5 text-zinc-300" />
                <span>Node Inspector</span>
              </span>
              <button
                onClick={() => setSelectedNodeId(null)}
                className="text-zinc-400 hover:text-white text-xs"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold uppercase text-zinc-400 mb-1">
                  Component Label
                </label>
                <input
                  type="text"
                  value={(selectedNode.data as ArchitectureNodeData)?.label || ''}
                  onChange={(e) => updateSelectedNode({ label: e.target.value })}
                  className="w-full bg-[#141414] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-zinc-400 font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-400 mb-1">
                  Component Type
                </label>
                <select
                  value={(selectedNode.data as ArchitectureNodeData)?.type || 'default'}
                  onChange={(e) => updateSelectedNode({ type: e.target.value })}
                  className="w-full bg-[#141414] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-zinc-400"
                >
                  <option value="frontend">Frontend</option>
                  <option value="backend">Backend</option>
                  <option value="api">API</option>
                  <option value="service">Service</option>
                  <option value="database">Database</option>
                  <option value="queue">Queue / Cache</option>
                  <option value="storage">Storage</option>
                  <option value="auth">Auth</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-400 mb-1">
                  Technology Stack
                </label>
                <input
                  type="text"
                  value={(selectedNode.data as ArchitectureNodeData)?.technology || ''}
                  onChange={(e) => updateSelectedNode({ technology: e.target.value })}
                  placeholder="e.g. PostgreSQL, NestJS, React"
                  className="w-full bg-[#141414] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-zinc-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-zinc-400 mb-1">
                  Description
                </label>
                <textarea
                  value={(selectedNode.data as ArchitectureNodeData)?.description || ''}
                  onChange={(e) => updateSelectedNode({ description: e.target.value })}
                  rows={3}
                  className="w-full bg-[#141414] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-zinc-400 resize-none font-sans"
                />
              </div>

              {/* Requirement Linkage */}
              <div className="pt-2 border-t border-[#1a1a1a]">
                <label className="block text-xs font-bold uppercase text-zinc-300 mb-1 flex items-center space-x-1">
                  <LinkIcon className="w-3 h-3" />
                  <span>Linked Friday Requirement</span>
                </label>
                <select
                  value={(selectedNode.data as ArchitectureNodeData)?.requirementIdentifier || ''}
                  onChange={(e) => updateSelectedNode({ requirementIdentifier: e.target.value })}
                  className="w-full bg-[#141414] border border-[#262626] rounded-lg px-3 py-1.5 text-sm text-white focus:outline-none focus:border-zinc-400"
                >
                  <option value="">None (Unlinked)</option>
                  {requirements.map((r) => (
                    <option key={r.id} value={r.identifier}>
                      {r.identifier} — {r.title}
                    </option>
                  ))}
                </select>

                {(selectedNode.data as ArchitectureNodeData)?.requirementIdentifier && (
                  <div className="mt-2 p-2 rounded bg-[#161616] border border-[#262626] text-xs text-zinc-300 flex items-center justify-between">
                    <span>
                      Linked to {(selectedNode.data as ArchitectureNodeData)?.requirementIdentifier}
                    </span>
                    <button
                      onClick={() => setActiveTab('prd')}
                      className="text-xs underline hover:text-white"
                    >
                      View in PRD
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
