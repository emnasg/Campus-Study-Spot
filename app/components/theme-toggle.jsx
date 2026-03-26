'use client'; // Required: this component uses browser-only APIs (localStorage, matchMedia).

import { useEffect, useState } from 'react'; // React hooks for state and side effects.

const STORAGE_KEY = 'theme-preference'; // localStorage key for persisted manual theme choice.
const DARK_QUERY = '(prefers-color-scheme: dark)'; // OS/browser dark-mode media query.

function getSystemTheme() {
  // Returns "dark" if OS prefers dark mode, otherwise "light".
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light';
}

function getInitialTheme() {
  // During SSR, return a safe fallback and resolve real preference on client hydration.
  if (typeof window === 'undefined') return 'light';
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved === 'dark' || saved === 'light' ? saved : getSystemTheme();
}

export default function ThemeToggle() {
  // Lazy initializer reads stored/system preference without setState in an effect.
  const [theme, setTheme] = useState(getInitialTheme);
  const canShowActionLabel = typeof window !== 'undefined';

  useEffect(() => {
    // Sync React theme state to the <html> element for CSS selectors.
    document.documentElement.setAttribute('data-theme', theme);
    // Helps native controls (inputs, scrollbars in supporting browsers) match theme.
    document.documentElement.style.colorScheme = theme;
  }, [theme]); // Re-run when theme changes.

  useEffect(() => {
    // If user has a saved manual preference, do not auto-follow system changes.
    if (localStorage.getItem(STORAGE_KEY)) return;

    const media = window.matchMedia(DARK_QUERY); // Listen for OS theme changes.
    const onChange = (e) => setTheme(e.matches ? 'dark' : 'light'); // Update theme on OS change.

    media.addEventListener('change', onChange); // Attach listener.
    return () => media.removeEventListener('change', onChange); // Cleanup on unmount.
  }, []); // Setup once.

  function toggleTheme() {
    // Toggle between dark/light, then persist as manual override.
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    localStorage.setItem(STORAGE_KEY, next);
  }

  // suppressHydrationWarning prevents SSR/client label mismatch warnings.
  return (
    <button className="theme-toggle" type="button" onClick={toggleTheme} suppressHydrationWarning>
      {canShowActionLabel ? (theme === 'dark' ? '☀️ Light' : '🌙 Dark') : '🌓 Theme'}
    </button>
  );
}
