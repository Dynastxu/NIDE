/**
 * `@nide/windows-launcher` 的入口。
 *
 * 宿主侧：窗口注册表 + 启动规则。窗口包通过 `ctx.windows.register()` 注册自己。
 */
export * from './service.ts'
export * from './host/index.ts'
