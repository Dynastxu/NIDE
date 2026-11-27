import { describe, expect, it } from 'vitest'
import { projectNameFromPath } from '@nide/core/domain/project.ts'

describe('projectNameFromPath', () => {
  it('取 Windows 路径的最后一段', () => {
    expect(projectNameFromPath('D:\\Novel\\My Story')).toBe('My Story')
  })

  it('取 POSIX 路径的最后一段', () => {
    expect(projectNameFromPath('/home/me/novel')).toBe('novel')
  })

  it('忽略末尾斜杠', () => {
    expect(projectNameFromPath('/home/me/novel/')).toBe('novel')
    expect(projectNameFromPath('D:\\Novel\\My Story\\\\')).toBe('My Story')
  })

  it('只有分隔符时原样返回，永远不返回空字符串', () => {
    expect(projectNameFromPath('/')).toBe('/')
    expect(projectNameFromPath('///')).toBe('///')
  })

  it('盘符根的名字是盘符本身', () => {
    expect(projectNameFromPath('D:\\')).toBe('D:')
  })
})
