'use client';

import { useId } from 'react';

/**
 * Gemini mark — the four-point sparkle with the brand gradient, used beside
 * "Ask Gemini" labels. Sized via className to match the surrounding icon
 * (keeps button sizes unchanged).
 */
export default function GeminiIcon({ className = 'w-4 h-4' }: { className?: string }) {
  const gradId = `gemini-${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient
          id={gradId}
          x1="4"
          y1="20"
          x2="20"
          y2="4"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#1F6FEB" />
          <stop offset="0.5" stopColor="#9B72F7" />
          <stop offset="1" stopColor="#D96570" />
        </linearGradient>
      </defs>
      <path
        d="M12 1.75 L14.85 9.15 L22.25 12 L14.85 14.85 L12 22.25 L9.15 14.85 L1.75 12 L9.15 9.15 Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}
