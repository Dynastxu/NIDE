import path from 'node:path'

/**
 * 宿主运行环境。
 *
 * 这是"路径从哪来"的唯一答案：bootstrap 只知道 Electron 的 userData 与应用根，
 * 其余（profile 目录、是否开发态）在这里算出来，能力包只读 `ctx.host.env`。
 */

/** 启动时由 bootstrap 传进来的原始输入。 */
export interface HostEnvironmentInput {
  /** `NIDE_HOME` 的绝对路径（bootstrap 已经解析过默认值） */
  home: string
  /** Electron 的 userData 目录 */
  userDataDir: string
  /** 应用根目录（内置插件路径的基准） */
  appRoot: string
  /** 是否开发态，默认 `false` */
  isDev?: boolean
}

/** 算好的宿主环境。 */
export interface HostEnvironment {
  /** `NIDE_HOME` 的绝对路径 */
  home: string
  /** 当前 profile 目录（`<home>/profile`） */
  profileDir: string
  /** Electron 的 userData 目录 */
  userDataDir: string
  /** 应用根目录 */
  appRoot: string
  /** 是否开发态 */
  isDev: boolean
}

/**
 * 由原始输入算出宿主环境。
 *
 * 纯函数：不读环境变量、不建目录、不碰磁盘。
 *
 * @param input - bootstrap 给的路径
 * @returns 规整后的环境（末尾分隔符已去掉，`profileDir` 由 `home` 派生）
 */
export function resolveHostEnvironment(input: HostEnvironmentInput): HostEnvironment {
  const home = stripTrailingSeparator(path.resolve(input.home))

  return {
    home,
    profileDir: path.join(home, 'profile'),
    userDataDir: stripTrailingSeparator(path.resolve(input.userDataDir)),
    appRoot: stripTrailingSeparator(path.resolve(input.appRoot)),
    isDev: input.isDev ?? false
  }
}

/**
 * 去掉末尾的路径分隔符，但保留根路径（`/`、`C:\`）。
 *
 * @param value - 已 resolve 的绝对路径
 * @returns 去掉末尾分隔符的路径
 */
function stripTrailingSeparator(value: string): string {
  if (value.length <= 1) return value
  const trimmed = value.replace(/[\\/]+$/, '')
  // `C:\` 去掉后会变成 `C:`，语义变了（相对盘符），所以要补回分隔符
  return trimmed.endsWith(':') ? `${trimmed}\\` : trimmed
}
