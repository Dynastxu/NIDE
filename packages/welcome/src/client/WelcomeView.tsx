import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { FolderOpen, Puzzle } from 'lucide-react'
import { pickDirectory, useHost, windowControls } from '@nide/sdk'
import { titleBarActions } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'
import { SidebarLayout, SidebarNav, type SidebarNavItem } from '@nide/ui'
import { PluginList, ProjectList, type WelcomeProject } from './WelcomeContent.tsx'
import { SettingsAction } from './SettingsAction.tsx'
import './welcome.css'

/**
 * 欢迎窗口：左栏是"标题 + 导航"，右栏是当前导航项的内容。
 *
 * 数据（`project.list` / `project.open`）在这里取，布局与导航用 `@nide/ui` 的模板，
 * 文案走词条（`welcome.*` / `ui.sidebar.*`）。
 */

/** 当前选中的导航项。 */
type Section = 'projects' | 'plugins'

/**
 * 欢迎窗口。
 *
 * @returns 左右布局
 */
export function WelcomeView(): ReactElement {
  // useHost 每次调用都返回新对象；用 lazy state 固定一份，避免 effect 反复触发
  const [host] = useState(() => useHost())
  const [section, setSection] = useState<Section>('projects')
  const [projects, setProjects] = useState<readonly WelcomeProject[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const t = useT()

  const navItems: readonly SidebarNavItem[] = [
    { id: 'projects', label: t('welcome.projects.title'), icon: <FolderOpen /> },
    { id: 'plugins', label: t('welcome.plugins.title'), icon: <Puzzle /> }
  ]

  /**
   * 拉最近项目列表。
   */
  const refresh = useCallback((): void => {
    setBusy(true)
    host
      .invoke<WelcomeProject[]>('project', 'list')
      .then((list) => {
        setProjects(list ?? [])
        setError(null)
      })
      .catch((reason: unknown) => {
        setError(reason instanceof Error ? reason.message : String(reason))
      })
      .finally(() => {
        setBusy(false)
      })
  }, [host])

  /**
   * 新建或打开一个目录，成功后刷新列表并打开工作台窗口。
   *
   * 两条入口（选目录 / 点最近项目）都走这里，避免只有一条路会开窗。
   * 每一步都写一条可见提示：没反应时能看出卡在第几步。
   *
   * @param mode - create 新建，open 打开已有
   * @param dir - 项目根目录
   */
  const runProjectAction = useCallback(
    (mode: 'create' | 'open', dir: string): void => {
      setBusy(true)
      void (async () => {
        try {
          // 15 秒不返回就当成错误：卡住比报错更难排查
          const result = await Promise.race([
            host.invoke<{ ok: boolean; reason?: string; detail?: string }>(
              'project',
              mode === 'create' ? 'create' : 'open',
              dir
            ),
            new Promise<{ ok: false; reason: string; detail: string }>((resolve) => {
              setTimeout(() => {
                resolve({ ok: false, reason: 'timeout', detail: 'host 15 秒未响应' })
              }, 15_000)
            })
          ])
          if (!result.ok) {
            setError(
              t('welcome.projects.actionFailed', {
                reason: result.reason ?? 'unknown',
                detail: result.detail ?? ''
              })
            )
            setNotice(null)
            return
          }
          setError(null)
          setNotice(
            t(mode === 'create' ? 'welcome.projects.created' : 'welcome.projects.opened', {
              path: dir
            })
          )
          refresh()
          windowControls().openWindow({ id: 'window-workbench', projectPath: dir })
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason))
          setNotice(null)
        } finally {
          setBusy(false)
        }
      })()
    },
    [host, refresh, t]
  )

  /**
   * 点最近项目：打开它并进工作台。
   *
   * @param path - 项目根
   */
  const open = useCallback(
    (path: string): void => {
      runProjectAction('open', path)
    },
    [runProjectAction]
  )

  /**
   * 选目录后新建或打开项目。
   *
   * @param mode - create 新建，open 打开已有
   */
  const chooseDirectory = useCallback(
    (mode: 'create' | 'open'): void => {
      void (async () => {
        const dir = await pickDirectory(
          t(mode === 'create' ? 'welcome.projects.create' : 'welcome.projects.open')
        )
        if (!dir) {
          setNotice(t('welcome.projects.cancelled'))
          return
        }
        runProjectAction(mode, dir)
      })()
    },
    [runProjectAction, t]
  )

  useEffect(() => {
    refresh()
  }, [refresh])

  // 标题栏右侧的"设置"按钮：窗口挂载时注册，卸载时撤销
  useEffect(() => titleBarActions.register(SettingsAction), [])

  return (
    <SidebarLayout
      slots={{
        nav: (
          <SidebarNav
            title="NIDE"
            subtitle={t('ui.sidebar.workspace')}
            footer={t('ui.sidebar.footer')}
            items={navItems}
            activeId={section}
            onSelect={(id) => {
              setSection(id === 'plugins' ? 'plugins' : 'projects')
            }}
          />
        ),
        main:
          section === 'projects' ? (
            <ProjectList
              projects={projects}
              busy={busy}
              error={error}
              notice={notice}
              onOpen={open}
              onCreate={() => {
                chooseDirectory('create')
              }}
              onOpenDirectory={() => {
                chooseDirectory('open')
              }}
              onRefresh={refresh}
            />
          ) : (
            <PluginList />
          )
      }}
    />
  )
}
