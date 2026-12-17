import { useState, type ReactElement } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { useHost } from '@nide/sdk'
import { useT } from '@nide/i18n'
import { Button } from '@nide/ui/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@nide/ui/components/ui/dialog'
import { Input } from '@nide/ui/components/ui/input'
import { Label } from '@nide/ui/components/ui/label'
import {
  COMPENDIUM_FIELD_TYPES,
  scalarTypeOf,
  type CompendiumFieldType
} from '../domain/compendium.ts'
import type {
  ScanCompendium,
  ScanCompendiumEntry,
  ScanCompendiumField
} from './compendium-types.ts'

/** 对话框调用的 RPC 结果。 */
type RpcResult = { ok: boolean; reason?: string; detail?: string }

/** 可选的字段类型下拉项文案 key。 */
const TYPE_LABEL_KEYS: Record<CompendiumFieldType, string> = {
  str: 'project.compendium.type.str',
  int: 'project.compendium.type.int',
  float: 'project.compendium.type.float',
  bool: 'project.compendium.type.bool',
  date: 'project.compendium.type.date'
}

/** 字段编辑器里的一行草稿（范围先保留成字符串，提交时再按类型转换）。 */
interface FieldDraft {
  name: string
  type: CompendiumFieldType
  min: string
  max: string
}

/**
 * 把一个扫描到的字段转成表单草稿。
 *
 * @param field - 扫描结果字段
 * @returns 草稿
 */
function fieldDraft(field: ScanCompendiumField): FieldDraft {
  return {
    name: field.name,
    type: scalarTypeOf(field.type) ?? 'str',
    min: field.min === undefined ? '' : String(field.min),
    max: field.max === undefined ? '' : String(field.max)
  }
}

/**
 * 把范围输入转成要发给服务的值：日期保持字符串，其余数字能解析就发数字，否则原样发字符串
 * （由服务给出「必须是数字」这类错误）。
 *
 * @param type - 字段类型
 * @param raw - 输入框里的文本（已非空）
 * @returns 范围值
 */
function parseRangeBound(type: CompendiumFieldType, raw: string): number | string {
  const text = raw.trim()
  if (type === 'date') return text
  const num = Number(text)
  return Number.isNaN(num) ? text : num
}

/**
 * 新建 / 编辑图鉴本的字段表对话框。
 *
 * - 新建：填图鉴本名 + 自定义字段；默认给出 `id`（必填字符串）+ `名称` 两行；
 * - 编辑：名字 / 目录不变，只改字段表；`id` 行固定存在且类型是字符串；
 * - 字段类型默认 `str`，可选 int / float / bool / date；数值、字符串长度、日期可填范围。
 *
 * @param props - 编辑时传 `book`；保存成功调 `onSaved`，关闭调 `onClose`
 * @returns 对话框元素
 */
export function CompendiumBookDialog(props: {
  book?: ScanCompendium
  onClose: () => void
  onSaved: () => void
}): ReactElement {
  const t = useT()
  const host = useHost()
  const editing = props.book !== undefined
  const [name, setName] = useState(props.book?.name ?? '')
  const [fields, setFields] = useState<FieldDraft[]>(() => {
    const drafts = (props.book?.fields ?? []).map(fieldDraft)
    if (drafts.length === 0) {
      return [
        { name: 'id', type: 'str', min: '', max: '' },
        { name: t('project.compendium.defaultFieldName'), type: 'str', min: '', max: '' }
      ]
    }
    if (!drafts.some((field) => field.name === 'id')) {
      drafts.unshift({ name: 'id', type: 'str', min: '', max: '' })
    } else {
      // id 永远在第一行且类型固定为字符串
      const idDraft = drafts.find((field) => field.name === 'id')!
      drafts.splice(drafts.indexOf(idDraft), 1)
      drafts.unshift({ ...idDraft, name: 'id', type: 'str' })
    }
    return drafts
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const updateField = (index: number, patch: Partial<FieldDraft>): void => {
    setFields((current) =>
      current.map((field, position) => (position === index ? { ...field, ...patch } : field))
    )
  }

  const addField = (): void => {
    setFields((current) => [...current, { name: '', type: 'str', min: '', max: '' }])
  }

  const removeField = (index: number): void => {
    if (index === 0) return
    setFields((current) => current.filter((_, position) => position !== index))
  }

  const submit = (): void => {
    if (busy) return
    const payload = fields.map((field) => {
      const item: {
        name: string
        type: CompendiumFieldType
        min?: number | string
        max?: number | string
      } = {
        name: field.name.trim(),
        type: field.type
      }
      if (field.type !== 'bool') {
        if (field.min.trim() !== '') item.min = parseRangeBound(field.type, field.min)
        if (field.max.trim() !== '') item.max = parseRangeBound(field.type, field.max)
      }
      return item
    })
    setBusy(true)
    setError(null)
    void (async () => {
      try {
        const result = editing
          ? await host.invoke<RpcResult>(
              'project',
              'updateCompendiumFields',
              props.book!.dir,
              payload
            )
          : await host.invoke<RpcResult>('project', 'createCompendium', name, payload)
        if (!result.ok) {
          setError(
            t('project.compendium.saveFailed', {
              reason: result.reason ?? 'unknown',
              detail: result.detail ?? ''
            })
          )
          return
        }
        props.onSaved()
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason))
      } finally {
        setBusy(false)
      }
    })()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
    >
      <DialogContent showCloseButton className="sm:max-w-xl max-h-[85vh] overflow-y-auto">
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {editing
                ? t('project.compendium.book.titleEdit')
                : t('project.compendium.book.titleCreate')}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? t('project.compendium.book.descriptionEdit')
                : t('project.compendium.book.descriptionCreate')}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-2">
            <Label htmlFor="compendium-book-name">{t('project.compendium.book.name')}</Label>
            <Input
              id="compendium-book-name"
              value={name}
              onChange={(event) => {
                setName(event.currentTarget.value)
              }}
              placeholder={t('project.compendium.book.namePlaceholder')}
              disabled={editing}
              autoComplete="off"
            />
          </div>

          <div className="grid gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="grid gap-0.5">
                <Label>{t('project.compendium.fields')}</Label>
                <p className="text-muted-foreground text-xs">{t('project.compendium.idHint')}</p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={addField}>
                <Plus />
                {t('project.compendium.addField')}
              </Button>
            </div>

            <div className="grid gap-2">
              {fields.map((field, index) => {
                const isId = index === 0
                const withRange = field.type !== 'bool'
                return (
                  <div key={index} className="border-border grid gap-2 rounded-lg border p-2.5">
                    <div className="flex items-end gap-2">
                      <div className="grid flex-1 gap-1">
                        <Label htmlFor={`compendium-field-${index}-name`}>
                          {t('project.compendium.field.name')}
                        </Label>
                        <Input
                          id={`compendium-field-${index}-name`}
                          value={field.name}
                          onChange={(event) => {
                            updateField(index, { name: event.currentTarget.value })
                          }}
                          placeholder={t('project.compendium.field.namePlaceholder')}
                          disabled={isId}
                          autoComplete="off"
                        />
                      </div>
                      <div className="grid w-28 gap-1">
                        <Label htmlFor={`compendium-field-${index}-type`}>
                          {t('project.compendium.field.type')}
                        </Label>
                        <select
                          id={`compendium-field-${index}-type`}
                          value={field.type}
                          disabled={isId}
                          onChange={(event) => {
                            const next = event.currentTarget.value as CompendiumFieldType
                            updateField(index, { type: next, min: '', max: '' })
                          }}
                          className="border-input bg-background text-foreground focus-visible:border-ring focus-visible:ring-ring/50 h-8 w-full rounded-lg border px-2 text-sm outline-none focus-visible:ring-3 disabled:opacity-50"
                        >
                          {COMPENDIUM_FIELD_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {t(TYPE_LABEL_KEYS[type])}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={isId}
                        aria-label={t('project.compendium.removeField')}
                        title={t('project.compendium.removeField')}
                        onClick={() => {
                          removeField(index)
                        }}
                      >
                        <Trash2 />
                      </Button>
                    </div>

                    {withRange ? (
                      <div className="grid grid-cols-2 gap-2">
                        <div className="grid gap-1">
                          <Label htmlFor={`compendium-field-${index}-min`}>
                            {t('project.compendium.field.min')}
                          </Label>
                          <Input
                            id={`compendium-field-${index}-min`}
                            value={field.min}
                            onChange={(event) => {
                              updateField(index, { min: event.currentTarget.value })
                            }}
                            placeholder={
                              field.type === 'str'
                                ? t('project.compendium.placeholder.minLength')
                                : field.type === 'date'
                                  ? t('project.compendium.placeholder.date')
                                  : t('project.compendium.placeholder.minValue')
                            }
                            autoComplete="off"
                          />
                        </div>
                        <div className="grid gap-1">
                          <Label htmlFor={`compendium-field-${index}-max`}>
                            {t('project.compendium.field.max')}
                          </Label>
                          <Input
                            id={`compendium-field-${index}-max`}
                            value={field.max}
                            onChange={(event) => {
                              updateField(index, { max: event.currentTarget.value })
                            }}
                            placeholder={
                              field.type === 'str'
                                ? t('project.compendium.placeholder.maxLength')
                                : field.type === 'date'
                                  ? t('project.compendium.placeholder.date')
                                  : t('project.compendium.placeholder.maxValue')
                            }
                            autoComplete="off"
                          />
                        </div>
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          </div>

          {error ? (
            <p role="alert" className="text-destructive text-xs">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" size="sm" />}>
              {t('project.compendium.cancel')}
            </DialogClose>
            <Button type="submit" size="sm" disabled={busy}>
              {t('project.compendium.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 新建 / 编辑一个图鉴条目的表单对话框：按所属图鉴本的字段定义渲染输入框。
 *
 * `id` 必填（用户填写的字符串，所有图鉴本之间不能重复）；其它字段可留空；int / float 转成
 * 数字、bool 转成布尔、date 走 date 输入框，最终由服务做类型、范围与 id 唯一性校验。
 *
 * @param props - `book`、编辑时传 `entry`；保存成功调 `onSaved`，关闭调 `onClose`
 * @returns 对话框元素
 */
export function CompendiumEntryDialog(props: {
  book: ScanCompendium
  entry?: ScanCompendiumEntry
  onClose: () => void
  onSaved: () => void
}): ReactElement {
  const t = useT()
  const host = useHost()
  const editing = props.entry !== undefined
  const [values, setValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const field of props.book.fields) {
      const value = props.entry?.values[field.name]
      initial[field.name] =
        value === undefined ? '' : typeof value === 'boolean' ? String(value) : String(value)
    }
    return initial
  })
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const submit = (): void => {
    if (busy) return
    const payload: Record<string, string | number | boolean> = {}
    for (const field of props.book.fields) {
      const raw = values[field.name] ?? ''
      if (field.name === 'id') {
        payload[field.name] = raw.trim()
        continue
      }
      if (raw === '') continue
      const type = scalarTypeOf(field.type)
      if (type === 'int' || type === 'float') {
        const num = Number(raw.trim())
        if (!Number.isFinite(num)) {
          setError(t('project.compendium.entry.numberInvalid', { field: field.name }))
          return
        }
        payload[field.name] = num
      } else if (type === 'bool') {
        payload[field.name] = raw === 'true'
      } else {
        payload[field.name] = raw
      }
    }
    setBusy(true)
    setError(null)
    void (async () => {
      try {
        const result = editing
          ? await host.invoke<RpcResult>(
              'project',
              'updateCompendiumEntry',
              props.entry!.file,
              payload
            )
          : await host.invoke<RpcResult>(
              'project',
              'createCompendiumEntry',
              props.book.dir,
              payload
            )
        if (!result.ok) {
          setError(
            t('project.compendium.entry.saveFailed', {
              reason: result.reason ?? 'unknown',
              detail: result.detail ?? ''
            })
          )
          return
        }
        props.onSaved()
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason))
      } finally {
        setBusy(false)
      }
    })()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
    >
      <DialogContent showCloseButton className="sm:max-w-lg max-h-[85vh] overflow-y-auto">
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {editing
                ? t('project.compendium.entry.titleEdit')
                : t('project.compendium.entry.titleCreate')}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? t('project.compendium.entry.descriptionEdit', { book: props.book.name })
                : t('project.compendium.entry.descriptionCreate', { book: props.book.name })}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-3">
            {props.book.fields.map((field, index) => {
              const type = scalarTypeOf(field.type) ?? 'str'
              const value = values[field.name] ?? ''
              const setValue = (next: string): void => {
                setValues((current) => ({ ...current, [field.name]: next }))
              }
              const hasMin = field.min !== undefined
              const hasMax = field.max !== undefined
              const hint =
                hasMin && hasMax
                  ? t('project.compendium.range.between', {
                      min: String(field.min),
                      max: String(field.max)
                    })
                  : hasMin
                    ? t('project.compendium.range.atLeast', { min: String(field.min) })
                    : hasMax
                      ? t('project.compendium.range.atMost', { max: String(field.max) })
                      : null
              return (
                <div key={field.name} className="grid gap-1.5">
                  <Label htmlFor={`compendium-entry-${index}`}>
                    {field.name}
                    {field.name === 'id' ? (
                      <span className="text-destructive" aria-hidden="true">
                        *
                      </span>
                    ) : null}
                  </Label>
                  {type === 'bool' ? (
                    <select
                      id={`compendium-entry-${index}`}
                      value={value}
                      onChange={(event) => {
                        setValue(event.currentTarget.value)
                      }}
                      className="border-input bg-background text-foreground focus-visible:border-ring focus-visible:ring-ring/50 h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3"
                    >
                      <option value="">{t('project.compendium.entry.boolUnset')}</option>
                      <option value="true">{t('project.compendium.entry.boolTrue')}</option>
                      <option value="false">{t('project.compendium.entry.boolFalse')}</option>
                    </select>
                  ) : (
                    <Input
                      id={`compendium-entry-${index}`}
                      type={type === 'date' ? 'date' : 'text'}
                      inputMode={
                        type === 'int' ? 'numeric' : type === 'float' ? 'decimal' : undefined
                      }
                      value={value}
                      onChange={(event) => {
                        setValue(event.currentTarget.value)
                      }}
                      placeholder={
                        field.name === 'id'
                          ? t('project.compendium.entry.idPlaceholder')
                          : hasMin && hasMax
                            ? `${String(field.min)} ~ ${String(field.max)}`
                            : t('project.compendium.entry.optional')
                      }
                      autoComplete="off"
                    />
                  )}
                  {hint ? <p className="text-muted-foreground text-xs">{hint}</p> : null}
                </div>
              )
            })}
          </div>

          {error ? (
            <p role="alert" className="text-destructive text-xs">
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" size="sm" />}>
              {t('project.compendium.cancel')}
            </DialogClose>
            <Button type="submit" size="sm" disabled={busy}>
              {t('project.compendium.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

/**
 * 删除图鉴条目的确认对话框。
 *
 * @param props - 要删除的条目；确认成功调 `onSaved`，关闭调 `onClose`
 * @returns 对话框元素
 */
export function CompendiumEntryDeleteDialog(props: {
  entry: ScanCompendiumEntry
  onClose: () => void
  onSaved: () => void
}): ReactElement {
  const t = useT()
  const host = useHost()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const confirm = (): void => {
    if (busy) return
    setBusy(true)
    setError(null)
    void (async () => {
      try {
        const result = await host.invoke<RpcResult>(
          'project',
          'deleteCompendiumEntry',
          props.entry.file
        )
        if (!result.ok) {
          setError(
            t('project.compendium.entry.deleteFailed', {
              reason: result.reason ?? 'unknown',
              detail: result.detail ?? ''
            })
          )
          return
        }
        props.onSaved()
      } catch (reason) {
        setError(reason instanceof Error ? reason.message : String(reason))
      } finally {
        setBusy(false)
      }
    })()
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) props.onClose()
      }}
    >
      <DialogContent showCloseButton>
        <DialogHeader>
          <DialogTitle>{t('project.compendium.entry.deleteTitle')}</DialogTitle>
          <DialogDescription>
            {t('project.compendium.entry.deleteDescription', { label: props.entry.label })}
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-destructive text-xs">
            {error}
          </p>
        ) : null}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" size="sm" />}>
            {t('project.compendium.cancel')}
          </DialogClose>
          <Button variant="destructive" size="sm" disabled={busy} onClick={confirm}>
            {t('project.compendium.delete')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
