import { Button } from '@nide/ui/kit/Button'
import { defineTemplate } from '@nide/ui/templates'

/**
 * 右侧内容区的两个面板：
 * - {@link ProjectList}：项目页
 * - {@link PluginList}：插件页（占位）
 *
 * 左栏导航在 `@nide/ui` 的 `SidebarNav`；这里只管右侧内容。
 */

/** 最近项目的一条记录（只保留界面需要的字段）。 */
export interface WelcomeProject {
  /** 项目根绝对路径 */
  path: string
  /** 显示名 */
  name: string
}

/** 项目面板的属性。 */
export interface ProjectListProps {
  /** 最近项目，最新在前 */
  projects: readonly WelcomeProject[]
  /** 点某个项目时调用 */
  onOpen: (path: string) => void
  /** 点"刷新"时调用 */
  onRefresh: () => void
  /** 正在处理某个动作时禁用 */
  busy?: boolean
  /** 上一步失败的原因 */
  error?: string | null
}

/**
 * 项目页：最近打开的项目 + 新建/打开（先禁用，等文件对话框能力）。
 */
export const ProjectList = defineTemplate<ProjectListProps>({ name: 'ProjectList' }, (props) => (
  <section className="nide-project-list">
    <header className="nide-project-list__header">
      <h2>项目</h2>
      <div className="nide-project-list__actions">
        <Button
          label="新建项目"
          variant="outline"
          size="sm"
          disabled
          title="等文件对话框能力（M1）"
        />
        <Button
          label="打开项目"
          variant="outline"
          size="sm"
          disabled
          title="等文件对话框能力（M1）"
        />
        <Button
          label="刷新"
          variant="default"
          size="sm"
          disabled={props.busy}
          onClick={() => {
            props.onRefresh()
          }}
        />
      </div>
    </header>

    {props.error ? <p className="nide-project-list__error">{props.error}</p> : null}

    {props.projects.length === 0 ? (
      <p className="nide-project-list__empty">
        还没有打开过项目。新建一个，或在"文件 → 打开"里选目录。
      </p>
    ) : (
      <ul className="nide-project-list__items">
        {props.projects.map((project) => (
          <li key={project.path}>
            <button
              type="button"
              disabled={props.busy}
              title={project.path}
              onClick={() => {
                props.onOpen(project.path)
              }}
            >
              <span className="nide-project-list__name">{project.name}</span>
              <span className="nide-project-list__path">{project.path}</span>
            </button>
          </li>
        ))}
      </ul>
    )}
  </section>
))

/**
 * 插件页：占位。
 *
 * 插件加载器（M4）落地后换成插件列表；现在只说明"这里会有什么"，不给假按钮。
 */
export const PluginList = defineTemplate({ name: 'PluginList' }, () => (
  <section className="nide-plugin-list">
    <header className="nide-plugin-list__header">
      <h2>插件</h2>
    </header>
    <p className="nide-plugin-list__empty">
      插件管理还没做（M4）：装在哪、启停了哪些、各自贡献了什么。
    </p>
  </section>
))
