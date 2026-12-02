'use client';

import React, { useEffect, useState } from 'react';
import { Sun, Moon } from 'lucide-react';

export default function ThemeToggle({
  variant = 'rail',
}: {
  variant?: 'rail' | 'inline' | 'init';
}) {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');

  useEffect(() => {
    const saved = localStorage.getItem('friday-theme') as 'dark' | 'light' | null;
    const initial = saved === 'light' ? 'light' : 'dark';
    setTheme(initial);
    document.documentElement.setAttribute('data-theme', initial);
    document.documentElement.classList.toggle('dark', initial === 'dark');
  }, []);

  if (variant === 'init') return null;

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem('friday-theme', next);
    document.documentElement.setAttribute('data-theme', next);
    document.documentElement.classList.toggle('dark', next === 'dark');
  };

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={toggle}
        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className="w-10 h-10 rounded-full bg-[#0f0f0f] hover:bg-[#1c1c1c] border border-[#262626] hover:border-[#404040] text-neutral-300 hover:text-white flex items-center justify-center transition-all duration-200 cursor-pointer shrink-0"
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4 text-amber-300" />
        ) : (
          <Moon className="w-4 h-4 text-violet-300" />
        )}
      </button>
    );
  }

  return (
    <div className="relative group flex items-center justify-center w-full">
      <button
        type="button"
        onClick={toggle}
        title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
        className="w-10 h-10 rounded-full bg-[#0f0f0f] hover:bg-[#1c1c1c] border border-[#262626] hover:border-[#404040] text-neutral-300 hover:text-white flex items-center justify-center transition-all duration-200 cursor-pointer"
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4 text-amber-300" />
        ) : (
          <Moon className="w-4 h-4 text-violet-300" />
        )}
      </button>
      <div className="absolute left-[76px] px-3 py-1.5 rounded-md bg-[#141414] text-white text-[13px] font-semibold whitespace-nowrap shadow-2xl border border-[#2a2a2a] opacity-0 pointer-events-none group-hover:opacity-100 transition-opacity z-50">
        {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
      </div>
    </div>
  );
}
