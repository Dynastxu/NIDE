import { defineTemplate } from '../templates/index.ts'

/** 按钮的属性。 */
export interface ButtonProps {
  /** 显示文字（由调用方给词条，模板自己不取词条） */
  label: string
  /** 点击回调；不传就是纯展示按钮 */
  onClick?: () => void
  /** 是否禁用 */
  disabled?: boolean
  /** 原生 button 的 type，默认 `button`（避免在表单里误触发提交） */
  type?: 'button' | 'submit' | 'reset'
}

/**
 * 终态模板：按钮。
 *
 * 没有插槽、不接收 children —— 文字与图标都走 props（ADR 0006）。
 */
export const Button = defineTemplate<ButtonProps>({ name: 'Button' }, (props) => (
  <button
    type={props.type ?? 'button'}
    disabled={props.disabled}
    onClick={props.onClick}
    className="nide-button"
  >
    {props.label}
  </button>
))
