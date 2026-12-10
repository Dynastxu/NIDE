import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Empty —— base 风格（源码复制进仓库，ADR 0023 / 0026）。
 *
 * 空状态的标准结构：图标 + 标题 + 说明 + 操作。外观来自 `cn-empty*` 类；
 * 不是模板：进插槽请由窗口包包一层 `defineTemplate`。
 */

/**
 * 空状态容器。
 *
 * @param props - 原生 div 属性
 * @returns 容器
 */
function Empty({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty"
      className={cn(
        'cn-empty flex w-full min-w-0 flex-1 flex-col items-center justify-center text-center text-balance',
        className
      )}
      {...props}
    />
  )
}

/**
 * 空状态头部（图标 / 标题 / 说明）。
 *
 * @param props - 原生 div 属性
 * @returns 头部
 */
function EmptyHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-header"
      className={cn('cn-empty-header flex max-w-sm flex-col items-center', className)}
      {...props}
    />
  )
}

const emptyMediaVariants = cva(
  'cn-empty-media flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'cn-empty-media-default',
        icon: 'cn-empty-media-icon'
      }
    },
    defaultVariants: { variant: 'default' }
  }
)

/**
 * 空状态里的图标容器。
 *
 * @param props - 原生 div 属性 + `variant`（`default` / `icon`）
 * @returns 图标容器
 */
function EmptyMedia({
  className,
  variant = 'default',
  ...props
}: ComponentProps<'div'> & VariantProps<typeof emptyMediaVariants>) {
  return (
    <div
      data-slot="empty-icon"
      data-variant={variant}
      className={cn(emptyMediaVariants({ variant, className }))}
      {...props}
    />
  )
}

/**
 * 空状态标题。
 *
 * @param props - 原生 div 属性
 * @returns 标题
 */
function EmptyTitle({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="empty-title" className={cn('cn-empty-title', className)} {...props} />
}

/**
 * 空状态说明。
 *
 * @param props - 原生 div 属性
 * @returns 说明
 */
function EmptyDescription({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-description"
      className={cn(
        'cn-empty-description text-muted-foreground [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary',
        className
      )}
      {...props}
    />
  )
}

/**
 * 空状态的操作区。
 *
 * @param props - 原生 div 属性
 * @returns 操作区
 */
function EmptyContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-content"
      className={cn(
        'cn-empty-content flex w-full max-w-sm min-w-0 flex-col items-center text-balance',
        className
      )}
      {...props}
    />
  )
}

export { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle }
