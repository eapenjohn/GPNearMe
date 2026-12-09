import type { FormEvent } from 'react'
import { SPECIALTIES, RADII_MI } from '../config/specialties'

export interface SearchFormProps {
  specId: string
  onSpecId: (id: string) => void
  who: string
  onWho: (v: string) => void
  query: string
  onQuery: (v: string) => void
  radius: number
  onRadius: (r: number) => void
  loading: boolean
  onSearch: () => void
  onSearchHere: () => void
}

export default function SearchForm(props: SearchFormProps) {
  const { specId, onSpecId, who, onWho, query, onQuery, radius, onRadius, loading, onSearch, onSearchHere } = props
  const submit = (e: FormEvent) => { e.preventDefault(); onSearch() }
  return (
    <form className="search" onSubmit={submit}>
      <label className="field what">
        <span>Looking for</span>
        <select id="specialty" value={specId} onChange={(e) => onSpecId(e.target.value)}>
          {SPECIALTIES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select>
      </label>
      <label className="field who">
        <span>Doctor or practice name <em>(optional)</em></span>
        <input id="who" type="search" value={who} onChange={(e) => onWho(e.target.value)} placeholder="e.g. Dr Patel or Riverside" autoComplete="off" />
      </label>
      <label className="field where">
        <span>Postcode or town</span>
        <input id="postcode" value={query} onChange={(e) => onQuery(e.target.value)} placeholder="e.g. M1 1AE or Leeds" autoComplete="postal-code" />
      </label>
      <label className="field within">
        <span>Within</span>
        <select id="radius" value={radius} onChange={(e) => onRadius(Number(e.target.value))}>
          {RADII_MI.map((r) => <option key={r} value={r}>{r} mile{r > 1 ? 's' : ''}</option>)}
        </select>
      </label>
      <div className="actions">
        <button type="submit" className="primary" disabled={loading}>
          {loading ? 'Searching…' : 'Search'}
        </button>
        <button type="button" className="ghost" onClick={onSearchHere} disabled={loading}>Use my location</button>
      </div>
    </form>
  )
}
