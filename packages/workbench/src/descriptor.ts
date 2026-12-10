import type { WindowDescriptor } from '@nide/core/contracts/window.ts'

/** 工作台窗口的 id。 */
export const WORKBENCH_WINDOW_ID = 'window-workbench'

/**
 * 工作台窗口的描述符。
 *
 * 七视图需要足够宽：编辑器居中，两侧各两栏，底部搜索与状态栏。
 */
export const WORKBENCH_WINDOW_DESCRIPTOR: WindowDescriptor = {
  id: WORKBENCH_WINDOW_ID,
  width: 1360,
  height: 860,
  minWidth: 1024,
  minHeight: 640
}
