import process from 'node:process'
import { contextBridge } from 'electron'
import { WINDOW_ARG_PREFIX } from '@nide/core/contracts/window.ts'

/**
 * preload：只负责把启动信息交给渲染进程。
 *
 * 约定（ADR 0017）：窗口 id 必须在**首帧之前**确定，所以走 `additionalArguments` 同步读，
 * 不用异步 IPC——异步会让窗口先画出错误的界面再跳一下。
 *
 * 这里**不写业务**，也不暴露通道名；等 RPC 桥接好之后，`nideHost` 也在这里挂。
 */

/** 失败原因前缀。 */
const REASON_ARG_PREFIX = '--nide-reason='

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

const reason = readArg(process.argv, REASON_ARG_PREFIX)

contextBridge.exposeInMainWorld('__NIDE_BOOT__', {
  // 没有 `--nide-window=` 就是装配 bug：交给渲染壳报错，不要猜一个默认窗口
  window: readArg(process.argv, WINDOW_ARG_PREFIX) ?? null,
  locale: 'zh-CN',
  projectPath: null,
  reason: reason ? decodeURIComponent(reason) : null
})
