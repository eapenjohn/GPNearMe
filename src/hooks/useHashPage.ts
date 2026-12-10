import { useEffect, useState } from 'react'

export const PAGES = ['privacy', 'terms'] as const
export type Page = (typeof PAGES)[number]

/** "#privacy" -> "privacy"; anything else -> null (the search page). */
export function pageFromHash(hash: string): Page | null {
  const id = hash.replace(/^#\/?/, '')
  return (PAGES as readonly string[]).includes(id) ? (id as Page) : null
}

/** Which info page the URL hash points at, kept in sync with the back button. */
export function useHashPage(): Page | null {
  const [page, setPage] = useState(() => pageFromHash(location.hash))
  useEffect(() => {
    const onChange = () => {
      setPage(pageFromHash(location.hash))
      window.scrollTo?.(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return page
}
