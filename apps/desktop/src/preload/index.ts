import process from 'node:process'
import { contextBridge, ipcRenderer } from 'electron'
import { DIALOG_CHANNELS } from '@nide/core/contracts/dialog.ts'
import { HOST_PORT_CHANNEL, isRpcResponse } from '@nide/core/contracts/host-rpc.ts'
import {
  PROJECT_ARG_PREFIX,
  WINDOW_ARG_PREFIX,
  WINDOW_CHANNELS,
  type WindowAction,
  type WindowOpenRequest,
  type WindowState
} from '@nide/core/contracts/window.ts'

/**
 * preload：把 RPC 桥暴露成 `window.nideHost`，并把启动信息交给渲染进程。
 *
 * 约定（ADR 0017）：窗口 id 必须在**首帧之前**确定，所以走 `additionalArguments` 同步读。
 * 端口是异步到的：`invoke` 会**排队等端口**，而不是立刻失败——渲染进程往往在挂载时
 * 就发第一次请求（比如欢迎页的 `project.list`）。
 *
 * 这里**不写业务**，也不暴露通道名。
 */

/**
 * 渲染进程侧 MessagePort 的最小子集。
 *
 * 不直接用 DOM 的 `MessagePort` 类型：node 编译单元不开 DOM lib，而这里只需要这三个成员。
 */
interface BridgePort {
  postMessage(message: unknown): void
  onmessage: ((event: { data: unknown }) => void) | null
  start(): void
}

/** 失败原因前缀。 */
const REASON_ARG_PREFIX = '--nide-reason='

/** 等端口的超时：主进程挂了就别让界面一直转圈。 */
const PORT_TIMEOUT_MS = 10_000

/**
 * 从 argv 里读一个前缀参数。
 *
 * @param argv - `process.argv`
 * @param prefix - 形如 `--nide-window=`
 * @returns 去掉前缀的值；没有时为 `undefined`
 */
function readArg(argv: readonly string[], prefix: string): string | undefined {
  const hit = argv.find((arg) => arg.startsWith(prefix))
  return hit ? hit.slice(prefix.length) : undefined
}

/** 端口；没到时为 `null`。 */
let port: BridgePort | null = null

/** 等端口的调用（并发发起时全部排队，端口到达一起结算）。 */
interface PortWaiter {
  readonly resolve: (port: BridgePort) => void
  readonly reject: (reason: Error) => void
  timer: ReturnType<typeof setTimeout>
}

/** 等端口的调用队列。 */
const waiters = new Set<PortWaiter>()

/** 请求 id → 等待回包的两个回调。 */
const pending = new Map<
  string,
  { resolve: (value: unknown) => void; reject: (reason: Error) => void }
>()

/** 请求序号。 */
let sequence = 0

ipcRenderer.on(HOST_PORT_CHANNEL, (event) => {
  const received = event.ports[0] as unknown as BridgePort | undefined
  if (!received) return

  port = received
  console.log('[preload] port received')
  received.onmessage = (message) => {
    const frame = message.data
    if (!isRpcResponse(frame)) return

    const waiter = pending.get(frame.id)
    if (!waiter) return
    pending.delete(frame.id)

    if (frame.ok) waiter.resolve(frame.result)
    else waiter.reject(new Error(`${frame.error.code}: ${frame.error.message}`))
  }
  received.start()

  for (const waiter of waiters) {
    clearTimeout(waiter.timer)
    waiter.resolve(received)
  }
  waiters.clear()
})

/**
 * 等端口就绪。
 *
 * @returns 端口
 * @throws {Error} 超时
 */
function waitForPort(): Promise<BridgePort> {
  if (port) return Promise.resolve(port)

  return new Promise((resolve, reject) => {
    const waiter: PortWaiter = {
      resolve,
      reject,
      timer: setTimeout(() => {
        waiters.delete(waiter)
        reject(new Error('host 端口没有到达（主进程未连接）'))
      }, PORT_TIMEOUT_MS)
    }
    waiters.add(waiter)
  })
}

/**
 * 调一个宿主方法。
 *
 * @param namespace - 服务名
 * @param method - 方法名
 * @param args - 参数
 * @returns host 的返回值
 * @throws {Error} 端口没到、或 host 返回错误
 */
async function invoke<T>(namespace: string, method: string, ...args: unknown[]): Promise<T> {
  const target = await waitForPort()
  const id = `r${++sequence}`
  console.log('[preload] invoke', namespace, method, args)

  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (value: unknown) => void, reject })
    target.postMessage({ type: 'rpc', id, namespace, method, args })
  })
}

contextBridge.exposeInMainWorld('nideHost', {
  available: (): boolean => port !== null,
  invoke
})

const reason = readArg(process.argv, REASON_ARG_PREFIX)
const projectPath = readArg(process.argv, PROJECT_ARG_PREFIX)

// 自绘标题栏的窗口按钮：发动作给主进程，并转发窗口状态
contextBridge.exposeInMainWorld('nideDialog', {
  pickDirectory: (title?: string): Promise<string | null> =>
    ipcRenderer.invoke(DIALOG_CHANNELS.pickDirectory, title) as Promise<string | null>
})

contextBridge.exposeInMainWorld('nideWindow', {
  minimize: (): void => {
    ipcRenderer.send(WINDOW_CHANNELS.action, 'minimize' satisfies WindowAction)
  },
  toggleMaximize: (): void => {
    ipcRenderer.send(WINDOW_CHANNELS.action, 'toggle-maximize' satisfies WindowAction)
  },
  close: (): void => {
    ipcRenderer.send(WINDOW_CHANNELS.action, 'close' satisfies WindowAction)
  },
  openWindow: (request: WindowOpenRequest): void => {
    ipcRenderer.send(WINDOW_CHANNELS.open, request)
  },
  onStateChange: (listener: (state: WindowState) => void): (() => void) => {
    const handler = (_event: unknown, state: WindowState): void => {
      listener(state)
    }
    ipcRenderer.on(WINDOW_CHANNELS.stateChanged, handler)
    return () => {
      ipcRenderer.off(WINDOW_CHANNELS.stateChanged, handler)
    }
  }
})

contextBridge.exposeInMainWorld('__NIDE_BOOT__', {
  // 没有 `--nide-window=` 就是装配 bug：交给渲染壳报错，不要猜一个默认窗口
  window: readArg(process.argv, WINDOW_ARG_PREFIX) ?? null,
  locale: 'zh-CN',
  projectPath: projectPath ? decodeURIComponent(projectPath) : null,
  reason: reason ? decodeURIComponent(reason) : null
})
