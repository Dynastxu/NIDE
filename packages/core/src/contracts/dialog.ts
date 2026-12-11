/**
 * 主进程对话框通道。
 *
 * 渲染进程不能直接调 Electron，选目录这种"平台能力"只能经 preload 转给主进程；
 * 这里只放通道名与返回形状。
 */

/** 渲染进程 ↔ 主进程的对话框通道名。 */
export const DIALOG_CHANNELS = {
  /** 选一个目录（新建/打开项目用） */
  pickDirectory: 'nide:dialog:pick-directory'
} as const

/**
 * 选目录的结果。
 *
 * 取消是**值**不是异常：用户点"取消"是正常操作。
 */
export type PickDirectoryResult = string | null
