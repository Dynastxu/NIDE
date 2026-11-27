import { defineTemplate } from '../templates/index.ts'

/** 单行输入框的属性。 */
export interface InputProps {
  /** 当前值（受控） */
  value: string
  /** 值变化回调 */
  onChange: (next: string) => void
  /** 占位文字；由调用方给词条 */
  placeholder?: string
  /** 是否禁用 */
  disabled?: boolean
  /** 输入类型，默认 `text` */
  type?: 'text' | 'search' | 'password'
}

/**
 * 终态模板：单行输入框。
 *
 * 受控组件：值由调用方持有，模板只上报变化。没有插槽、不接收 children。
 */
export const Input = defineTemplate<InputProps>({ name: 'Input' }, (props) => (
  <input
    className="nide-input"
    type={props.type ?? 'text'}
    value={props.value}
    placeholder={props.placeholder}
    disabled={props.disabled}
    onChange={(event) => {
      props.onChange(event.currentTarget.value)
    }}
  />
))
