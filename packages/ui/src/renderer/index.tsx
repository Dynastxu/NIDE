import { createContext, useContext, useSyncExternalStore, type JSX, type ReactNode } from 'react'
import type { SlotRegistry } from '../slots/index.ts'

/**
 * React 绑定：把插槽注册表接到组件树上。
 *
 * `<Slot>` 不产生额外 DOM（用 Fragment），所以布局里不会莫名多一层。
 */

const RegistryContext = createContext<SlotRegistry | null>(null)

/** `<SlotProvider>` 的属性。 */
export interface SlotProviderProps {
  /** 插槽注册表（客户端 Cordis 树创建时的那一个） */
  registry: SlotRegistry
  /** 子树 */
  children?: ReactNode
}

/**
 * 把注册表放进 React 上下文。
 *
 * @param props - 注册表与子树
 * @returns 包裹后的子树
 */
export function SlotProvider({ registry, children }: SlotProviderProps): JSX.Element {
  return <RegistryContext.Provider value={registry}>{children}</RegistryContext.Provider>
}

/**
 * 取当前的插槽注册表。
 *
 * @returns 注册表
 * @throws {Error} 不在 `<SlotProvider>` 里使用时
 */
export function useSlotRegistry(): SlotRegistry {
  const registry = useContext(RegistryContext)
  if (!registry) throw new Error('useSlotRegistry 必须在 <SlotProvider> 里使用')
  return registry
}

/** `<Slot>` 的属性。 */
export interface SlotProps {
  /** 插槽名，例如 `main.root` / `view.host.explorer` */
  name: string
  /** 没有占位者时渲染什么 */
  fallback?: ReactNode
}

/**
 * 渲染一个插槽的全部占位者（按注册顺序）。
 *
 * 占位者在注册时已经校验过"必须是模板"，所以这里不再重复校验。
 * 空插槽渲染 `fallback`。
 *
 * @param props - 插槽名与空位回退
 * @returns 占位者组成的 Fragment
 */
export function Slot({ name, fallback = null }: SlotProps): JSX.Element {
  const registry = useSlotRegistry()

  const occupants = useSyncExternalStore(
    (listener) => registry.subscribe(name, listener),
    () => registry.snapshot(name),
    /* 服务端渲染（测试与将来的 SSR）也要有快照，否则 renderToString 会直接抛错 */
    () => registry.snapshot(name)
  )

  if (occupants.length === 0) return <>{fallback}</>

  return (
    <>
      {occupants.map((occupant, index) => {
        const Component = occupant.component
        return <Component key={occupant.key ?? index} />
      })}
    </>
  )
}
