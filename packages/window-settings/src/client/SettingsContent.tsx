import { defineTemplate } from '@nide/ui/templates'

/** 设置页内容的属性。 */
export interface SettingsContentProps {
  /** 打开设置时带过来的项目路径；没有项目时为 `null` */
  projectPath: string | null
}

/**
 * 设置页内容：先只有"当前项目"一段。
 *
 * 项目路径可能为空——从欢迎页打开设置时没有项目，这里要明确说"未指定"，
 * 而不是显示一个空行让人猜。
 */
export const SettingsContent = defineTemplate<SettingsContentProps>(
  { name: 'SettingsContent' },
  (props) => (
    <div className="nide-settings">
      <header className="nide-settings__header">
        <h1>设置</h1>
      </header>

      <section className="nide-settings__section">
        <h2>当前项目</h2>
        {props.projectPath ? (
          <p className="nide-settings__path">{props.projectPath}</p>
        ) : (
          <p className="nide-settings__empty">未指定项目（从欢迎页打开）。</p>
        )}
      </section>

      <section className="nide-settings__section">
        <h2>其它</h2>
        <p className="nide-settings__empty">外观、编辑器、AI 供应商等设置还没做（M1）。</p>
      </section>
    </div>
  )
)
