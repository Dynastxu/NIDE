import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { useHost } from '@nide/sdk'
import { SidebarLayout } from '@nide/ui'
import { RecentProjects, WelcomeContent, type WelcomeProject } from './WelcomeContent.tsx'
import './welcome.css'

/**
 * 欢迎窗口：左侧最近项目、右侧内容。
 *
 * 负责取数据（`project.list` / `project.open`），布局用 `@nide/ui` 的 `SidebarLayout`。
 */
export function WelcomeView(): ReactElement {
  // useHost 每次调用都返回新对象；用 lazy state 固定一份，避免 effect 反复触发
  const [host] = useState(() => useHost())
  const [projects, setProjects] = useState<readonly WelcomeProject[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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

  useEffect(() => {
    refresh()
  }, [refresh])

  return (
    <SidebarLayout
      slots={{
        nav: <RecentProjects projects={projects} busy={busy} onOpen={open} />,
        main: <WelcomeContent busy={busy} error={error} onRefresh={refresh} />
      }}
    />
  )
}
