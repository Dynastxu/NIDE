/**
 * `@nide/project` 的入口。
 *
 * 宿主侧的能力包；渲染进程通过 `@nide/sdk` 的 `useHost().invoke('project', …)` 访问。
 */
export * from './domain/config.ts'
export * from './domain/store.ts'
export * from './domain/compendium.ts'
export * from './domain/structure.ts'
export * from './service.ts'
export * from './host/index.ts'
