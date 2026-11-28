import { describe, expect, it } from 'vitest'
import { ERROR_WINDOW_ID, type WindowDescriptor } from '@nide/core/contracts/window.ts'
import {
  PROJECT_WINDOW_ID,
  WELCOME_WINDOW_ID,
  WindowsService,
  startupWindowId
} from '@nide/windows-launcher'

function descriptor(id: string, width = 1200, height = 800): WindowDescriptor {
  return { id, width, height }
}

function serviceWith(...ids: string[]): WindowsService {
  const service = new WindowsService()
  for (const id of ids) service.register(descriptor(id))
  return service
}

describe('startupWindowId', () => {
  it('有项目开项目窗口，没有开欢迎窗口', () => {
    expect(startupWindowId(true)).toBe(PROJECT_WINDOW_ID)
    expect(startupWindowId(false)).toBe(WELCOME_WINDOW_ID)
  })
})

describe('WindowsService.register', () => {
  it('注册后能列出，注销后消失', () => {
    const service = new WindowsService()
    const dispose = service.register(descriptor('window-a'))
    expect(service.list().map((item) => item.id)).toEqual(['window-a'])
    dispose()
    expect(service.list()).toEqual([])
  })

  it('id 重复抛错', () => {
    const service = serviceWith('window-a')
    expect(() => service.register(descriptor('window-a'))).toThrow('已注册')
  })
})

describe('WindowsService.plan', () => {
  it('已注册 → direct', () => {
    const service = serviceWith('window-a')
    expect(service.plan('window-a')).toMatchObject({ kind: 'direct', window: { id: 'window-a' } })
  })

  it('未注册但有错误窗口 → fallback，并带 missing', () => {
    const service = serviceWith(ERROR_WINDOW_ID)
    const plan = service.plan('window-nope')
    expect(plan).toMatchObject({
      kind: 'fallback',
      missing: 'window-nope',
      window: { id: ERROR_WINDOW_ID }
    })
  })

  it('连错误窗口都没有 → fatal', () => {
    expect(serviceWith().plan('window-a')).toEqual({ kind: 'fatal', missing: 'window-a' })
  })
})

describe('WindowsService.startup', () => {
  it('有项目时开项目窗口', () => {
    const service = serviceWith(PROJECT_WINDOW_ID, WELCOME_WINDOW_ID, ERROR_WINDOW_ID)
    expect(service.startup(true)).toMatchObject({
      kind: 'direct',
      window: { id: PROJECT_WINDOW_ID }
    })
  })

  it('没有项目时开欢迎窗口', () => {
    const service = serviceWith(PROJECT_WINDOW_ID, WELCOME_WINDOW_ID, ERROR_WINDOW_ID)
    expect(service.startup(false)).toMatchObject({
      kind: 'direct',
      window: { id: WELCOME_WINDOW_ID }
    })
  })

  it('目标窗口没装但有错误窗口 → 回退', () => {
    const service = serviceWith(ERROR_WINDOW_ID)
    expect(service.startup(true)).toMatchObject({
      kind: 'fallback',
      missing: PROJECT_WINDOW_ID,
      window: { id: ERROR_WINDOW_ID }
    })
  })

  it('什么都没有 → fatal（启动链路崩溃）', () => {
    expect(serviceWith().startup(false)).toEqual({ kind: 'fatal', missing: WELCOME_WINDOW_ID })
  })
})
