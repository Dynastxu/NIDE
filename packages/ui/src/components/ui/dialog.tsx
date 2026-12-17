import * as React from 'react'
import { Dialog as DialogPrimitive } from '@base-ui/react/dialog'
import { X } from 'lucide-react'
import { useT } from '@nide/i18n'
import { cn } from '../../lib/utils.ts'
import { Button } from './button.tsx'

/**
 * shadcn/ui 的 Dialog —— base 风格（源码复制进仓库，ADR 0023 / 0026；对照
 * ui.shadcn.com/docs/components/base/dialog 与注册表里的 `dialog.tsx`）。
 *
 * 交互（焦点陷阱、Esc 关闭、点遮罩关闭、aria 关联）由 Base UI 的 Dialog 原语负责；
 * 外观来自 `styles/cn.css` 的 `cn-dialog*` 类。不是模板：要进插槽请包一层 `defineTemplate`。
 */

/**
 * Dialog 根：受控（`open` + `onOpenChange`）或非受控都行。
 *
 * @param props - Base UI Dialog 根属性
 * @returns 带 `data-slot="dialog"` 的根
 */
function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />
}

/**
 * 打开 Dialog 的触发器。
 *
 * @param props - Base UI Dialog 触发器属性
 * @returns 触发器元素
 */
function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

/**
 * 把 Dialog 内容挂到 document.body 的 Portal。
 *
 * @param props - Base UI Dialog Portal 属性
 * @returns Portal 元素
 */
function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />
}

/**
 * 关闭 Dialog 的按钮 / 元素。
 *
 * @param props - Base UI Dialog Close 属性
 * @returns 关闭元素
 */
function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

/**
 * Dialog 的遮罩。
 *
 * @param props - Base UI Backdrop 属性
 * @returns 遮罩元素
 */
function DialogOverlay({ className, ...props }: DialogPrimitive.Backdrop.Props) {
  return (
    <DialogPrimitive.Backdrop
      data-slot="dialog-overlay"
      className={cn('cn-dialog-overlay fixed inset-0 isolate z-50', className)}
      {...props}
    />
  )
}

/**
 * Dialog 的内容面板：自带 Portal、遮罩与右上角默认关闭按钮。
 *
 * @param props - Base UI Popup 属性 + `showCloseButton`（默认 `true`）
 * @returns 内容面板
 */
function DialogContent({
  className,
  children,
  showCloseButton = true,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean
}) {
  const t = useT()

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Popup
        data-slot="dialog-content"
        className={cn(
          'cn-dialog-content sm:max-w-sm fixed top-1/2 left-1/2 z-50 w-full -translate-x-1/2 -translate-y-1/2 outline-none',
          className
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={<Button variant="ghost" className="cn-dialog-close" size="icon-sm" />}
          >
            <X />
            <span className="sr-only">{t('ui.dialog.close')}</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  )
}

/**
 * Dialog 头部（标题 + 说明）。
 *
 * @param props - div 属性
 * @returns 头部容器
 */
function DialogHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="dialog-header"
      className={cn('cn-dialog-header flex flex-col', className)}
      {...props}
    />
  )
}

/**
 * Dialog 底部按钮区。
 *
 * @param props - div 属性 + `showCloseButton`（默认 `false`，带一个关闭按钮）
 * @returns 底部容器
 */
function DialogFooter({
  className,
  showCloseButton = false,
  children,
  ...props
}: React.ComponentProps<'div'> & {
  showCloseButton?: boolean
}) {
  const t = useT()

  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        'cn-dialog-footer flex flex-col-reverse gap-2 sm:flex-row sm:justify-end',
        className
      )}
      {...props}
    >
      {children}
      {showCloseButton && (
        <DialogPrimitive.Close render={<Button variant="outline" />}>
          {t('ui.dialog.close')}
        </DialogPrimitive.Close>
      )}
    </div>
  )
}

/**
 * Dialog 标题。
 *
 * @param props - Base UI Dialog Title 属性
 * @returns 标题元素
 */
function DialogTitle({ className, ...props }: DialogPrimitive.Title.Props) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn('cn-dialog-title cn-font-heading', className)}
      {...props}
    />
  )
}

/**
 * Dialog 说明文字。
 *
 * @param props - Base UI Dialog Description 属性
 * @returns 说明元素
 */
function DialogDescription({ className, ...props }: DialogPrimitive.Description.Props) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn('cn-dialog-description', className)}
      {...props}
    />
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger
}
