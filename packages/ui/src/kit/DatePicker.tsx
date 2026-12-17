import { useState, type ReactElement } from 'react'
import { format } from 'date-fns'
import { enUS, zhCN } from 'date-fns/locale'
import { ChevronDown, X } from 'lucide-react'
import { useI18n, useT } from '@nide/i18n'
import { defineTemplate } from '@nide/ui-contracts'
import { Button } from '../components/ui/button.tsx'
import { Calendar } from '../components/ui/calendar.tsx'
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover.tsx'

/** `DatePicker` 模板的属性。 */
export interface DatePickerProps {
  /** 选中的日期（`YYYY-MM-DD`）；没选为 `undefined` */
  value?: string
  /** 选中 / 清除后的回调；清除时给空字符串 */
  onChange: (value: string) => void
  /** 未选择时的占位文案；不传用 `ui.datePicker.placeholder` */
  placeholder?: string
  /** 是否禁用整个控件 */
  disabled?: boolean
  /** 可选最早日期（`YYYY-MM-DD`，含端点） */
  min?: string
  /** 可选最晚日期（`YYYY-MM-DD`，含端点） */
  max?: string
}

/**
 * 把 `YYYY-MM-DD` 解析成**本地时区**午夜的 Date；非法时返回 `undefined`。
 *
 * 不用 `new Date('YYYY-MM-DD')`：那会按 UTC 解析，东八区显示成前一天。
 */
function parseDate(value: string | undefined): Date | undefined {
  if (!value) return undefined
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return undefined
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  return Number.isNaN(date.getTime()) ? undefined : date
}

/**
 * 日期选择器模板：shadcn base 的 date-picker 示例同款结构
 * （`PopoverTrigger` + 描边 `Button` + `PopoverContent` 里的 `Calendar`）。
 *
 * - 值对外是 `YYYY-MM-DD` 字符串；显示按当前 locale 用 date-fns `PPP` 格式化；
 * - `min` / `max` 会禁用日历里越界的日期（同时业务层仍会校验）；
 * - 已选日期时在按钮旁给一个清除按钮（清空成 `''`）。
 *
 * @param props - 受控值、回调、占位、禁用与日期上下限
 * @returns 日期选择器元素
 */
export const DatePicker = defineTemplate<DatePickerProps>(
  { name: 'DatePicker' },
  (props): ReactElement => {
    const t = useT()
    const i18n = useI18n()
    const [open, setOpen] = useState(false)
    const dateLocale = i18n.locale.toLowerCase().startsWith('zh') ? zhCN : enUS
    const selected = parseDate(props.value)
    const minDate = parseDate(props.min)
    const maxDate = parseDate(props.max)

    const isDisabled = (date: Date): boolean =>
      (minDate !== undefined && date < minDate) || (maxDate !== undefined && date > maxDate)

    return (
      <div className="flex items-center gap-1">
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next)
          }}
        >
          <PopoverTrigger
            render={
              <Button
                type="button"
                variant="outline"
                disabled={props.disabled}
                className={`w-[212px] justify-between text-left font-normal ${
                  selected ? '' : 'text-muted-foreground'
                }`}
              />
            }
          >
            {selected ? (
              format(selected, 'PPP', { locale: dateLocale })
            ) : (
              <span>{props.placeholder ?? t('ui.datePicker.placeholder')}</span>
            )}
            <ChevronDown className="opacity-50" />
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={selected}
              locale={dateLocale}
              onSelect={(next) => {
                if (!next) return
                props.onChange(format(next, 'yyyy-MM-dd'))
                setOpen(false)
              }}
              {...(selected ? { defaultMonth: selected } : {})}
              {...(minDate || maxDate ? { disabled: isDisabled } : {})}
            />
          </PopoverContent>
        </Popover>
        {selected && !props.disabled ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('ui.datePicker.clear')}
            title={t('ui.datePicker.clear')}
            onClick={() => {
              props.onChange('')
            }}
          >
            <X />
          </Button>
        ) : null}
      </div>
    )
  }
)
