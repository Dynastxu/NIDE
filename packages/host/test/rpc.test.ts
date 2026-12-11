import { describe, expect, it } from 'vitest'
import type { RpcResponse } from '@nide/core/contracts/host-rpc.ts'
import { RpcRegistry, createRpcRegistry, type HostPortLike } from '@nide/host'

/** 假端口：收集 host 发出的回包。 */
function fakePort(): { port: HostPortLike; sent: RpcResponse[] } {
  const sent: RpcResponse[] = []
  return {
    sent,
    port: {
      postMessage: (message) => sent.push(message as RpcResponse),
      on: () => {}
    }
  }
}

function request(overrides: Partial<{ namespace: string; method: string; args: unknown[] }> = {}) {
  return {
    type: 'rpc' as const,
    id: 'r1',
    namespace: overrides.namespace ?? 'project',
    method: overrides.method ?? 'list',
    args: overrides.args ?? []
  }
}

describe('RpcRegistry', () => {
  it('分发到 handler 并回成功包', async () => {
    const { port, sent } = fakePort()
    const registry = new RpcRegistry({ send: port.postMessage })

    registry.register('project', { list: async () => ['a'] })
    await registry.handle(request())

    expect(sent).toEqual([{ type: 'rpc-response', id: 'r1', ok: true, result: ['a'] }])
  })

  it('参数按顺序交给 handler', async () => {
    const { port } = fakePort()
    const registry = new RpcRegistry({ send: port.postMessage })
    let received: unknown[] = []
    registry.register('demo', {
      echo: (...args) => {
        received = args
        return args
      }
    })
    await registry.handle(request({ namespace: 'demo', method: 'echo', args: [1, 'x'] }))
    expect(received).toEqual([1, 'x'])
  })

  it('未注册的命名空间回 unknown_namespace', async () => {
    const { port, sent } = fakePort()
    const registry = new RpcRegistry({ send: port.postMessage })
    await registry.handle(request({ namespace: 'nope' }))
    expect(sent[0]).toMatchObject({ ok: false, error: { code: 'unknown_namespace' } })
  })

  it('未注册的方法回 unknown_method', async () => {
    const { port, sent } = fakePort()
    const registry = new RpcRegistry({ send: port.postMessage })
    registry.register('project', {})
    await registry.handle(request({ method: 'nope' }))
    expect(sent[0]).toMatchObject({ ok: false, error: { code: 'unknown_method' } })
  })

  it('handler 抛错回 handler_error，并通知 onError', async () => {
    const { port, sent } = fakePort()
    const errors: unknown[] = []
    const registry = new RpcRegistry({ send: port.postMessage, onError: (e) => errors.push(e) })
    registry.register('project', {
      boom: () => {
        throw new Error('炸了')
      }
    })

    await registry.handle(request({ method: 'boom' }))

    expect(sent[0]).toMatchObject({ ok: false, error: { code: 'handler_error', message: '炸了' } })
    expect(errors).toHaveLength(1)
  })

  it('重复注册同名命名空间会抛错', () => {
    const { port } = fakePort()
    const registry = new RpcRegistry({ send: port.postMessage })
    registry.register('project', {})
    expect(() => registry.register('project', {})).toThrow()
  })

  it('非 RPC 帧直接丢弃', async () => {
    const { port, sent } = fakePort()
    const registry = new RpcRegistry({ send: port.postMessage })
    await registry.handle({ hello: 'world' })
    await registry.handle(null)
    expect(sent).toHaveLength(0)
  })

  it('注销后回 unknown_namespace', async () => {
    const { port, sent } = fakePort()
    const registry = new RpcRegistry({ send: port.postMessage })
    registry.register('project', { list: () => [] })
    registry.unregister('project')
    expect(registry.has('project')).toBe(false)
    await registry.handle(request())
    expect(sent[0]).toMatchObject({ ok: false, error: { code: 'unknown_namespace' } })
  })
})

describe('createRpcRegistry', () => {
  it('接上端口时调用 start()，入站帧能被分发', async () => {
    let started = false
    let listener: ((event: { data: unknown }) => void) | undefined
    const sent: RpcResponse[] = []
    const port: HostPortLike = {
      postMessage: (message) => sent.push(message as RpcResponse),
      on: (_event, next) => {
        listener = next
      },
      start: () => {
        started = true
      }
    }

    const registry = createRpcRegistry(port)
    registry.register('demo', { ping: () => 'pong' })
    listener?.({ data: request({ namespace: 'demo', method: 'ping' }) })
    await Promise.resolve()

    expect(started).toBe(true)
    expect(sent[0]).toMatchObject({ ok: true, result: 'pong' })
  })
})
