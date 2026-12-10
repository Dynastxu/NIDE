/**
 * `@nide/windows` 的入口。
 *
 * 一个包管"窗口"这件事的两面：
 * - **注册表 + 启动规则**：`WindowsService`、`startupWindowId`、`PROJECT_WINDOW_ID`；
 * - **错误窗口**：`ERROR_WINDOW_DESCRIPTOR` 与它的宿主注册（兜底目标必须与启动器同生共死）。
 *
 * 界面（错误窗口的 client 半）走 `@nide/windows/client`。
 */
export * from './descriptor.ts'
export * from './service.ts'
export * from './host/index.ts'
