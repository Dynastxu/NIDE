import { defineTemplate } from '@nide/ui/templates'

/**
 * 欢迎页展示的一条最近项目。
 *
 * 只保留界面需要的字段——不从 `@nide/project` 引类型，窗口包不该依赖能力包的实现。
 */
export interface WelcomeProject {
  /** 项目根绝对路径 */
  path: string
  /** 显示名 */
  name: string
}

/** 欢迎页内容的属性。 */
export interface WelcomeContentProps {
  /** 最近项目（最新在前） */
  projects: readonly WelcomeProject[]
  /** 点某个项目时调用 */
  onOpen: (path: string) => void
  /** 点"新建项目"时调用 */
  onCreate: () => void
  /** 正在处理某个动作时禁用按钮 */
  busy?: boolean
}

/**
 * 欢迎页内容。
 *
 * 纯展示：不拉数据、不调宿主，方便单测与复用。数据由 `WelcomeView` 负责取。
 */
export const WelcomeContent = defineTemplate<WelcomeContentProps>(
  { name: 'WelcomeContent' },
  (props) => (
    <main className="nide-welcome">
      <header className="nide-welcome__header">
        <h1>NIDE</h1>
        <p className="nide-welcome__lead">写小说的 IDE。左边是项目，右边是正文。</p>
      </header>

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
            props.onCreate()
          }}
        >
          刷新
        </button>
      </div>

      <section className="nide-welcome__recent">
        <h2>最近打开</h2>
        {props.projects.length === 0 ? (
          <p className="nide-welcome__empty">
            还没有打开过项目。新建一个，或在"文件 → 打开"里选目录。
          </p>
        ) : (
          <ul>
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
                  <span className="nide-welcome__name">{project.name}</span>
                  <span className="nide-welcome__path">{project.path}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
)
