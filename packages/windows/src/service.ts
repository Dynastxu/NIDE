import {
  ERROR_WINDOW_ID,
  type WindowDescriptor,
  type WindowId,
  type WindowOpenPlan
} from '@nide/core/contracts/window.ts'

/**
 * 窗口注册表 + 启动规则（ADR 0018）。
 *
 * 两件事放在一个包里，因为它们紧邻：先由窗口包注册描述符，启动时按规则算 id 再打开；
 * 缺窗口时的回退也在这里统一处理，不用跨包传状态。
 *
 * 这里**不建窗**：`plan()` 只产出"开哪扇、多大"，真正 `new BrowserWindow` 的是主进程。
 */

/** 有项目时开哪扇窗。 */
export const PROJECT_WINDOW_ID: WindowId = 'window-workbench'

/** 没有项目时开哪扇窗。 */
export const WELCOME_WINDOW_ID: WindowId = 'window-welcome'

/**
 * 启动规则：有当前项目 → 项目窗口；否则 → 欢迎窗口。
 *
 * 纯粹是"产出 id"，不检查它是否注册——存在性由 {@link WindowsService.plan} 统一处理。
 *
 * @param hasProject - 当前是否有打开的项目
 * @returns 目标窗口 id
 */
export function startupWindowId(hasProject: boolean): WindowId {
  return hasProject ? PROJECT_WINDOW_ID : WELCOME_WINDOW_ID
}

/**
 * 窗口服务：注册表 + 打开计划。
 */
export class WindowsService {
  readonly #windows = new Map<WindowId, WindowDescriptor>()

  /**
   * 注册一个窗口描述符。
   *
   * @param descriptor - 窗口 id 与尺寸
   * @returns 注销函数；窗口包在自己的 effect 里调用它
   * @throws {Error} id 重复（两个包抢同一扇窗是装配错误）
   */
  register(descriptor: WindowDescriptor): () => void {
    if (this.#windows.has(descriptor.id)) {
      throw new Error(`窗口 ${descriptor.id} 已注册`)
    }
    this.#windows.set(descriptor.id, descriptor)
    return () => {
      this.#windows.delete(descriptor.id)
    }
  }

  /**
   * 已注册的窗口（调试与启动日志用）。
   *
   * @returns 描述符列表
   */
  list(): WindowDescriptor[] {
    return [...this.#windows.values()]
  }

  /**
   * 算一次"打开某个窗口"的计划。
   *
   * 顺序：已注册 → 直接开；未注册但有错误窗口 → 回退到错误窗口；连错误窗口都没有 → fatal。
   *
   * @param id - 目标窗口 id
   * @returns 打开计划（失败是值，不是异常）
   */
  plan(id: WindowId): WindowOpenPlan {
    const target = this.#windows.get(id)
    if (target) return { kind: 'direct', window: target }

    const fallback = this.#windows.get(ERROR_WINDOW_ID)
    if (fallback) return { kind: 'fallback', window: fallback, missing: id }

    return { kind: 'fatal', missing: id }
  }

  /**
   * 启动时的打开计划。
   *
   * @param hasProject - 当前是否有打开的项目
   * @returns 目标窗口的打开计划
   */
  startup(hasProject: boolean): WindowOpenPlan {
    return this.plan(startupWindowId(hasProject))
  }
}
