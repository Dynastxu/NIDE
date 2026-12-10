import {
  ScrollArea as ScrollAreaRoot,
  ScrollAreaCorner,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport
} from '@radix-ui/react-scroll-area'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的滚动区域（Radix ScrollArea 源码复制，ADR 0023）。
 *
 * 窗口内容用它可以得到稳定的滚动条样式，而不是各平台原生滚动条。
 *
 * @param props - Radix ScrollArea 属性 + `className`
 * @returns 滚动区域
 */
function ScrollArea({ className, children, ...props }: ComponentProps<typeof ScrollAreaRoot>) {
  return (
    <ScrollAreaRoot data-slot="scroll-area" className={cn('relative', className)} {...props}>
      <ScrollAreaViewport
        data-slot="scroll-area-viewport"
        className="focus-visible:ring-ring/50 size-full rounded-[inherit] transition-[color,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:outline-1"
      >
        {children}
      </ScrollAreaViewport>
      <ScrollBar />
      <ScrollAreaCorner />
    </ScrollAreaRoot>
  )
}

/**
 * 滚动条。
 *
 * @param props - Radix ScrollAreaScrollbar 属性
 * @returns 滚动条
 */
function ScrollBar({
  className,
  orientation = 'vertical',
  ...props
}: ComponentProps<typeof ScrollAreaScrollbar>) {
  return (
    <ScrollAreaScrollbar
      data-slot="scroll-area-scrollbar"
      orientation={orientation}
      className={cn(
        'flex touch-none p-px transition-colors select-none',
        orientation === 'vertical' && 'h-full w-2.5 border-l border-l-transparent',
        orientation === 'horizontal' && 'h-2.5 flex-col border-t border-t-transparent',
        className
      )}
      {...props}
    >
      <ScrollAreaThumb
        data-slot="scroll-area-thumb"
        className="bg-border relative flex-1 rounded-full"
      />
    </ScrollAreaScrollbar>
  )
}

export { ScrollArea, ScrollBar }
