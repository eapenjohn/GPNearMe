import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useTheme, loadTheme, THEME_KEY } from './useTheme'
import ThemePicker from '../components/ThemePicker'

function Harness() {
  const { theme, setTheme } = useTheme()
  return <ThemePicker theme={theme} onChange={setTheme} />
}

afterEach(() => { delete document.documentElement.dataset.theme })

describe('themes', () => {
  it('follows the device by default and applies and remembers a choice', async () => {
    render(<Harness />)
    const select = screen.getByLabelText('Theme')
    expect(select).toHaveValue('system')
    expect(document.documentElement.dataset.theme).toBeUndefined()

    await userEvent.selectOptions(select, 'warm')
    expect(document.documentElement.dataset.theme).toBe('warm')
    expect(localStorage.getItem(THEME_KEY)).toBe('warm')

    await userEvent.selectOptions(select, 'system')
    expect(document.documentElement.dataset.theme).toBeUndefined()
  })

  it('restores a saved theme and ignores unknown or unreadable values', () => {
    localStorage.setItem(THEME_KEY, 'contrast')
    expect(loadTheme()).toBe('contrast')
    localStorage.setItem(THEME_KEY, 'neon')
    expect(loadTheme()).toBe('system')
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(loadTheme()).toBe('system')
  })
})
