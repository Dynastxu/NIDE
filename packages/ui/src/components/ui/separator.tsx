import { Separator as SeparatorPrimitive } from '@base-ui/react/separator'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Separator —— base 风格（Base UI 源码复制，ADR 0023）。
 *
 * 方向用 `data-orientation` 标记，配合 `styles/cn.css` 里的 `data-horizontal` /
 * `data-vertical` 变体。
 *
 * @param props - Base UI Separator 属性
 * @returns 分隔线
 */
function Separator({ className, orientation = 'horizontal', ...props }: SeparatorPrimitive.Props) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={cn(
        'shrink-0 bg-border data-horizontal:h-px data-horizontal:w-full data-vertical:w-px data-vertical:self-stretch',
        className
      )}
      {...props}
    />
  )
}

export { Separator }
