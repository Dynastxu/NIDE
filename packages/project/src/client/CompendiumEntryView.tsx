import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react'
import { BookOpen } from 'lucide-react'
import { useHost } from '@nide/sdk'
import { useT } from '@nide/i18n'
import { defineTemplate } from '@nide/ui-contracts'
import { Button } from '@nide/ui/components/ui/button'
import { Input } from '@nide/ui/components/ui/input'
import { Label } from '@nide/ui/components/ui/label'
import { DatePicker } from '@nide/ui'
import { scalarTypeOf, type CompendiumValue } from '../domain/compendium.ts'
import type { ScanCompendium, ScanCompendiumEntry } from './compendium-types.ts'

/** `CompendiumEntryView` 模板的属性。 */
export interface CompendiumEntryViewProps {
  /** 所属图鉴本目录绝对路径（`project.scan` 返回的 `CompendiumNode.dir`） */
  bookDir: string
  /** 已有条目的 YAML 文件绝对路径；不传表示新建条目 */
  entryFile?: string
  /**
   * 未保存状态变化时回调（加载完成 / 保存成功后为 `false`，用户修改后为 `true`）。
   * 工作台据此更换标签页的关闭 icon，并在关闭前确认。
   */
  onDirtyChange?: (dirty: boolean) => void
  /**
   * 保存成功回调：带条目的文件、id 与显示名。新建成功后工作台可用它更新标签标题 / 文件。
   */
  onSaved?: (saved: { file: string; id: string; label: string }) => void
}

/** `project.scan` 返回里本视图用到的部分。 */
interface ScanResult {
  compendiums: ScanCompendium[]
}

/** 保存 RPC 的返回。 */
type SaveResult =
  { ok: true; entry: ScanCompendiumEntry } | { ok: false; reason?: string; detail?: string }

/** 按目录递归找图鉴本。 */
function findBook(nodes: readonly ScanCompendium[], dir: string): ScanCompendium | null {
  for (const node of nodes) {
    if (node.dir === dir) return node
    const found = findBook(node.children, dir)
    if (found) return found
  }
  return null
}

/** 按文件路径递归找条目。 */
function findEntry(
  nodes: readonly ScanCompendium[],
  file: string
): { book: ScanCompendium; entry: ScanCompendiumEntry } | null {
  for (const node of nodes) {
    const entry = node.entries.find((item) => item.file === file)
    if (entry) return { book: node, entry }
    const found = findEntry(node.children, file)
    if (found) return found
  }
  return null
}

/** 扫描结果里的标量值 → 表单字符串。 */
function valueToInput(value: CompendiumValue | undefined): string {
  return value === undefined ? '' : String(value)
}

/**
 * 图鉴条目的主视图（由 `@nide/project` 提供，工作台中间标签区渲染）。
 *
 * - 挂载后调 `project.scan` 找所属图鉴本（字段表）和条目；字段表决定表单长什么样；
 * - `id` 必填（字符串，所有图鉴本条目间唯一）；类型由字段定义决定；`date` 字段用
 *   `@nide/ui` 的 `DatePicker`（shadcn base date-picker 风格，Popover + Calendar）；
 * - 保存按钮或 `Ctrl/Cmd+S` 调 `project.createCompendiumEntry` / `updateCompendiumEntry`；
 *   成功后更新内部基线（之后保存走更新）、通知 `onSaved`；失败把原因显示在表单里；
 * - 不自己管标签页：未保存状态通过 `onDirtyChange` 上报，关闭确认由工作台完成。
 *
 * @param props - 所属图鉴本、可选条目文件与状态回调
 * @returns 主视图元素
 */
export const CompendiumEntryView = defineTemplate<CompendiumEntryViewProps>(
  { name: 'CompendiumEntryView' },
  (props): ReactElement => {
    const t = useT()
    const host = useHost()
    const [phase, setPhase] = useState<'loading' | 'ready' | 'failed'>('loading')
    const [loadError, setLoadError] = useState<string | null>(null)
    const [book, setBook] = useState<ScanCompendium | null>(null)
    const [entryLabel, setEntryLabel] = useState<string | null>(null)
    const [editingFile, setEditingFile] = useState<string | undefined>(props.entryFile)
    const [values, setValues] = useState<Record<string, string>>({})
    const [baseline, setBaseline] = useState<Record<string, string>>({})
    const [saveError, setSaveError] = useState<string | null>(null)
    const [savedNotice, setSavedNotice] = useState(false)
    const [saving, setSaving] = useState(false)
    const onDirtyChangeRef = useRef(props.onDirtyChange)
    onDirtyChangeRef.current = props.onDirtyChange
    // 只在挂载时读一次：新建保存后工作台会把 tab.entryFile 更新成新文件，但视图自己已经
    // 记住当前条目，不需要因为 prop 变化重新扫描（否则会重置刚保存的状态）
    const initialEntryFileRef = useRef(props.entryFile)

    const dirty = useMemo(() => {
      if (phase !== 'ready' || !book) return false
      return book.fields.some(
        (field) => (values[field.name] ?? '') !== (baseline[field.name] ?? '')
      )
    }, [phase, book, values, baseline])

    useEffect(() => {
      onDirtyChangeRef.current?.(dirty)
    }, [dirty])

    // 挂载 / 切换条目时从 project.scan 读字段表与条目：不直接读盘，规则归 project host
    useEffect(() => {
      let cancelled = false
      setPhase('loading')
      setLoadError(null)
      setSaveError(null)
      setSavedNotice(false)
      void (async () => {
        try {
          const scan = await host.invoke<ScanResult | null>('project', 'scan')
          if (cancelled) return
          if (!scan) {
            setLoadError(t('project.compendium.view.noProject'))
            setPhase('failed')
            return
          }
          const foundBook = findBook(scan.compendiums, props.bookDir)
          if (!foundBook) {
            setLoadError(t('project.compendium.view.bookNotFound'))
            setPhase('failed')
            return
          }
          let entry: ScanCompendiumEntry | undefined
          const requestedFile = initialEntryFileRef.current
          if (requestedFile !== undefined) {
            const foundEntry = findEntry(scan.compendiums, requestedFile)
            if (!foundEntry) {
              setLoadError(t('project.compendium.view.entryNotFound'))
              setPhase('failed')
              return
            }
            entry = foundEntry.entry
          }
          const initial: Record<string, string> = {}
          for (const field of foundBook.fields) {
            initial[field.name] = valueToInput(entry?.values[field.name])
          }
          setBook(foundBook)
          setEntryLabel(entry?.label ?? null)
          setEditingFile(entry?.file)
          setValues(initial)
          setBaseline(initial)
          setPhase('ready')
        } catch (reason) {
          if (cancelled) return
          setLoadError(reason instanceof Error ? reason.message : String(reason))
          setPhase('failed')
        }
      })()
      return () => {
        cancelled = true
      }
    }, [host, props.bookDir, t])

    const setFieldValue = (name: string, next: string): void => {
      setValues((current) => ({ ...current, [name]: next }))
      setSavedNotice(false)
      setSaveError(null)
    }

    const submit = (): void => {
      if (saving || phase !== 'ready' || !book) return
      const payload: Record<string, CompendiumValue> = {}
      for (const field of book.fields) {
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
            setSaveError(t('project.compendium.entry.numberInvalid', { field: field.name }))
            return
          }
          payload[field.name] = num
        } else if (type === 'bool') {
          payload[field.name] = raw === 'true'
        } else {
          payload[field.name] = raw
        }
      }
      setSaving(true)
      setSaveError(null)
      void (async () => {
        try {
          const result = editingFile
            ? await host.invoke<SaveResult>(
                'project',
                'updateCompendiumEntry',
                editingFile,
                payload
              )
            : await host.invoke<SaveResult>(
                'project',
                'createCompendiumEntry',
                props.bookDir,
                payload
              )
          if (!result.ok) {
            setSaveError(
              t('project.compendium.entry.saveFailed', {
                reason: result.reason ?? 'unknown',
                detail: result.detail ?? ''
              })
            )
            return
          }
          const entry = result.entry
          const next: Record<string, string> = {}
          for (const field of book.fields) {
            next[field.name] = valueToInput(entry.values[field.name])
          }
          setValues(next)
          setBaseline(next)
          setEditingFile(entry.file)
          setEntryLabel(entry.label)
          setSavedNotice(true)
          props.onSaved?.({ file: entry.file, id: entry.id, label: entry.label })
        } catch (reason) {
          setSaveError(reason instanceof Error ? reason.message : String(reason))
        } finally {
          setSaving(false)
        }
      })()
    }

    const heading = entryLabel ?? t('project.compendium.entry.titleCreate')

    return (
      <div
        data-slot="compendium-entry-view"
        className="bg-background text-foreground h-full min-h-0 overflow-auto"
      >
        <form
          className="mx-auto grid max-w-2xl gap-5 px-6 py-6"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          onKeyDown={(event) => {
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') {
              event.preventDefault()
              submit()
            }
          }}
        >
          <header className="grid gap-1">
            <div className="flex items-center gap-2">
              <BookOpen className="text-muted-foreground size-5 shrink-0" />
              <h1 className="text-lg font-medium">{heading}</h1>
            </div>
            <p className="text-muted-foreground text-xs">
              {book
                ? editingFile
                  ? t('project.compendium.entry.descriptionEdit', { book: book.name })
                  : t('project.compendium.entry.descriptionCreate', { book: book.name })
                : ''}
            </p>
          </header>

          {phase === 'loading' ? (
            <p role="status" className="text-muted-foreground text-xs">
              {t('project.compendium.view.loading')}
            </p>
          ) : null}

          {phase === 'failed' ? (
            <p role="alert" className="text-destructive text-xs">
              {loadError}
            </p>
          ) : null}

          {phase === 'ready' && book ? (
            <>
              <div className="grid gap-4">
                {book.fields.map((field, index) => {
                  const type = scalarTypeOf(field.type) ?? 'str'
                  const value = values[field.name] ?? ''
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
                      <Label htmlFor={`compendium-entry-view-${index}`}>
                        {field.name}
                        {field.name === 'id' ? (
                          <span className="text-destructive" aria-hidden="true">
                            *
                          </span>
                        ) : null}
                      </Label>
                      {type === 'bool' ? (
                        <select
                          id={`compendium-entry-view-${index}`}
                          value={value}
                          onChange={(event) => {
                            setFieldValue(field.name, event.currentTarget.value)
                          }}
                          className="border-input bg-background text-foreground focus-visible:border-ring focus-visible:ring-ring/50 h-8 w-full rounded-lg border px-2.5 text-sm outline-none focus-visible:ring-3"
                        >
                          <option value="">{t('project.compendium.entry.boolUnset')}</option>
                          <option value="true">{t('project.compendium.entry.boolTrue')}</option>
                          <option value="false">{t('project.compendium.entry.boolFalse')}</option>
                        </select>
                      ) : type === 'date' ? (
                        <DatePicker
                          value={value}
                          onChange={(next) => {
                            setFieldValue(field.name, next)
                          }}
                          {...(typeof field.min === 'string' ? { min: field.min } : {})}
                          {...(typeof field.max === 'string' ? { max: field.max } : {})}
                        />
                      ) : (
                        <Input
                          id={`compendium-entry-view-${index}`}
                          type="text"
                          inputMode={
                            type === 'int' ? 'numeric' : type === 'float' ? 'decimal' : undefined
                          }
                          value={value}
                          onChange={(event) => {
                            setFieldValue(field.name, event.currentTarget.value)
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

              {saveError ? (
                <p role="alert" className="text-destructive text-xs">
                  {saveError}
                </p>
              ) : null}

              <div className="border-border flex items-center justify-end gap-3 border-t pt-4">
                {savedNotice && !dirty ? (
                  <span role="status" className="text-muted-foreground text-xs">
                    {t('project.compendium.view.saved')}
                  </span>
                ) : null}
                <Button type="submit" size="sm" disabled={saving}>
                  {t('project.compendium.save')}
                </Button>
              </div>
            </>
          ) : null}
        </form>
      </div>
    )
  }
)
