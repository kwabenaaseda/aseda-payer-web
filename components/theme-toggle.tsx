'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    let theme = document.documentElement.dataset.theme;
    try {
      const savedTheme = localStorage.getItem('aseda-theme');
      if (savedTheme === 'light' || savedTheme === 'dark') theme = savedTheme;
    } catch {
      // Keep the system-selected theme when storage is unavailable.
    }
    if (theme !== 'light' && theme !== 'dark') {
      theme =
        typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : 'light';
    }
    document.documentElement.dataset.theme = theme;
    setIsDark(theme === 'dark');
  }, []);

  function toggleTheme() {
    const nextTheme = isDark ? 'light' : 'dark';
    document.documentElement.dataset.theme = nextTheme;
    setIsDark(nextTheme === 'dark');
    try {
      localStorage.setItem('aseda-theme', nextTheme);
    } catch {
      // Keep the in-memory theme even when storage is unavailable.
    }
  }

  return (
    <button
      type="button"
      aria-label={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      title={`Switch to ${isDark ? 'light' : 'dark'} theme`}
      onClick={toggleTheme}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-control border border-line bg-surface text-ink-2 transition-colors duration-150 hover:bg-surface-2 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
    >
      {isDark ? <Sun className="h-[18px] w-[18px]" aria-hidden="true" /> : <Moon className="h-[18px] w-[18px]" aria-hidden="true" />}
    </button>
  );
}
