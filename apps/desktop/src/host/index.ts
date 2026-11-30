import process from 'node:process'
import { Context, type Plugin } from 'cordis'
import type { WindowOpenPlan } from '@nide/core/contracts/window.ts'
import { HOST_ROWS } from './rows.ts'

/**
 * host 进程的 bootstrap。
 *
 * 职责：建 Cordis 树、提供运行时服务、按清单挂能力，然后把"启动时开哪扇窗"报给主进程。
 * 它**不做业务**——读项目、扫章节都在能力包里。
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
  { type: 'ready'; pid: number; plan: WindowOpenPlan } | { type: 'fatal'; message: string }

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
 * 给 Cordis 用的端口桩。
 *
 * M0 还没有把 MessagePort 从主进程递进来：RPC 注册表先接一个空端口，等 preload 与
 * 渲染进程的桥接好之后替换掉。
 */
const pendingPort = {
  postMessage: (): void => {},
  on: (): void => {}
}

/**
 * 启动 host。
 */
async function main(): Promise<void> {
  const config = readBootConfig()
  const root = new Context()

  try {
    // 第一行是 host 本体：后面所有能力都 inject ['host']
    await root.plugin(HOST_ROWS[0]!.plugin as Plugin, { env: config, port: pendingPort })

    for (const row of HOST_ROWS.slice(1)) {
      await root.plugin(row.plugin as Plugin)
    }

    const plan = root.windows.startup(root.project.current() !== null)
    process.parentPort.postMessage({ type: 'ready', pid: process.pid, plan } satisfies HostMessage)
  } catch (error) {
    process.parentPort.postMessage({
      type: 'fatal',
      message: error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    } satisfies HostMessage)
    process.exitCode = 1
  }
}

void main()
