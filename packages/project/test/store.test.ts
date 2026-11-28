import { describe, expect, it } from 'vitest'
import {
  MAX_RECENT_PROJECTS,
  emptyStore,
  parseStoreData,
  pathKey,
  RecentProjectsStore,
  type ProjectRecord
} from '@nide/project'

function record(index: number): ProjectRecord {
  return { path: `D:\\book-${index}`, name: `book-${index}`, openedAt: index }
}

describe('parseStoreData', () => {
  it('坏条目直接丢，不拒绝整份文件', () => {
    const data = parseStoreData({
      projects: [{ path: 'D:\\a', name: 'a', openedAt: 1 }, { nope: true }, null, { path: '' }],
      current: 'D:\\a'
    })
    expect(data.projects).toEqual([{ path: 'D:\\a', name: 'a', openedAt: 1 }])
    expect(data.current).toBe('D:\\a')
  })

  it('不是对象时给空存储', () => {
    expect(parseStoreData('nope')).toEqual(emptyStore())
  })
})

describe('RecentProjectsStore.remember', () => {
  it('置顶 + 去重 + 截断', () => {
    let data = emptyStore()
    for (let i = 0; i < MAX_RECENT_PROJECTS + 3; i += 1) {
      data = RecentProjectsStore.remember(data, record(i))
    }
    expect(data.projects).toHaveLength(MAX_RECENT_PROJECTS)
    expect(data.projects[0]?.path).toBe(record(MAX_RECENT_PROJECTS + 2).path)

    data = RecentProjectsStore.remember(data, record(0))
    expect(data.projects[0]?.path).toBe(record(0).path)
    expect(data.projects.filter((item) => item.path === record(0).path)).toHaveLength(1)
  })

  it('current 跟着最近一次打开走', () => {
    const data = RecentProjectsStore.remember(emptyStore(), record(1))
    expect(data.current).toBe(record(1).path)
  })
})

describe('pathKey', () => {
  it('Windows 上忽略大小写', () => {
    const key = pathKey('D:\\Book')
    expect(key).toBe(process.platform === 'win32' ? 'd:\\book' : 'D:\\Book')
  })
})
