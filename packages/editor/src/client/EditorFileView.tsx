import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react'
import { defineTemplate } from '@nide/ui-contracts'
import { useHost } from '@nide/sdk'
import { useT } from '@nide/i18n'
import { MonacoEditor } from './MonacoEditor.tsx'

/** `EditorFileView` 模板的属性。 */
export interface EditorFileViewProps {
  /** 要打开的文件路径（必须在当前项目根内；由 `editor` RPC 校验） */
  path: string
  /** Monaco 语言 id；不传按扩展名推断（`.md` / `.markdown` → `markdown`，其余 `plaintext`） */
  language?: string
  /** 无障碍标签；不传用文件名 */
  label?: string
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
 * - 编辑内容通过 `editor.write(path, text)` 保存：Ctrl/Cmd+S 或右下角"保存"按钮；
 * - 底部状态条显示"已保存 / 未保存 / 保存中"与保存失败原因；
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
    const [saving, setSaving] = useState(false)
    const textRef = useRef<string | null>(null)
    const savedRef = useRef('')
    const savingRef = useRef(false)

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
      setSaving(true)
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
          setSaving(false)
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
      <div data-slot="editor-document" className="flex h-full min-h-0 min-w-0 flex-col">
        <div className="min-h-0 min-w-0 flex-1">
          <MonacoEditor
            value={text}
            language={props.language ?? inferLanguage(props.path)}
            label={props.label ?? baseName(props.path)}
            onChange={handleChange}
            onSave={handleSaveShortcut}
          />
        </div>
        <div className="bg-muted text-muted-foreground border-border flex h-7 shrink-0 items-center gap-2 border-t px-2 text-xs">
          <span role="status">
            {t(dirty ? 'editor.document.unsaved' : 'editor.document.saved')}
          </span>
          {saveError ? (
            <span role="alert" className="text-destructive truncate">
              {saveError}
            </span>
          ) : null}
          <button
            type="button"
            className="text-foreground hover:bg-accent ml-auto rounded-sm px-2 py-0.5 text-xs disabled:opacity-50"
            disabled={saving || !dirty}
            onClick={() => {
              save()
            }}
          >
            {t(saving ? 'editor.document.saving' : 'editor.document.save')}
          </button>
        </div>
      </div>
    )
  }
)
