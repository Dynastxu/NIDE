import { describe, expect, it } from 'vitest'
import {
  DEFAULT_MENU_GROUP,
  MenuRegistry,
  TitleBarViewRegistry,
  groupMenuItems,
  sortMenuItems,
  type MenuItem
} from '../src/index.ts'
import { ShortcutConflictError, ShortcutRegistry, formatShortcut } from '../src/index.ts'
import { defineTemplate } from '../src/index.ts'

describe('菜单分组与排序', () => {
  const items: MenuItem[] = [
    { id: 'b1', label: 'b1', group: 'b', priority: 5 },
    { id: 'a1', label: 'a1', group: 'a', priority: 10 },
    { id: 'u1', label: 'u1', priority: 20 },
    { id: 'a2', label: 'a2', group: 'a', priority: 1 },
    { id: 'b2', label: 'b2', group: 'b', priority: 5 },
    { id: 'u2', label: 'u2', priority: 0 }
  ]

  it('组按组内最高 priority 降序，组内按 priority 降序，同权重保持原顺序', () => {
    const groups = groupMenuItems(items)
    expect(groups.map((group) => group.id)).toEqual([DEFAULT_MENU_GROUP, 'a', 'b'])
    expect(groups[0]?.items.map((item) => item.id)).toEqual(['u1', 'u2'])
    expect(groups[1]?.items.map((item) => item.id)).toEqual(['a1', 'a2'])
    expect(groups[2]?.items.map((item) => item.id)).toEqual(['b1', 'b2'])
  })

  it('拍平顺序与分组一致', () => {
    expect(sortMenuItems(items).map((item) => item.id)).toEqual([
      'u1',
      'u2',
      'a1',
      'a2',
      'b1',
      'b2'
    ])
  })

  it('子菜单也按同一规则排序', () => {
    const sorted = sortMenuItems([
      {
        id: 'parent',
        label: 'parent',
        submenu: [
          { id: 'child-low', label: 'low', priority: 1 },
          { id: 'child-high', label: 'high', priority: 10 }
        ]
      }
    ])
    expect(sorted[0]?.submenu?.map((item) => item.id)).toEqual(['child-high', 'child-low'])
  })
})

describe('MenuRegistry', () => {
  it('顶栏按 priority 降序，支持往同一 id 合并条目；撤销只移除自己的贡献', () => {
    const registry = new MenuRegistry(new ShortcutRegistry())
    const disposeA = registry.register({
      id: 'a',
      title: 'A',
      priority: 10,
      items: [{ id: 'a-low', label: 'a-low', priority: 1 }]
    })
    const disposeB = registry.register({
      id: 'b',
      title: 'B',
      priority: 20,
      items: [{ id: 'b-1', label: 'b-1' }]
    })
    expect(registry.topLevel().map((menu) => menu.id)).toEqual(['b', 'a'])

    const disposeA2 = registry.register({
      id: 'a',
      items: [{ id: 'a-high', label: 'a-high', priority: 100 }]
    })
    expect(registry.topLevel().map((menu) => menu.id)).toEqual(['b', 'a'])
    expect(registry.get('a')?.items.map((item) => item.id)).toEqual(['a-high', 'a-low'])
    expect(registry.get('a')?.title).toBe('A')

    disposeA2()
    expect(registry.get('a')?.items.map((item) => item.id)).toEqual(['a-low'])
    disposeA()
    expect(registry.get('a')).toBeUndefined()
    disposeB()
    expect(registry.topLevel()).toEqual([])
  })

  it('没有 title 的菜单是右键菜单：可以注册与插入，但不出现在顶栏', () => {
    const registry = new MenuRegistry(new ShortcutRegistry())
    registry.register({ id: 'context.explorer', items: [{ id: 'rename', label: 'Rename' }] })
    expect(registry.topLevel()).toEqual([])
    expect(registry.get('context.explorer')?.items.map((item) => item.id)).toEqual(['rename'])
  })

  it('带 action 的条目自动注册快捷键，撤销菜单时释放快捷键；冲突时整个注册回滚', () => {
    const shortcuts = new ShortcutRegistry()
    const registry = new MenuRegistry(shortcuts)
    let runs = 0
    const dispose = registry.register({
      id: 'project',
      title: 'Project',
      items: [
        {
          id: 'project.open',
          label: 'Open',
          shortcut: 'Mod+O',
          action: () => {
            runs += 1
          }
        }
      ]
    })
    expect(shortcuts.get('project.open')?.display).toBe('Ctrl+O')

    expect(() =>
      registry.register({
        id: 'other',
        title: 'Other',
        items: [
          {
            id: 'other.open',
            label: 'Open other',
            shortcut: 'Mod+O',
            action: () => {}
          }
        ]
      })
    ).toThrow(ShortcutConflictError)
    expect(registry.get('other')).toBeUndefined()

    const event = {
      key: 'o',
      ctrlKey: true,
      altKey: false,
      shiftKey: false,
      metaKey: false,
      target: null,
      defaultPrevented: false,
      preventDefault: () => {}
    } as unknown as KeyboardEvent
    expect(shortcuts.handleKeyDown(event)).toBe(true)
    expect(runs).toBe(1)

    dispose()
    expect(registry.get('project')).toBeUndefined()
    expect(shortcuts.get('project.open')).toBeUndefined()
  })
})

describe('TitleBarViewRegistry', () => {
  const A = defineTemplate({ name: 'A' }, () => <span>A</span>)
  const B = defineTemplate({ name: 'B' }, () => <span>B</span>)
  const C = defineTemplate({ name: 'C' }, () => <span>C</span>)

  it('按区域收集并按 priority 降序（大的靠左），同权重按注册顺序', () => {
    const registry = new TitleBarViewRegistry()
    const disposeA = registry.register({ id: 'a', region: 'left', priority: 1, component: A })
    registry.register({ id: 'b', region: 'left', priority: 10, component: B })
    registry.register({ id: 'c', region: 'left', priority: 1, component: C })
    registry.register({ id: 'r', region: 'right', component: C })
    expect(registry.list('left')).toEqual([B, A, C])
    expect(registry.list('right')).toEqual([C])
    expect(registry.list('center')).toEqual([])

    disposeA()
    expect(registry.list('left')).toEqual([B, C])
  })

  it('重复 id 抛错，订阅在注册与撤销时通知', () => {
    const registry = new TitleBarViewRegistry()
    let calls = 0
    registry.subscribe(() => {
      calls += 1
    })
    const dispose = registry.register({ id: 'a', region: 'center', component: A })
    expect(() => registry.register({ id: 'a', region: 'center', component: B })).toThrow()
    dispose()
    dispose()
    expect(calls).toBe(2)
  })
})

describe('ShortcutRegistry', () => {
  const event = (key: string, options: Partial<KeyboardEvent> = {}): KeyboardEvent =>
    ({
      key,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
      metaKey: false,
      target: null,
      defaultPrevented: false,
      preventDefault: () => {},
      ...options
    }) as unknown as KeyboardEvent

  it('把 Mod 按平台展开并格式化', () => {
    expect(formatShortcut('Mod+Shift+O', false)).toBe('Ctrl+Shift+O')
    expect(formatShortcut('Mod+Shift+O', true)).toBe('Cmd+Shift+O')
    expect(formatShortcut('alt+space', false)).toBe('Alt+Space')
  })

  it('冲突检测：不同 id 争同一按键抛 ShortcutConflictError', () => {
    const registry = new ShortcutRegistry()
    registry.register({ id: 'a', keys: 'Ctrl+K', run: () => {} })
    expect(() => registry.register({ id: 'b', keys: 'Mod+K', run: () => {} })).toThrow(
      ShortcutConflictError
    )
    expect(registry.list().map((item) => item.id)).toEqual(['a'])
  })

  it('同一 id 重新注册是热替换，旧撤销函数不会误删新绑定', () => {
    const registry = new ShortcutRegistry()
    const disposeOld = registry.register({ id: 'a', keys: 'Ctrl+K', run: () => {} })
    const disposeNew = registry.register({ id: 'a', keys: 'Ctrl+L', run: () => {} })
    disposeOld()
    expect(registry.get('a')?.display).toBe('Ctrl+L')
    disposeNew()
    expect(registry.get('a')).toBeUndefined()
  })

  it('handleKeyDown 匹配并 preventDefault；输入控件内默认不触发，可显式允许', () => {
    const registry = new ShortcutRegistry()
    let runs = 0
    registry.register({ id: 'a', keys: 'Ctrl+K', run: () => (runs += 1) })
    registry.register({ id: 'editor', keys: 'Ctrl+E', run: () => (runs += 10) })

    const handled = event('k', { ctrlKey: true })
    expect(registry.handleKeyDown(handled)).toBe(true)
    expect(runs).toBe(1)

    const input = { tagName: 'INPUT', isContentEditable: false } as unknown as EventTarget
    expect(registry.handleKeyDown(event('k', { ctrlKey: true, target: input }))).toBe(false)
    expect(runs).toBe(1)

    registry.register({
      id: 'editor',
      keys: 'Ctrl+E',
      run: () => (runs += 10),
      allowInEditable: true
    })
    expect(registry.handleKeyDown(event('e', { ctrlKey: true, target: input }))).toBe(true)
    expect(runs).toBe(11)
  })

  it('按窗口隔离：两个独立实例的注册互不可见', () => {
    const windowA = new ShortcutRegistry()
    const windowB = new ShortcutRegistry()
    windowA.register({ id: 'same', keys: 'Ctrl+K', run: () => {} })
    expect(() => windowB.register({ id: 'other', keys: 'Ctrl+K', run: () => {} })).not.toThrow()
    expect(windowA.get('other')).toBeUndefined()
    expect(windowB.get('other')).toBeDefined()
  })
})
