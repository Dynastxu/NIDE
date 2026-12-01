import type { WindowDescriptor } from '@nide/core/contracts/window.ts'

/** 欢迎窗口的 id（与包名一致）。 */
export const WELCOME_WINDOW_ID = 'window-welcome'

/**
 * 欢迎窗口的描述符：没有项目时的那扇窗。
 *
 * 尺寸比错误窗口大一些——它要放最近项目列表，但不需要主工作区那么宽。
 */
export const WELCOME_WINDOW_DESCRIPTOR: WindowDescriptor = {
  id: WELCOME_WINDOW_ID,
  width: 880,
  height: 560,
  minWidth: 720,
  minHeight: 480
}
