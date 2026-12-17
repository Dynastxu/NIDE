import type { ComponentProps } from 'react'
import { cn } from '../../lib/utils.ts'

/**
 * shadcn/ui 的 Label —— base 风格（源码复制进仓库，ADR 0023 / 0026）。
 *
 * 外观来自 `styles/cn.css` 的 `cn-label` 类；不是模板。
 *
 * @param props - 原生 label 属性
 * @returns 表单标签
 */
function Label({ className, ...props }: ComponentProps<'label'>) {
  return (
    <label
      data-slot="label"
      className={cn(
        'cn-label flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed',
        className
      )}
      {...props}
    />
  )
}

export { Label }
