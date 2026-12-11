import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {
  app,
  BrowserWindow,
  dialog,
  globalShortcut,
  ipcMain,
  Menu,
  MessageChannelMain,
  utilityProcess
} from 'electron'
import type { MessagePortMain } from 'electron'
import { DIALOG_CHANNELS, type PickDirectoryResult } from '@nide/core/contracts/dialog.ts'
import { HOST_PORT_CHANNEL } from '@nide/core/contracts/host-rpc.ts'
import {
  PROJECT_ARG_PREFIX,
  WINDOW_CHANNELS,
  type WindowAction,
  type WindowDescriptor,
  type WindowOpenPlan,
  type WindowOpenRequest,
  type WindowState
} from '@nide/core/contracts/window.ts'
import { ERROR_WINDOW_DESCRIPTOR } from '@nide/windows'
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

// 排障：main 侧写仓库根的 main-debug.log（终端 stdio 不可靠）
const debugFile = path.join(process.cwd(), 'main-debug.log')
const debug = (line: string): void => {
  try {
    fs.appendFileSync(debugFile, `${new Date().toISOString()} ${line}\n`, 'utf8')
  } catch {
    // 排障日志失败不影响运行
  }
}

/**
 * 按描述符建一扇窗。
 *
 * @param host - host 子进程（窗口每次加载都要给它接一条新端口）
 * @param descriptor - 窗口 id 与尺寸
 * @param reason - 出错时的原因（写进窗口参数，界面显示）
 * @param port - 第一次加载就交给渲染进程的端口（启动窗口才有）
 * @param projectPath - 传给窗口的项目根（可选）
 */
function createWindow(
  host: Electron.UtilityProcess,
  descriptor: WindowDescriptor,
  reason?: string,
  port?: MessagePortMain,
  projectPath?: string | null
): void {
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
        ...(reason ? [`--nide-reason=${encodeURIComponent(reason)}`] : []),
        ...(projectPath ? [`${PROJECT_ARG_PREFIX}${encodeURIComponent(projectPath)}`] : [])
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

  // 每次加载都接一条新端口：dev 热重载 / 手动刷新后，新页面也能连上 host。
  // 第一次加载用启动时建好的那条，之后由 host 的 attachPort 接。
  let pending = port
  window.webContents.on('did-finish-load', () => {
    const initial = pending
    pending = undefined

    if (initial) {
      window.webContents.postMessage(HOST_PORT_CHANNEL, null, [initial])
      return
    }

    const channel = new MessageChannelMain()
    host.postMessage({ type: 'attach-port' }, [channel.port1])
    window.webContents.postMessage(HOST_PORT_CHANNEL, null, [channel.port2])
  })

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

/** 等 host 回"窗口计划"的请求：requestId → 回调。 */
const planWaiters = new Map<string, (plan: WindowOpenPlan) => void>()
let planSequence = 0

/**
 * 问 host 要一个窗口的打开计划（尺寸只有注册表知道）。
 *
 * @param host - host 子进程
 * @param id - 目标窗口 id
 * @returns 打开计划
 * @throws {Error} 5 秒内没有回应
 */
function requestPlan(host: Electron.UtilityProcess, id: string): Promise<WindowOpenPlan> {
  const requestId = `p${++planSequence}`

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      planWaiters.delete(requestId)
      reject(new Error(`窗口 ${id} 的计划请求超时`))
    }, 5000)

    planWaiters.set(requestId, (plan) => {
      clearTimeout(timer)
      resolve(plan)
    })
    host.postMessage({ type: 'plan', requestId, id })
  })
}

/**
 * 处理"再开一扇窗"的请求。
 *
 * @param host - host 子进程
 * @param request - 窗口 id 与可选项目路径
 */
async function openWindow(
  host: Electron.UtilityProcess,
  request: WindowOpenRequest
): Promise<void> {
  const plan = await requestPlan(host, request.id)

  if (plan.kind === 'fatal') {
    createWindow(host, ERROR_WINDOW_DESCRIPTOR, `窗口 ${plan.missing} 没有注册`)
    return
  }

  const reason = plan.kind === 'fallback' ? `窗口 ${plan.missing} 没有注册` : undefined
  createWindow(host, plan.window, reason, undefined, request.projectPath ?? null)
}

/**
 * 开发用：强制把某扇窗作为启动窗口。
 *
 * `NIDE_STARTUP_WINDOW=window-workbench` 时忽略启动规则，直接按 id 要计划再建窗；
 * 没注册就退到错误窗口。生产不会设置这个变量，规则保持不变。
 *
 * @param host - host 子进程
 * @param id - 目标窗口 id
 * @param port - 启动窗口的 RPC 端口
 */
async function openStartupWindow(
  host: Electron.UtilityProcess,
  id: string,
  port: MessagePortMain
): Promise<void> {
  const plan = await requestPlan(host, id)

  if (plan.kind === 'fatal') {
    createWindow(host, ERROR_WINDOW_DESCRIPTOR, `窗口 ${id} 没有注册`)
    return
  }

  const reason = plan.kind === 'fallback' ? `窗口 ${plan.missing} 没有注册` : undefined
  createWindow(host, plan.window, reason, port)
}

app.whenReady().then(() => {
  // 默认菜单栏（File / Edit / View / Window）是 Electron 自带的，不是我们的 UI；
  // 菜单由窗口自己按需画，这里先整个去掉
  Menu.setApplicationMenu(null)

  // dev：去掉菜单后 Ctrl+Shift+I 也跟着失效了，单独注册一个开关 DevTools 的快捷键
  if (isDev) {
    globalShortcut.register('CommandOrControl+Shift+I', () => {
      BrowserWindow.getFocusedWindow()?.webContents.toggleDevTools()
    })
  }

  // 选目录：新建/打开项目时用；取消返回 null
  ipcMain.handle(
    DIALOG_CHANNELS.pickDirectory,
    async (event, title: unknown): Promise<PickDirectoryResult> => {
      const parent = BrowserWindow.fromWebContents(event.sender)
      const options: Electron.OpenDialogOptions = {
        title: typeof title === 'string' && title ? title : undefined,
        properties: ['openDirectory', 'createDirectory']
      }
      const result = parent
        ? await dialog.showOpenDialog(parent, options)
        : await dialog.showOpenDialog(options)
      if (result.canceled) return null
      return result.filePaths[0] ?? null
    }
  )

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
  debug(`fork host pid=${String(host.pid)}`)

  // 一条直连通道：port1 给 host，port2 给启动窗口的渲染进程
  const { port1, port2 } = new MessageChannelMain()
  host.postMessage({ type: 'port' }, [port1])

  host.on('message', (message: HostMessage) => {
    if (message.type === 'plan-result') {
      const waiter = planWaiters.get(message.requestId)
      if (!waiter) return
      planWaiters.delete(message.requestId)
      waiter(message.plan)
      return
    }

    if (message.type === 'ready') {
      debug(`host ready plan=${message.plan.kind}`)
      if (message.plan.kind === 'fatal') {
        createWindow(
          host,
          ERROR_WINDOW_DESCRIPTOR,
          `窗口 ${message.plan.missing} 没有注册，错误窗口也不可用`
        )
        return
      }

      // 开发用：NIDE_STARTUP_WINDOW 指定启动窗口，跳过启动规则
      const forced = process.env.NIDE_STARTUP_WINDOW
      if (forced) {
        void openStartupWindow(host, forced, port2).catch((error: unknown) => {
          createWindow(
            host,
            ERROR_WINDOW_DESCRIPTOR,
            error instanceof Error ? error.message : String(error)
          )
        })
        return
      }

      // 回退到错误窗口时，把"缺的是哪扇"带过去，界面才能说清楚
      const reason =
        message.plan.kind === 'fallback' ? `窗口 ${message.plan.missing} 没有注册` : undefined
      createWindow(host, message.plan.window, reason, port2)
      return
    }

    createWindow(host, ERROR_WINDOW_DESCRIPTOR, message.message)
  })

  // 渲染进程请求"再开一扇窗"：问 host 要计划，再照着描述符建
  ipcMain.on(WINDOW_CHANNELS.open, (_event, request: WindowOpenRequest) => {
    debug(`open window request=${request.id}`)
    void openWindow(host, request).catch((error: unknown) => {
      console.error('[nide] 开窗失败：', error)
      // 开窗失败不能静默：给用户一扇错误窗口，说明是哪一步坏了
      createWindow(
        host,
        ERROR_WINDOW_DESCRIPTOR,
        error instanceof Error ? error.message : String(error)
      )
    })
  })

  host.on('exit', (code) => {
    debug(`host exit code=${String(code)}`)
    if (code !== 0) createWindow(host, ERROR_WINDOW_DESCRIPTOR, `host 进程退出（code ${code}）`)
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow(host, ERROR_WINDOW_DESCRIPTOR)
  })
})

app.on('window-all-closed', () => {
  app.quit()
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})
