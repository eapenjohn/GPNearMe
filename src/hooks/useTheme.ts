import { useEffect, useState } from 'react'

export const THEMES = [
  { id: 'system', label: 'Match my device' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'warm', label: 'Warm' },
  { id: 'contrast', label: 'High contrast' },
] as const

export type Theme = (typeof THEMES)[number]['id']
export const THEME_KEY = 'doctor-search:theme'

const isTheme = (v: unknown): v is Theme => THEMES.some((t) => t.id === v)

export function loadTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY)
    return isTheme(v) ? v : 'system'
  } catch {
    return 'system'
  }
}

/** The chosen theme, applied to <html data-theme> and remembered. "system" follows the OS light/dark setting. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(loadTheme)
  useEffect(() => {
    const root = document.documentElement
    if (theme === 'system') delete root.dataset.theme
    else root.dataset.theme = theme
    try { localStorage.setItem(THEME_KEY, theme) } catch { /* storage unavailable */ }
  }, [theme])
  return { theme, setTheme }
}
