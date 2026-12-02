'use client';

import React from 'react';

interface LoadingBufferProps {
  label: string;
  sublabel?: string;
  progress?: number;
  fullScreen?: boolean;
}

export default function LoadingBuffer({
  label,
  sublabel,
  fullScreen = true,
}: LoadingBufferProps) {
  return (
    <div
      className={`${
        fullScreen ? 'h-screen w-screen' : 'h-full w-full flex-1'
      } bg-[#000000] flex flex-col items-center justify-center px-6 space-y-4 select-none`}
    >
      <div className="flex items-center space-x-0.5">
        <span className="font-inconsolata font-black text-3xl tracking-tighter text-white">
          fri
        </span>
        <span className="w-2 h-2 rounded-full bg-[#C4B5FD] shadow-[0_0_8px_#C4B5FD] mt-1" />
      </div>

      <div className="w-5 h-5 rounded-full border-2 border-zinc-800 border-t-zinc-300 animate-spin" />

      <div className="text-center space-y-1">
        <p className="text-xs font-mono text-zinc-300 tracking-wide">{label}</p>
        {sublabel && <p className="text-[11px] text-zinc-500">{sublabel}</p>}
      </div>
    </div>
  );
}
