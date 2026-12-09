import { THEMES, type Theme } from '../hooks/useTheme'

export default function ThemePicker({ theme, onChange }: { theme: Theme; onChange: (t: Theme) => void }) {
  return (
    <label className="theme-picker">
      <span>Theme</span>
      <select value={theme} onChange={(e) => onChange(e.target.value as Theme)}>
        {THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
      </select>
    </label>
  )
}
