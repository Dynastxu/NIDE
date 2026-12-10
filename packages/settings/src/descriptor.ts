import type { WindowDescriptor } from '@nide/core/contracts/window.ts'

/** 设置窗口的 id（与包名一致）。 */
export const SETTINGS_WINDOW_ID = 'window-settings'

/**
 * 设置窗口的描述符。
 *
 * 它可能从欢迎页打开（没有项目），也可能从项目窗口打开（带项目路径）；
 * 尺寸与项目窗口无关，固定一个够放表单的大小。
 */
export const SETTINGS_WINDOW_DESCRIPTOR: WindowDescriptor = {
  id: SETTINGS_WINDOW_ID,
  width: 760,
  height: 560,
  minWidth: 640,
  minHeight: 480
}
