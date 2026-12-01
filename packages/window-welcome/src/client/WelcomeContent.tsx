import { defineTemplate } from '@nide/ui/templates'

/**
 * 欢迎窗口里的两个可复用片段：
 * - {@link RecentProjects}：左侧导航（最近项目）
 * - {@link WelcomeContent}：右侧内容（标题、动作、空状态）
 *
 * 数据收集在 `WelcomeView`，这里只做展示，方便单测。
 */

/** 最近项目的一条记录（只保留界面需要的字段）。 */
export interface WelcomeProject {
  /** 项目根绝对路径 */
  path: string
  /** 显示名 */
  name: string
}

/** 左侧导航的属性。 */
export interface RecentProjectsProps {
  /** 最近项目，最新在前 */
  projects: readonly WelcomeProject[]
  /** 点某个项目时调用 */
  onOpen: (path: string) => void
  /** 正在处理某个动作时禁用 */
  busy?: boolean
}

/**
 * 左侧导航：最近打开的项目。
 *
 * 空列表时给一句引导，而不是空白——用户第一次打开时这里什么都没有。
 */
export const RecentProjects = defineTemplate<RecentProjectsProps>(
  { name: 'RecentProjects' },
  (props) => (
    <section className="nide-recent">
      <h2 className="nide-recent__title">最近打开</h2>
      {props.projects.length === 0 ? (
        <p className="nide-recent__empty">还没有打开过项目</p>
      ) : (
        <ul className="nide-recent__list">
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
                <span className="nide-recent__name">{project.name}</span>
                <span className="nide-recent__path">{project.path}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
)

/** 右侧内容的属性。 */
export interface WelcomeContentProps {
  /** 点"刷新"时调用 */
  onRefresh: () => void
  /** 正在处理某个动作时禁用 */
  busy?: boolean
  /** 上一步失败的原因 */
  error?: string | null
}

/**
 * 右侧内容：这是什么、能做什么。
 *
 * 新建/打开按钮先禁用——文件对话框能力（M1）还没落地，禁用比给一个点了没反应的按钮诚实。
 */
export const WelcomeContent = defineTemplate<WelcomeContentProps>(
  { name: 'WelcomeContent' },
  (props) => (
    <div className="nide-welcome">
      <header className="nide-welcome__header">
        <h1>NIDE</h1>
        <p className="nide-welcome__lead">写小说的 IDE。左边是项目，右边是正文。</p>
      </header>

      {props.error ? <p className="nide-welcome__error">{props.error}</p> : null}

      <div className="nide-welcome__actions">
        <button type="button" disabled title="等文件对话框能力（M1）">
          新建项目
        </button>
        <button type="button" disabled title="等文件对话框能力（M1）">
          打开项目
        </button>
        <button
          type="button"
          disabled={props.busy}
          onClick={() => {
            props.onRefresh()
          }}
        >
          刷新
        </button>
      </div>

      <p className="nide-welcome__hint">
        从左侧选一个最近项目，或者等"新建 / 打开"可用之后从这里开始。
      </p>
    </div>
  )
)
