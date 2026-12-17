import { useEffect, useRef, useState, type ReactElement } from 'react'
import { defineTemplate } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'
import type { MonacoEditorHandle } from './monaco-runtime.ts'

/** `MonacoEditor` 模板的属性。 */
export interface MonacoEditorProps {
  /** 内容（受控：变了会同步进编辑器；不传则是一份空草稿） */
  value?: string
  /** Monaco 语言 id，默认 `markdown` */
  language?: string
  /** 是否只读，默认 `false` */
  readOnly?: boolean
  /** 用户每次编辑后的回调 */
  onChange?: (value: string) => void
  /** 用户按 Ctrl/Cmd+S 时回调（参数是编辑器当前全文） */
  onSave?: (value: string) => void
  /** 无障碍标签（可选） */
  label?: string
}

/** 编辑器的加载阶段：加载中 / 就绪 / 加载失败。 */
type EditorPhase = 'loading' | 'ready' | 'failed'

/**
 * 预加载 Monaco 运行时 chunk（不创建编辑器实例）。
 *
 * 工作台空闲时或打开文件时提前调用，与 `editor.read` 并行；动态 import 由浏览器缓存，
 * 重复调用不会重复下载。预加载失败不抛出：真正挂载 `MonacoEditor` 时会再次加载并显示错误。
 */
export function preloadMonaco(): void {
  void import('./monaco-runtime.ts').catch(() => {
    // 预加载失败不打扰用户；挂载编辑器时还会再 import 一次并展示错误状态
  })
}

/**
 * Monaco 文本编辑器模板（ADR 0030）。
 *
 * - 模块顶层不 import monaco；挂载后才动态加载 `monaco-runtime.ts`（独立 chunk），
 *   所以欢迎 / 设置 / 错误窗口不会下载 Monaco。
 * - 自己管容器、实例创建与销毁、以及 `value` / `language` / `readOnly` 的受控同步；
 *   不读文件、不调 RPC、不管保存——那些属于调用方。
 * - 本地打包：worker 由 `?worker` 本地导入，运行时不访问 CDN。
 *
 * @example
 * ```tsx
 * <MonacoEditor language="markdown" value={text} onChange={setText} />
 * ```
 */
export const MonacoEditor = defineTemplate<MonacoEditorProps>(
  { name: 'MonacoEditor' },
  (props): ReactElement => {
    const t = useT()
    const containerRef = useRef<HTMLDivElement | null>(null)
    const handleRef = useRef<MonacoEditorHandle | null>(null)
    const onChangeRef = useRef(props.onChange)
    onChangeRef.current = props.onChange
    const onSaveRef = useRef(props.onSave)
    onSaveRef.current = props.onSave
    const [phase, setPhase] = useState<EditorPhase>('loading')
    const [error, setError] = useState<string | null>(null)

    // 首次渲染时的 props：异步加载完成时用它创建，避免把加载期间变过的值当成初始值
    const initialRef = useRef<MonacoEditorProps>(props)

    useEffect(() => {
      const container = containerRef.current
      if (!container) return

      let cancelled = false
      void import('./monaco-runtime.ts')
        .then(({ createMonacoEditor }) => {
          if (cancelled) return
          try {
            const initial = initialRef.current
            handleRef.current = createMonacoEditor(
              container,
              {
                value: initial.value ?? '',
                language: initial.language ?? 'markdown',
                readOnly: initial.readOnly ?? false,
                ...(initial.label === undefined ? {} : { label: initial.label })
              },
              (next) => {
                onChangeRef.current?.(next)
              },
              (value) => {
                onSaveRef.current?.(value)
              }
            )
            setPhase('ready')
          } catch (reason) {
            setError(reason instanceof Error ? reason.message : String(reason))
            setPhase('failed')
          }
        })
        .catch((reason: unknown) => {
          if (cancelled) return
          setError(reason instanceof Error ? reason.message : String(reason))
          setPhase('failed')
        })

      return () => {
        cancelled = true
        handleRef.current?.dispose()
        handleRef.current = null
      }
    }, [])

    // 受控同步：外部 value 变了就写进编辑器；用户自己编辑回来的值相同，setValue 里会跳过
    useEffect(() => {
      if (phase !== 'ready') return
      if (props.value !== undefined) handleRef.current?.setValue(props.value)
    }, [phase, props.value])

    useEffect(() => {
      if (phase !== 'ready') return
      handleRef.current?.setLanguage(props.language ?? 'markdown')
    }, [phase, props.language])

    useEffect(() => {
      if (phase !== 'ready') return
      handleRef.current?.setReadOnly(props.readOnly ?? false)
    }, [phase, props.readOnly])

    return (
      <div
        data-slot="monaco-editor"
        data-state={phase}
        className="relative h-full w-full overflow-hidden"
      >
        <div ref={containerRef} className="absolute inset-0" />
        {phase === 'loading' ? (
          <div
            role="status"
            className="text-muted-foreground pointer-events-none absolute inset-0 flex items-center justify-center text-xs"
          >
            {t('editor.loading')}
          </div>
        ) : null}
        {phase === 'failed' ? (
          <div
            role="alert"
            className="text-destructive absolute inset-0 flex items-center justify-center p-4 text-xs"
          >
            {t('editor.loadFailed')}
            {error ? `: ${error}` : ''}
          </div>
        ) : null}
      </div>
    )
  }
)
