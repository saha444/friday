'use client';

import { useEffect, useState } from 'react';
import { useViewport } from '@xyflow/react';
import { getSocket } from '../../lib/socket';
import { useCanvasStore } from '../../lib/canvas-store';
import { useWorkspaceStore } from '../../lib/store';
import type { CursorInfo, CanvasClickInfo } from '../../lib/canvas-types';

interface LiveCursor extends CursorInfo {
  /** Last-update timestamp — cursors go stale when the owner leaves. */
  at: number;
}

interface ClickRipple {
  id: string;
  x: number;
  y: number;
  color: string;
  at: number;
}

/** Cursors not updated within this window are hidden (owner left the page/band). */
const STALE_MS = 5000;
const RIPPLE_DURATION_MS = 800;

/**
 * Live cursors and interaction feedback of other crew members on the canvas.
 *
 * Each cursor is an arrow in the member's band-scoped signature color
 * with their name, profile picture, activity status, and click ripples,
 * matching modern collaborative canvas patterns (Figma/Miro/Friday).
 */
export default function CursorsOverlay({
  bandId,
  activePageId,
}: {
  bandId: string;
  activePageId: string | null;
}) {
  const viewport = useViewport();
  const presence = useCanvasStore((s) => s.presence);
  const user = useWorkspaceStore((s) => s.user);
  const [cursors, setCursors] = useState<Record<string, LiveCursor>>({});
  const [ripples, setRipples] = useState<ClickRipple[]>([]);

  useEffect(() => {
    const socket = getSocket();

    const onCursor = (data: CursorInfo) => {
      if (data.bandId !== bandId) return;
      if (data.userId === user?.id) return; // my own pointer is the OS cursor
      if (data.x == null || data.y == null) {
        setCursors((prev) => {
          if (!prev[data.userId]) return prev;
          const next = { ...prev };
          delete next[data.userId];
          return next;
        });
        return;
      }
      setCursors((prev) => ({ ...prev, [data.userId]: { ...data, at: Date.now() } }));
    };

    const onClick = (data: CanvasClickInfo) => {
      if (data.bandId !== bandId || data.pageId !== activePageId) return;
      if (data.userId === user?.id) return;
      const ripple: ClickRipple = {
        id: `ripple-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: data.x,
        y: data.y,
        color: data.color || '#a855f7',
        at: Date.now(),
      };
      setRipples((prev) => [...prev.slice(-10), ripple]);
    };

    socket.on('canvas:cursor', onCursor);
    socket.on('canvas:click', onClick);

    // Prune stale cursors & finished ripples
    const prune = setInterval(() => {
      const now = Date.now();
      setCursors((prev) => {
        const keys = Object.keys(prev);
        if (keys.every((k) => now - prev[k].at < STALE_MS)) return prev;
        const next: Record<string, LiveCursor> = {};
        for (const k of keys) {
          if (now - prev[k].at < STALE_MS) next[k] = prev[k];
        }
        return next;
      });

      setRipples((prev) => prev.filter((r) => now - r.at < RIPPLE_DURATION_MS));
    }, 500);

    return () => {
      socket.off('canvas:cursor', onCursor);
      socket.off('canvas:click', onClick);
      clearInterval(prune);
    };
  }, [bandId, activePageId, user?.id]);

  // Only render cursors that belong to this band and who is on the same page.
  // When presenceIds has arrived, verify membership; during reload hydration,
  // rely on the recent socket timestamp (STALE_MS) so cursors never vanish on refresh.
  const presenceIds = new Set(presence.map((p) => p.userId));
  const visible = Object.values(cursors).filter(
    (c) =>
      c.bandId === bandId &&
      c.pageId === activePageId &&
      (presenceIds.size === 0 || presenceIds.has(c.userId)),
  );

  const now = Date.now();

  return (
    <div className="absolute inset-0 z-20 pointer-events-none overflow-hidden select-none">
      {/* Click ripple animations */}
      {ripples.map((r) => {
        const left = r.x * viewport.zoom + viewport.x;
        const top = r.y * viewport.zoom + viewport.y;
        return (
          <div
            key={r.id}
            className="absolute pointer-events-none -translate-x-1/2 -translate-y-1/2"
            style={{ left, top }}
          >
            <span
              className="block rounded-full animate-ping opacity-75"
              style={{
                width: 32 * viewport.zoom,
                height: 32 * viewport.zoom,
                backgroundColor: r.color,
                boxShadow: `0 0 12px ${r.color}`,
              }}
            />
          </div>
        );
      })}

      {/* Live teammate cursors */}
      {visible.map((c) => {
        const left = (c.x as number) * viewport.zoom + viewport.x;
        const top = (c.y as number) * viewport.zoom + viewport.y;
        const isIdle = now - c.at > 3000;

        return (
          <div
            key={c.userId}
            className={`absolute will-change-transform transform-gpu transition-opacity duration-300 ${
              isIdle ? 'opacity-65' : 'opacity-100'
            }`}
            style={{
              left,
              top,
              transition: 'left 60ms cubic-bezier(0,0,0.2,1), top 60ms cubic-bezier(0,0,0.2,1), opacity 300ms ease',
            }}
          >
            {/* Figma-style SVG cursor arrow */}
            <svg width="22" height="24" viewBox="0 0 20 22" className="drop-shadow-lg">
              <path
                d="M4 2 L4 18 L8 14 L10.8 20 L13.8 18.6 L11 12.6 L16.5 12 Z"
                fill={c.color}
                stroke="white"
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            </svg>

            {/* Crew member identity pill */}
            <div
              className="flex items-center gap-1.5 rounded-full pl-0.5 pr-2.5 py-0.5 mt-0.5 shadow-lg border border-white/30 backdrop-blur-sm"
              style={{ backgroundColor: c.color }}
            >
              {c.avatarUrl ? (
                <img
                  src={c.avatarUrl}
                  alt=""
                  className="w-4 h-4 rounded-full object-cover bg-white/20"
                />
              ) : (
                <span className="w-4 h-4 rounded-full bg-white/25 flex items-center justify-center text-[8px] font-black text-white leading-none">
                  {c.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="text-[10px] font-bold text-white leading-none whitespace-nowrap drop-shadow">
                {c.name}
              </span>
              {c.status && (
                <span className="text-[9px] font-medium text-white/90 bg-black/20 rounded px-1 py-0.2 leading-none whitespace-nowrap">
                  {c.status}
                </span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
