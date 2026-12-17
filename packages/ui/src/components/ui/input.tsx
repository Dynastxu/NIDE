import type { ComponentProps } from 'react'
import { Input as InputPrimitive } from '@base-ui/react/input'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Input —— base 风格（源码复制进仓库，ADR 0023 / 0026）。
 *
 * 外观来自 `styles/cn.css` 的 `cn-input` 类；不是模板：要进插槽的输入框由
 * `kit/Input` 包装，直接用于普通 React 表单时可用本组件。
 *
 * @param props - 原生 input 属性
 * @returns 输入框
 */
function Input({ className, type, ...props }: ComponentProps<'input'>) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        'cn-input w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50',
        className
      )}
      {...props}
    />
  )
}

export { Input }
