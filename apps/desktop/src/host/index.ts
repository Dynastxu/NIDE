import process from 'node:process'
import { Context, type Plugin } from 'cordis'
import type { WindowOpenPlan } from '@nide/core/contracts/window.ts'
import type { HostPortLike } from '@nide/host'
import { HOST_ROWS } from './rows.ts'

/**
 * host 进程的 bootstrap。
 *
 * 职责：等主进程送来 RPC 端口 → 建 Cordis 树、提供运行时服务、按清单挂能力 →
 * 把"启动时开哪扇窗"报给主进程。它**不做业务**。
 */

/** 主进程发来的启动配置（通过环境变量传，避免再开一条通道）。 */
interface HostBootConfig {
  home: string
  userDataDir: string
  appRoot: string
  isDev: boolean
}

/** 发给主进程的消息。 */
export type HostMessage =
  | { type: 'ready'; pid: number; plan: WindowOpenPlan }
  | { type: 'plan-result'; requestId: string; plan: WindowOpenPlan }
  | { type: 'fatal'; message: string }

/**
 * 从环境变量读启动配置。
 *
 * @returns 配置
 * @throws {Error} 缺关键项时（主进程装配错误，不值得重试）
 */
function readBootConfig(): HostBootConfig {
  const home = process.env.NIDE_HOME
  const userDataDir = process.env.NIDE_USER_DATA
  const appRoot = process.env.NIDE_APP_ROOT
  if (!home || !userDataDir || !appRoot) {
    throw new Error('host 缺少启动配置（NIDE_HOME / NIDE_USER_DATA / NIDE_APP_ROOT）')
  }
  return { home, userDataDir, appRoot, isDev: process.env.NIDE_DEV === '1' }
}

/**
 * 等主进程通过 `postMessage` 送来的 MessagePort。
 *
 * 端口必须在建树之前拿到：`host` 插件要用它装 RPC 注册表，晚到就只能先接一个空端口，
 * 那会让渲染进程的第一次调用必然失败。
 *
 * @returns 端口
 * @throws {Error} 超时或消息形状不对
 */
function waitForPort(): Promise<HostPortLike> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error('主进程没有送来 RPC 端口'))
    }, 10_000)

    process.parentPort.once('message', (event) => {
      clearTimeout(timer)
      const message = event.data as { type?: unknown } | null
      const port = event.ports?.[0]
      if (message?.type !== 'port' || !port) {
        reject(new Error('主进程送来的消息不是 RPC 端口'))
        return
      }
      resolve(port as unknown as HostPortLike)
    })
  })
}

/**
 * 启动 host。
 */
async function main(): Promise<void> {
  const config = readBootConfig()

  const port = await waitForPort()
  const root = new Context()

  try {
    // 第一行是 host 本体：后面所有能力都 inject ['host']
    await root.plugin(HOST_ROWS[0]!.plugin as Plugin, { env: config, port })

    for (const row of HOST_ROWS.slice(1)) {
      await root.plugin(row.plugin as Plugin)
    }

    const plan = root.windows.startup(root.project.current() !== null)
    process.parentPort.postMessage({ type: 'ready', pid: process.pid, plan } satisfies HostMessage)

    // 主进程随时可能问"再开一扇窗"，或送来新渲染进程的端口（重载 / 第二扇窗）
    process.parentPort.on('message', (event) => {
      const message = event.data as { type?: unknown; requestId?: unknown; id?: unknown } | null

      if (message?.type === 'attach-port') {
        const port = event.ports?.[0]
        if (port) root.host.attachPort(port as unknown as HostPortLike)
        return
      }

      if (message?.type !== 'plan' || typeof message.requestId !== 'string') return
      if (typeof message.id !== 'string') return

      const result = root.windows.plan(message.id)
      process.parentPort.postMessage({
        type: 'plan-result',
        requestId: message.requestId,
        plan: result
      } satisfies HostMessage)
    })
  } catch (error) {
    process.parentPort.postMessage({
      type: 'fatal',
      message: error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    } satisfies HostMessage)
    process.exitCode = 1
  }
}

void main().catch((error: unknown) => {
  process.parentPort.postMessage({
    type: 'fatal',
    message: error instanceof Error ? `${error.name}: ${error.message}` : String(error)
  } satisfies HostMessage)
})
