import { ERROR_WINDOW_ID, type WindowDescriptor } from '@nide/core/contracts/window.ts'

/**
 * 错误窗口的描述符。
 *
 * 尺寸只要求"够放下错误信息 + 一行提示"，不跟主窗口抢地方。窗口不存在或启动失败时，
 * 它就是最后一道兜底（ADR 0018）。
 */
export const ERROR_WINDOW_DESCRIPTOR: WindowDescriptor = {
  id: ERROR_WINDOW_ID,
  width: 720,
  height: 480,
  minWidth: 520,
  minHeight: 360
}
