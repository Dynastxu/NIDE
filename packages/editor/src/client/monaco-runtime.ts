// 只要编辑器内核 + Markdown 高亮；完整入口（`monaco-editor`）会带上全部语言与 ts/json 等
// 大 worker（构建产物 17MB+）。小说正文是 Markdown，先只注册这一种语言。
import * as monaco from '@nide/monaco/editor/editor.api'
import '@nide/monaco/languages/definitions/markdown/register'
import EditorWorker from '@nide/monaco/editor/editor.worker?worker'

/** 创建 Monaco 编辑器时的参数（默认值已由 `MonacoEditor` 填好）。 */
export interface MonacoEditorRuntimeOptions {
  /** 初始内容 */
  value: string
  /** Monaco 语言 id，例如 `markdown` */
  language: string
  /** 是否只读 */
  readOnly: boolean
  /** 无障碍标签（可选） */
  label?: string
}

/** 已创建编辑器实例的句柄：受控更新与释放。 */
export interface MonacoEditorHandle {
  /**
   * 设置编辑器内容（与当前内容相同则不动，避免重置光标）。
   *
   * @param value - 新内容
   */
  setValue(value: string): void
  /**
   * 切换语言。
   *
   * @param language - Monaco 语言 id
   */
  setLanguage(language: string): void
  /**
   * 切换只读。
   *
   * @param readOnly - 是否只读
   */
  setReadOnly(readOnly: boolean): void
  /** 销毁编辑器实例与监听（必须调用，否则 model 泄漏）。 */
  dispose(): void
}

/**
 * Monaco 通过全局 `MonacoEnvironment` 找 worker。
 *
 * 只给内建的 editor worker：现在只用 markdown / plaintext，不触发 json / ts 等语言服务
 * 的 worker（以后要加就按 label 分派，见 ADR 0030）。
 */
const globalEnv = globalThis as unknown as {
  MonacoEnvironment?: { getWorker?: () => Worker }
}
globalEnv.MonacoEnvironment = {
  getWorker: () => new EditorWorker()
}

/**
 * 在当前文档里创建一个 Monaco 编辑器。
 *
 * 必须只在浏览器里、且通过动态 `import('./monaco-runtime.ts')` 调用：本模块静态 import
 * 了 `@nide/monaco` 的编辑器和语言注册，属于按需加载的大 chunk。
 *
 * @param container - 挂载编辑器的容器元素
 * @param options - 初始内容、语言、只读与无障碍标签
 * @param onChange - 内容变化回调（每次用户编辑）
 * @param onSave - Ctrl/Cmd+S 时调用，参数是编辑器当前全文（可选）
 * @returns 句柄；调用方需在卸载时 `dispose()`
 */
export function createMonacoEditor(
  container: HTMLElement,
  options: MonacoEditorRuntimeOptions,
  onChange: (value: string) => void,
  onSave?: (value: string) => void
): MonacoEditorHandle {
  const editor = monaco.editor.create(container, {
    value: options.value,
    language: options.language,
    theme: 'vs-dark',
    readOnly: options.readOnly,
    automaticLayout: true,
    wordWrap: 'on',
    minimap: { enabled: false },
    scrollBeyondLastLine: false,
    ariaLabel: options.label
  })

  // Ctrl/Cmd+S：用 Monaco 的命令注册，避免触发浏览器“保存网页”
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
    onSave?.(editor.getValue())
  })

  const subscription = editor.onDidChangeModelContent(() => {
    onChange(editor.getValue())
  })

  return {
    setValue: (value) => {
      if (editor.getValue() !== value) editor.setValue(value)
    },
    setLanguage: (language) => {
      const model = editor.getModel()
      if (model && model.getLanguageId() !== language) {
        monaco.editor.setModelLanguage(model, language)
      }
    },
    setReadOnly: (readOnly) => {
      editor.updateOptions({ readOnly })
    },
    dispose: () => {
      subscription.dispose()
      editor.dispose()
    }
  }
}
