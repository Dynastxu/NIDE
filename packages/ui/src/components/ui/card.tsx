import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Card（源码复制进仓库，ADR 0023）。
 *
 * 不是模板：普通 React 组件，只在窗口内容里用；要进插槽的控件由 `kit/` 包装。
 */
function Card({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card"
      className={cn(
        'bg-card text-card-foreground flex flex-col gap-6 rounded-xl border py-6 shadow-sm',
        className
      )}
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
        '@container/card-header grid auto-rows-min items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto]',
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
  return (
    <div
      data-slot="card-title"
      className={cn('leading-none font-semibold', className)}
      {...props}
    />
  )
}

/**
 * 卡片说明文字。
 *
 * @param props - 原生 div 属性
 * @returns 说明
 */
function CardDescription({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="card-description"
      className={cn('text-muted-foreground text-sm', className)}
      {...props}
    />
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
  return <div data-slot="card-content" className={cn('px-6', className)} {...props} />
}

/**
 * 卡片底部。
 *
 * @param props - 原生 div 属性
 * @returns 底部
 */
function CardFooter({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="card-footer" className={cn('flex items-center px-6', className)} {...props} />
  )
}

export { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle }
