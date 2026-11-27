import { describe, expect, it } from 'vitest'
import { isWindowId, WINDOW_ARG_PREFIX, WINDOW_CHANNELS } from '@nide/core/contracts/window.ts'

describe('window id', () => {
  it('接受非空、无空白的字符串', () => {
    expect(isWindowId('main')).toBe(true)
    expect(isWindowId('window-error')).toBe(true)
  })

  it('拒绝空串、空白与非字符串', () => {
    expect(isWindowId('')).toBe(false)
    expect(isWindowId('main window')).toBe(false)
    expect(isWindowId(undefined)).toBe(false)
    expect(isWindowId(42)).toBe(false)
  })
})

describe('建窗参数', () => {
  it('前缀可以直接拼出 argv', () => {
    expect(`${WINDOW_ARG_PREFIX}settings`).toBe('--nide-window=settings')
  })
})

describe('窗口通道', () => {
  it('通道名互不重复', () => {
    const names = Object.values(WINDOW_CHANNELS)
    expect(new Set(names).size).toBe(names.length)
  })
})
