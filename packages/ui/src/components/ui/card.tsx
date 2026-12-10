import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Card —— base 风格（源码复制进仓库，ADR 0023）。
 *
 * 外观来自 `styles/cn.css` 的 `cn-card*` 类；不是模板，要进插槽请由 `kit/` 包装。
 *
 * @param props - 原生 div 属性 + 可选的 `size`
 * @returns 卡片
 */
function Card({
  className,
  size = 'default',
  ...props
}: ComponentProps<'div'> & {
  /** base 风格的两种密度 */
  size?: 'default' | 'sm'
}) {
  return (
    <div
      data-slot="card"
      data-size={size}
      className={cn('cn-card group/card flex flex-col', className)}
      {...props}
    />
  )
}

/**
 * 卡片头部。
 *
 * @param props - 原生 div 属性
 * @returns 头部容器
 */
function CardHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        'cn-card-header group/card-header @container/card-header grid auto-rows-min items-start has-data-[slot=card-action]:grid-cols-[1fr_auto] has-data-[slot=card-description]:grid-rows-[auto_auto]',
        className
      )}
      {...props}
    />
  )
}

/**
 * 卡片标题。
 *
 * @param props - 原生 div 属性
 * @returns 标题
 */
function CardTitle({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-title" className={cn('cn-card-title', className)} {...props} />
}

/**
 * 卡片说明文字。
 *
 * @param props - 原生 div 属性
 * @returns 说明
 */
function CardDescription({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="card-description" className={cn('cn-card-description', className)} {...props} />
  )
}

/**
 * 卡片右上角的操作区。
 *
 * @param props - 原生 div 属性
 * @returns 操作区
 */
function CardAction({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-action"
      className={cn('col-start-2 row-span-2 row-start-1 self-start justify-self-end', className)}
      {...props}
    />
  )
}

/**
 * 卡片内容。
 *
 * @param props - 原生 div 属性
 * @returns 内容
 */
function CardContent({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="card-content" className={cn('cn-card-content', className)} {...props} />
}

/**
 * 卡片底部。
 *
 * @param props - 原生 div 属性
 * @returns 底部
 */
function CardFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-footer"
      className={cn('cn-card-footer flex items-center', className)}
      {...props}
    />
  )
}

export { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle }
