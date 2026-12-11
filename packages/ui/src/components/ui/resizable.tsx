import type { ComponentProps } from 'react'
import * as ResizablePrimitive from 'react-resizable-panels'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Resizable —— base 风格（源码复制进仓库，ADR 0023 / 0026）。
 *
 * 底层是 `react-resizable-panels`：分组（Group）/ 面板（Panel）/ 分隔条（Separator）。
 * 面板尺寸用百分比，分组自身负责拖拽与键盘调整。
 */

/**
 * 面板组。
 *
 * @param props - Group 属性 + `className`
 * @returns 分组
 */
function ResizablePanelGroup({
  className,
  ...props
}: ComponentProps<typeof ResizablePrimitive.Group>) {
  return (
    <ResizablePrimitive.Group
      data-slot="resizable-panel-group"
      className={cn(
        'cn-resizable-panel-group flex h-full w-full aria-[orientation=vertical]:flex-col',
        className
      )}
      {...props}
    />
  )
}

/**
 * 单个面板。
 *
 * @param props - Panel 属性
 * @returns 面板
 */
function ResizablePanel(props: ComponentProps<typeof ResizablePrimitive.Panel>) {
  return <ResizablePrimitive.Panel data-slot="resizable-panel" {...props} />
}

/**
 * 分隔条。
 *
 * @param props - Separator 属性 + `withHandle`（显示中间的小把手）
 * @returns 分隔条
 */
function ResizableHandle({
  withHandle,
  className,
  ...props
}: ComponentProps<typeof ResizablePrimitive.Separator> & {
  /** 是否显示中间的小把手 */
  withHandle?: boolean
}) {
  return (
    <ResizablePrimitive.Separator
      data-slot="resizable-handle"
      className={cn(
        'cn-resizable-handle bg-border ring-offset-background focus-visible:ring-ring relative flex w-px items-center justify-center after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 focus-visible:ring-1 focus-visible:outline-hidden aria-[orientation=horizontal]:h-px aria-[orientation=horizontal]:w-full aria-[orientation=horizontal]:after:left-0 aria-[orientation=horizontal]:after:h-1 aria-[orientation=horizontal]:after:w-full aria-[orientation=horizontal]:after:-translate-y-1/2 aria-[orientation=horizontal]:after:translate-x-0 [&[aria-orientation=horizontal]>div]:rotate-90',
        className
      )}
      {...props}
    >
      {withHandle ? <div className="cn-resizable-handle-icon z-10 flex shrink-0" /> : null}
    </ResizablePrimitive.Separator>
  )
}

export { ResizableHandle, ResizablePanel, ResizablePanelGroup }
