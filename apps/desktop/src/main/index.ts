import path from 'node:path'
import process from 'node:process'
import { app, BrowserWindow, ipcMain, Menu, MessageChannelMain, utilityProcess } from 'electron'
import type { MessagePortMain } from 'electron'
import { HOST_PORT_CHANNEL } from '@nide/core/contracts/host-rpc.ts'
import {
  WINDOW_CHANNELS,
  type WindowAction,
  type WindowDescriptor,
  type WindowState
} from '@nide/core/contracts/window.ts'
import { ERROR_WINDOW_DESCRIPTOR } from '@nide/window-error'
import type { HostMessage } from '../host/index.ts'

/**
 * 主进程：Electron 平台适配 + 启动顺序。
 *
 * 它**不做业务**：
 * 1. 拉起 host（`utilityProcess.fork`），把路径通过环境变量传进去；
 * 2. 建一条 `MessageChannelMain`：一端给 host，一端给渲染进程；
 * 3. 等 host 报"启动时开哪扇窗"（`ready` 里的 `plan`），照着描述符建窗；
 * 4. 窗口加载完把端口交给 preload，渲染进程从此直连 host（DESIGN §5）。
 */

/** 开发态：electron-vite 会注入渲染进程的 dev server 地址。 */
const isDev = !app.isPackaged

/**
 * 按描述符建一扇窗。
 *
 * @param descriptor - 窗口 id 与尺寸
 * @param reason - 出错时的原因（写进窗口参数，界面显示）
 * @param port - 交给渲染进程的 RPC 端口；只给启动窗口（M0 只有一扇）
 */
function createWindow(descriptor: WindowDescriptor, reason?: string, port?: MessagePortMain): void {
  const window = new BrowserWindow({
    width: descriptor.width,
    height: descriptor.height,
    minWidth: descriptor.minWidth,
    minHeight: descriptor.minHeight,
    show: false,
    // 自绘标题栏（ADR 0017）：系统边框与按钮都不要
    frame: false,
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

  /**
   * 把窗口状态推给渲染进程（最大化按钮的图标要用）。
   */
  const sendState = (): void => {
    if (window.isDestroyed()) return
    const state: WindowState = { maximized: window.isMaximized(), focused: window.isFocused() }
    window.webContents.send(WINDOW_CHANNELS.stateChanged, state)
  }

  window.on('maximize', sendState)
  window.on('unmaximize', sendState)
  window.on('focus', sendState)
  window.on('blur', sendState)

  window.once('ready-to-show', () => window.show())

  if (port) {
    window.webContents.once('did-finish-load', () => {
      window.webContents.postMessage(HOST_PORT_CHANNEL, null, [port])
    })
  }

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

  // 自绘标题栏的按钮动作：哪个窗口发的就操作哪个窗口
  ipcMain.on(WINDOW_CHANNELS.action, (event, action: WindowAction) => {
    const target = BrowserWindow.fromWebContents(event.sender)
    if (!target) return
    if (action === 'minimize') target.minimize()
    else if (action === 'toggle-maximize') {
      if (target.isMaximized()) target.unmaximize()
      else target.maximize()
    } else if (action === 'close') target.close()
  })

  const host = forkHost()

  // 一条直连通道：port1 给 host，port2 给启动窗口的渲染进程
  const { port1, port2 } = new MessageChannelMain()
  host.postMessage({ type: 'port' }, [port1])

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
      createWindow(message.plan.window, reason, port2)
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
