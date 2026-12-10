/**
 * `@nide/workbench` 的入口。
 *
 * host 半注册 `window-workbench`；client 半（七视图布局）走 `@nide/workbench/client`。
 */
export * from './descriptor.ts'
export * from './host/index.ts'
