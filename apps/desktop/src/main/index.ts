import path from 'node:path'
import process from 'node:process'
import { app, BrowserWindow, Menu, utilityProcess } from 'electron'
import type { WindowDescriptor } from '@nide/core/contracts/window.ts'
import { ERROR_WINDOW_DESCRIPTOR } from '@nide/window-error'
import type { HostMessage } from '../host/index.ts'

/**
 * 主进程：Electron 平台适配 + 启动顺序。
 *
 * 它**不做业务**：
 * 1. 拉起 host（`utilityProcess.fork`），把路径通过环境变量传进去；
 * 2. 等 host 报"启动时开哪扇窗"（`ready` 里的 `plan`）；
 * 3. 照着描述符建 `BrowserWindow`，不写死窗口清单。
 */

/** 开发态：electron-vite 会注入渲染进程的 dev server 地址。 */
const isDev = !app.isPackaged

/**
 * 按描述符建一扇窗。
 *
 * @param descriptor - 窗口 id 与尺寸
 * @param reason - 出错时的原因（写进窗口参数，界面显示）
 */
function createWindow(descriptor: WindowDescriptor, reason?: string): void {
  const window = new BrowserWindow({
    width: descriptor.width,
    height: descriptor.height,
    minWidth: descriptor.minWidth,
    minHeight: descriptor.minHeight,
    show: false,
    backgroundColor: '#1b1b1f',
    webPreferences: {
      preload: path.join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      // 沙箱排在 M7（ADR 0008）：现在先关掉，preload 需要读 process.argv
      sandbox: false,
      additionalArguments: [
        `--nide-window=${descriptor.id}`,
        ...(reason ? [`--nide-reason=${encodeURIComponent(reason)}`] : [])
      ]
    }
  })

  window.once('ready-to-show', () => window.show())

  const devUrl = process.env.ELECTRON_RENDERER_URL
  if (isDev && devUrl) window.loadURL(devUrl)
  else window.loadFile(path.join(__dirname, '../renderer/index.html'))
}

/**
 * 拉起 host 进程。
 *
 * @returns host 子进程
 */
function forkHost(): Electron.UtilityProcess {
  const home = process.env.NIDE_HOME ?? path.join(app.getPath('home'), '.nide')
  return utilityProcess.fork(path.join(__dirname, 'host.cjs'), [], {
    env: {
      ...process.env,
      NIDE_HOME: home,
      NIDE_USER_DATA: app.getPath('userData'),
      NIDE_APP_ROOT: app.getAppPath(),
      NIDE_DEV: isDev ? '1' : '0'
    },
    stdio: 'inherit'
  })
}

app.whenReady().then(() => {
  // 默认菜单栏（File / Edit / View / Window）是 Electron 自带的，不是我们的 UI；
  // 菜单由窗口自己按需画，这里先整个去掉
  Menu.setApplicationMenu(null)

  const host = forkHost()

  host.on('message', (message: HostMessage) => {
    if (message.type === 'ready') {
      if (message.plan.kind === 'fatal') {
        createWindow(
          ERROR_WINDOW_DESCRIPTOR,
          `窗口 ${message.plan.missing} 没有注册，错误窗口也不可用`
        )
        return
      }
      // 回退到错误窗口时，把"缺的是哪扇"带过去，界面才能说清楚
      const reason =
        message.plan.kind === 'fallback' ? `窗口 ${message.plan.missing} 没有注册` : undefined
      createWindow(message.plan.window, reason)
      return
    }

    createWindow(ERROR_WINDOW_DESCRIPTOR, message.message)
  })

  host.on('exit', (code) => {
    if (code !== 0) createWindow(ERROR_WINDOW_DESCRIPTOR, `host 进程退出（code ${code}）`)
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(ERROR_WINDOW_DESCRIPTOR)
  })
})

app.on('window-all-closed', () => {
  app.quit()
})
