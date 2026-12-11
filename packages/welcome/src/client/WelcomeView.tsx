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
   * 打开一个项目；成功后刷新列表（openedAt 会变）。
   *
   * @param path - 项目根
   */
  const open = useCallback(
    (path: string): void => {
      setBusy(true)
      host
        .invoke('project', 'open', path)
        .then(() => refresh())
        .catch((reason: unknown) => {
          setError(reason instanceof Error ? reason.message : String(reason))
          setBusy(false)
        })
    },
    [host, refresh]
  )

  /**
   * 选目录后新建或打开项目；成功后打开工作台窗口。
   *
   * 每一步都写一条可见提示：没反应时能看出卡在第几步。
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

        setNotice(t('welcome.projects.picked', { path: dir }))
        console.log('[welcome] 选中目录', dir)
        setBusy(true)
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
          console.log('[welcome] project 返回', result)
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
          setNotice(t('welcome.projects.created', { path: dir }))
          refresh()
          windowControls().openWindow({ id: 'window-workbench', projectPath: dir })
          console.log('[welcome] 已请求打开工作台窗口')
        } catch (reason) {
          console.error('[welcome] 失败', reason)
          setError(reason instanceof Error ? reason.message : String(reason))
          setNotice(null)
        } finally {
          setBusy(false)
        }
      })()
    },
    [host, refresh, t]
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
