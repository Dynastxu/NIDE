import path from 'node:path'
import type { Context, Plugin } from 'cordis'
import type { ProjectRecord } from '../domain/store.ts'
import { ProjectService } from '../service.ts'

/**
 * 补上 `ctx.project` 与项目事件。
 *
 * 这是本包唯一的 Context 增强：谁提供，谁声明。
 */
declare module 'cordis' {
  interface Context {
    project: ProjectService
  }

  interface Events {
    /** 打开了项目 */
    'project/opened'(project: ProjectRecord): void
    /** 关闭了项目 */
    'project/closed'(): void
  }
}

/**
 * 项目能力的宿主插件。
 *
 * 依赖 `host`（拿 `userDataDir` 与 RPC 注册表），提供 `project` 服务，并把
 * `list` / `open` / `close` 暴露成 RPC。
 */
export const projectPlugin = {
  name: 'nide:project',
  inject: ['host'],

  /**
   * 挂载项目服务。
   *
   * @param ctx - 宿主上下文
   */
  apply(ctx: Context): void {
    const service = new ProjectService({
      file: path.join(ctx.host.env.userDataDir, 'projects.json'),
      emit: (event, payload) => {
        if (event === 'project/opened' && payload) ctx.emit('project/opened', payload)
        if (event === 'project/closed') ctx.emit('project/closed')
      }
    })

    ctx.provide('project', service)

    ctx.host.rpc.register('project', {
      list: () => service.list(),
      current: () => service.current(),
      config: () => service.config(),
      scan: () => service.scan(),
      createChapter: () => service.createChapter(),
      renameChapter: (id: unknown, name: unknown) =>
        service.renameChapter(
          typeof id === 'string' ? id : '',
          typeof name === 'string' ? name : ''
        ),
      deleteChapter: (id: unknown) => service.deleteChapter(typeof id === 'string' ? id : ''),
      open: (root: unknown) => service.open(typeof root === 'string' ? root : ''),
      create: (root: unknown) => service.create(typeof root === 'string' ? root : ''),
      close: () => {
        service.close()
        return { ok: true }
      }
    })
  }
} satisfies Plugin

export default projectPlugin
