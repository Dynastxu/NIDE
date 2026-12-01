import { useCallback, useEffect, useState, type ReactElement } from 'react'
import { useHost } from '@nide/sdk'
import { WelcomeContent, type WelcomeProject } from './WelcomeContent.tsx'
import './welcome.css'

/**
 * 欢迎窗口的界面。
 *
 * 负责取数据（`project.list` / `project.open`），展示交给 {@link WelcomeContent}。
 * 宿主没起来（`useHost().available()` 为 false）时只显示空列表，不阻塞界面。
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
    <>
      {error ? <p className="nide-welcome__error">{error}</p> : null}
      <WelcomeContent projects={projects} busy={busy} onOpen={open} onCreate={refresh} />
    </>
  )
}
