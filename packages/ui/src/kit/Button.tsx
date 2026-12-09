import { defineTemplate } from '../templates/index.ts'
import {
  Button as ShadcnButton,
  type ButtonProps as ShadcnButtonProps
} from '../components/ui/button.tsx'

/** 按钮模板的属性。 */
export interface ButtonProps {
  /** 显示文字（由调用方给词条，模板自己不取词条） */
  label: string
  /** 点击回调；不传就是纯展示按钮 */
  onClick?: () => void
  /** 是否禁用 */
  disabled?: boolean
  /** 原生 button 的 type，默认 `button`（避免在表单里误触发提交） */
  type?: 'button' | 'submit' | 'reset'
  /** shadcn 的样式变体 */
  variant?: ShadcnButtonProps['variant']
  /** shadcn 的尺寸 */
  size?: ShadcnButtonProps['size']
  /** 悬停提示（禁用的按钮也能显示，用来解释为什么不能点） */
  title?: string
}

/**
 * 终态模板：按钮。
 *
 * 外观来自 `components/ui/button.tsx`（shadcn 源码，ADR 0023）；这一层只负责
 * "插槽只收模板"的契约（ADR 0006）与固定 props（文字、回调）。
 *
 * 没有插槽、不接收 children —— 文字走 props。
 */
export const Button = defineTemplate<ButtonProps>({ name: 'Button' }, (props) => (
  <ShadcnButton
    type={props.type ?? 'button'}
    variant={props.variant}
    size={props.size}
    disabled={props.disabled}
    title={props.title}
    onClick={props.onClick}
  >
    {props.label}
  </ShadcnButton>
))
