import { Card, CardContent, CardHeader, CardTitle } from '@nide/ui/components/ui/card'
import { ScrollArea } from '@nide/ui/components/ui/scroll-area'
import { Separator } from '@nide/ui/components/ui/separator'
import { Button } from '@nide/ui/kit/Button'
import { defineTemplate } from '@nide/ui-contracts'

/**
 * 右侧内容区的两个面板（ADR 0023 之后全部用 shadcn 组件）：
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
  <section className="flex h-full min-h-0 flex-col gap-4 p-8">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">项目</h2>
      <div className="flex gap-2">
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
          size="sm"
          disabled={props.busy}
          onClick={() => {
            props.onRefresh()
          }}
        />
      </div>
    </div>

    {props.error ? <p className="text-destructive text-sm">{props.error}</p> : null}

    <Card className="flex min-h-0 flex-1 flex-col">
      <CardHeader>
        <CardTitle>最近打开</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="min-h-0 flex-1 pt-4">
        {props.projects.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            还没有打开过项目。新建一个，或在"文件 → 打开"里选目录。
          </p>
        ) : (
          <ScrollArea className="h-full">
            <ul className="flex flex-col gap-1 pr-3">
              {props.projects.map((project) => (
                <li key={project.path}>
                  <button
                    type="button"
                    disabled={props.busy}
                    title={project.path}
                    className="hover:bg-accent hover:text-accent-foreground flex w-full flex-col gap-0.5 rounded-md border border-transparent px-3 py-2 text-left disabled:opacity-50"
                    onClick={() => {
                      props.onOpen(project.path)
                    }}
                  >
                    <span className="text-sm font-medium">{project.name}</span>
                    <span className="text-muted-foreground truncate font-mono text-xs">
                      {project.path}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  </section>
))

/**
 * 插件页：占位。
 *
 * 插件加载器（M4）落地后换成插件列表；现在只说明"这里会有什么"，不给假按钮。
 */
export const PluginList = defineTemplate({ name: 'PluginList' }, () => (
  <section className="flex h-full min-h-0 flex-col gap-4 p-8">
    <h2 className="text-lg font-semibold">插件</h2>
    <Card>
      <CardHeader>
        <CardTitle>还没有可用插件</CardTitle>
      </CardHeader>
      <Separator />
      <CardContent className="pt-4">
        <p className="text-muted-foreground text-sm">
          插件管理还没做（M4）：装在哪、启停了哪些、各自贡献了什么。
        </p>
      </CardContent>
    </Card>
  </section>
))
