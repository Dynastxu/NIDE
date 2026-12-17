import { Popover as PopoverPrimitive } from '@base-ui/react/popover'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Popover —— base 风格（源码复制进仓库，ADR 0023 / 0026；对照
 * ui.shadcn.com/docs/components/base/date-picker 用到的 `popover.tsx`）。
 *
 * 弹出层挂在 Base UI Popover 的 Portal + Positioner 上，自带 `cn-popover-content` 外观；
 * 不是模板。
 */

/**
 * Popover 根（可受控 `open` + `onOpenChange`）。
 *
 * @param props - Base UI Popover 根属性
 * @returns 根元素
 */
function Popover({ ...props }: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />
}

/**
 * 打开 Popover 的触发器。
 *
 * @param props - Base UI Popover Trigger 属性
 * @returns 触发器元素
 */
function PopoverTrigger({ ...props }: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />
}

/**
 * Popover 内容：Portal + Positioner + Popup。
 *
 * @param props - Base UI Popup 属性 + `align` / `alignOffset` / `side` / `sideOffset`
 * @returns 弹出内容
 */
function PopoverContent({
  className,
  align = 'center',
  alignOffset = 0,
  side = 'bottom',
  sideOffset = 4,
  ...props
}: PopoverPrimitive.Popup.Props &
  Pick<PopoverPrimitive.Positioner.Props, 'align' | 'alignOffset' | 'side' | 'sideOffset'>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Positioner
        align={align}
        alignOffset={alignOffset}
        side={side}
        sideOffset={sideOffset}
        className="isolate z-50"
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            'cn-popover-content cn-popover-content-logical z-50 w-72 origin-(--transform-origin) outline-hidden',
            className
          )}
          {...props}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  )
}

/**
 * Popover 头部容器。
 *
 * @param props - div 属性
 * @returns 头部容器
 */
function PopoverHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="popover-header" className={cn('cn-popover-header', className)} {...props} />
  )
}

/**
 * Popover 标题。
 *
 * @param props - Base UI Popover Title 属性
 * @returns 标题元素
 */
function PopoverTitle({ className, ...props }: PopoverPrimitive.Title.Props) {
  return (
    <PopoverPrimitive.Title
      data-slot="popover-title"
      className={cn('cn-popover-title', className)}
      {...props}
    />
  )
}

/**
 * Popover 说明。
 *
 * @param props - Base UI Popover Description 属性
 * @returns 说明元素
 */
function PopoverDescription({ className, ...props }: PopoverPrimitive.Description.Props) {
  return (
    <PopoverPrimitive.Description
      data-slot="popover-description"
      className={cn('cn-popover-description', className)}
      {...props}
    />
  )
}

export { Popover, PopoverContent, PopoverDescription, PopoverHeader, PopoverTitle, PopoverTrigger }
