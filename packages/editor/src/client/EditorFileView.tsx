import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { defineTemplate } from '@nide/ui-contracts'
import { useHost } from '@nide/sdk'
import { useT } from '@nide/i18n'
import { MonacoEditor, preloadMonaco } from './MonacoEditor.tsx'

/** `EditorFileView` 模板的属性。 */
export interface EditorFileViewProps {
  /** 要打开的文件路径（必须在当前项目根内；由 `editor` RPC 校验） */
  path: string
  /** Monaco 语言 id；不传按扩展名推断（`.md` / `.markdown` → `markdown`，其余 `plaintext`） */
  language?: string
  /** 无障碍标签；不传用文件名 */
  label?: string
  /**
   * 未保存状态变化时回调。
   *
   * 加载完成 / 保存成功后为 `false`，用户编辑后为 `true`。工作台用它更换标签页的
   * 关闭 icon，并在关闭前决定是否弹确认。
   */
  onDirtyChange?: (dirty: boolean) => void
}

/** `editor.read` 的返回。 */
type ReadResult = { ok: true; text: string } | { ok: false; reason?: string; detail?: string }

/** `editor.write` 的返回。 */
type WriteResult = { ok: true } | { ok: false; reason?: string; detail?: string }

/**
 * 根据文件路径推断 Monaco 语言 id。
 *
 * @param filePath - 文件路径
 * @returns `markdown` 或 `plaintext`
 */
function inferLanguage(filePath: string): string {
  const lower = filePath.toLowerCase()
  return lower.endsWith('.md') || lower.endsWith('.markdown') ? 'markdown' : 'plaintext'
}

/** 取路径最后一段作为默认标签名。 */
function baseName(filePath: string): string {
  const parts = filePath.split(/[\\/]/u)
  return parts[parts.length - 1] ?? filePath
}

/**
 * 打开并编辑一个文本文件（ADR 0031）。
 *
 * - 挂载后调 `editor.read(path)` 取正文；失败显示原因，不自动重试；
 * - 编辑内容通过 `editor.write(path, text)` 保存：`Ctrl/Cmd+S`；
 * - **不渲染状态条 / 保存按钮**：未保存状态通过 `onDirtyChange` 交给调用方（工作台用标签页的
 *   关闭 icon 表示，并在关闭前确认）；保存失败时在编辑器右上角显示内联错误提示；
 * - 不自己管标签页：由调用方（工作台的 `TabView`）负责显示与关闭。
 */
export const EditorFileView = defineTemplate<EditorFileViewProps>(
  { name: 'EditorFileView' },
  (props): ReactElement => {
    const t = useT()
    const host = useHost()
    const [text, setText] = useState<string | null>(null)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [saveError, setSaveError] = useState<string | null>(null)
    const [dirty, setDirty] = useState(false)
    const textRef = useRef<string | null>(null)
    const savedRef = useRef('')
    const savingRef = useRef(false)
    const onDirtyChangeRef = useRef(props.onDirtyChange)
    onDirtyChangeRef.current = props.onDirtyChange

    useEffect(() => {
      onDirtyChangeRef.current?.(dirty)
    }, [dirty, props.path])

    // 与 editor.read 并行：正文还没回来就先加载 Monaco 运行时 chunk，避免两个等待串行
    useEffect(() => {
      preloadMonaco()
    }, [props.path])

    useEffect(() => {
      let cancelled = false
      setText(null)
      setLoadError(null)
      setSaveError(null)
      setDirty(false)
      textRef.current = null

      void host
        .invoke<ReadResult>('editor', 'read', props.path)
        .then((result) => {
          if (cancelled) return
          if (!result.ok) {
            setLoadError(
              t('editor.document.openFailedFormat', {
                reason: result.reason ?? 'unknown',
                detail: result.detail ?? ''
              })
            )
            return
          }
          textRef.current = result.text
          savedRef.current = result.text
          setText(result.text)
        })
        .catch((reason: unknown) => {
          if (cancelled) return
          setLoadError(
            t('editor.document.openFailedFormat', {
              reason: 'invoke-failed',
              detail: reason instanceof Error ? reason.message : String(reason)
            })
          )
        })

      return () => {
        cancelled = true
      }
    }, [host, props.path, t])

    /** 保存当前全文（`textRef` 永远是最新内容，不依赖闭包里的 state）。 */
    const save = useCallback((): void => {
      const value = textRef.current
      if (value === null || savingRef.current) return

      savingRef.current = true
      setSaveError(null)
      void host
        .invoke<WriteResult>('editor', 'write', props.path, value)
        .then((result) => {
          if (!result.ok) {
            setSaveError(
              t('editor.document.saveFailedFormat', {
                reason: result.reason ?? 'unknown',
                detail: result.detail ?? ''
              })
            )
            return
          }
          savedRef.current = value
          setDirty(textRef.current !== savedRef.current)
        })
        .catch((reason: unknown) => {
          setSaveError(
            t('editor.document.saveFailedFormat', {
              reason: 'invoke-failed',
              detail: reason instanceof Error ? reason.message : String(reason)
            })
          )
        })
        .finally(() => {
          savingRef.current = false
        })
    }, [host, props.path, t])

    /** 用户每次编辑：记下最新文本与脏标记。 */
    const handleChange = useCallback((value: string): void => {
      textRef.current = value
      setText(value)
      setDirty(value !== savedRef.current)
      setSaveError(null)
    }, [])

    /** Ctrl/Cmd+S：先把 Monaco 给的最新值记下来，再保存。 */
    const handleSaveShortcut = useCallback(
      (value: string): void => {
        textRef.current = value
        savingRef.current = false
        save()
      },
      [save]
    )

    if (loadError) {
      return (
        <div
          role="alert"
          className="text-destructive flex h-full items-center justify-center p-4 text-xs"
        >
          {loadError}
        </div>
      )
    }

    if (text === null) {
      return (
        <p role="status" className="text-muted-foreground p-3 text-xs">
          {t('editor.document.loading')}
        </p>
      )
    }

    return (
      <div data-slot="editor-document" className="relative h-full min-h-0 min-w-0">
        <div className="h-full min-h-0 min-w-0">
          <MonacoEditor
            value={text}
            language={props.language ?? inferLanguage(props.path)}
            label={props.label ?? baseName(props.path)}
            onChange={handleChange}
            onSave={handleSaveShortcut}
          />
        </div>
        {saveError ? (
          <div
            role="alert"
            className="bg-background text-destructive border-border absolute top-2 right-2 max-w-md rounded-md border px-2 py-1 text-xs shadow-md"
          >
            {saveError}
          </div>
        ) : null}
      </div>
    )
  }
)
