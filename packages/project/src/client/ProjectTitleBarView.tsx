import { useCallback, useState, type ReactElement } from 'react'
import { Check, ChevronDown, Clock, Folder, FolderOpen, FolderPlus } from 'lucide-react'
import { useT } from '@nide/i18n'
import { bootInfo, useHost } from '@nide/sdk'
import { defineTemplate } from '@nide/ui-contracts'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@nide/ui/components/ui/dropdown-menu'
import { pickAndRunProject, runProjectAction } from './project-actions.ts'

/** `project.list` 里的一项。 */
interface ProjectSummary {
  /** 项目根绝对路径 */
  path: string
  /** 显示名 */
  name: string
}

/** 从路径取末段作为显示名（最近列表还没返回时用）。 */
function baseName(root: string): string {
  const trimmed = root.replace(/[\\/]+$/, '')
  return trimmed.split(/[\\/]/).pop() || root
}

/**
 * 标题栏左侧的项目视图：按钮显示当前项目，下拉列出当前项目与最近项目。
 *
 * 由项目包在启动时注册进 `titleBarViews`（left / priority 100）；点击最近项目会先
 * 调 `project.open`，成功后打开一个指向该项目的工作台窗口。
 */
export const ProjectTitleBarView = defineTemplate(
  { name: 'ProjectTitleBarView' },
  (): ReactElement | null => {
    const t = useT()
    const [host] = useState(() => useHost())
    const [open, setOpen] = useState(false)
    const [projects, setProjects] = useState<readonly ProjectSummary[]>([])
    const [loading, setLoading] = useState(false)
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState<string | null>(null)

    const boot = bootInfo()
    const currentPath = boot?.projectPath ?? null
    const currentName = currentPath ? baseName(currentPath) : null

    const refresh = useCallback((): void => {
      setLoading(true)
      host
        .invoke<ProjectSummary[]>('project', 'list')
        .then((list) => {
          setProjects(Array.isArray(list) ? list : [])
        })
        .catch(() => {
          setProjects([])
        })
        .finally(() => {
          setLoading(false)
        })
    }, [host])

    const openProject = useCallback(
      (path: string): void => {
        if (busy) return
        setBusy(true)
        setError(null)
        void runProjectAction('open', path).then((result) => {
          setBusy(false)
          if (!result.ok) {
            setError(
              t('project.titlebar.openFailed', {
                reason: result.reason ?? 'unknown',
                detail: result.detail ?? ''
              })
            )
            return
          }
          setOpen(false)
        })
      },
      [busy, t]
    )

    const recent = projects.filter((project) => project.path !== currentPath)

    // 设置 / 错误窗口没有项目上下文，不显示项目切换视图（贡献仍注册，主窗口与欢迎窗口可用）。
    if (boot?.window === 'window-settings' || boot?.window === 'window-error') return null

    return (
      <DropdownMenu
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (next) {
            setError(null)
            refresh()
          }
        }}
      >
        <DropdownMenuTrigger
          data-slot="project-switcher"
          className="cn-button cn-button-variant-ghost flex h-7 max-w-56 shrink-0 items-center gap-1.5 px-2 text-xs font-medium"
        >
          <Folder className="text-muted-foreground size-3.5 shrink-0" />
          <span className="truncate">{currentName ?? t('project.titlebar.noProject')}</span>
          <ChevronDown className="text-muted-foreground size-3.5 shrink-0" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="min-w-72">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t('project.titlebar.current')}</DropdownMenuLabel>
            {currentPath ? (
              <DropdownMenuItem
                onClick={() => {
                  setOpen(false)
                }}
              >
                <FolderOpen className="size-4 shrink-0" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate">{currentName}</span>
                  <span className="text-muted-foreground truncate text-[11px]">{currentPath}</span>
                </div>
                <Check className="size-3.5 shrink-0" />
              </DropdownMenuItem>
            ) : (
              <div className="text-muted-foreground px-1.5 py-1 text-xs">
                {t('project.titlebar.unopened')}
              </div>
            )}
          </DropdownMenuGroup>

          <DropdownMenuSeparator />
          <DropdownMenuGroup>
            <DropdownMenuLabel>{t('project.titlebar.recent')}</DropdownMenuLabel>
            {loading ? (
              <div className="text-muted-foreground px-1.5 py-1 text-xs">
                {t('project.titlebar.loading')}
              </div>
            ) : recent.length === 0 ? (
              <div className="text-muted-foreground flex items-center gap-1.5 px-1.5 py-1 text-xs">
                <Clock className="size-3.5 shrink-0" />
                {t('project.titlebar.emptyRecent')}
              </div>
            ) : (
              recent.map((project) => (
                <DropdownMenuItem
                  key={project.path}
                  disabled={busy}
                  closeOnClick={false}
                  onClick={() => {
                    openProject(project.path)
                  }}
                >
                  <Folder className="size-4 shrink-0" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate">{project.name}</span>
                    <span className="text-muted-foreground truncate text-[11px]">
                      {project.path}
                    </span>
                  </div>
                </DropdownMenuItem>
              ))
            )}
            {error ? (
              <div role="alert" className="text-destructive px-1.5 py-1 text-xs">
                {error}
              </div>
            ) : null}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            onClick={() => {
              setOpen(false)
              void pickAndRunProject('open')
            }}
          >
            <FolderOpen className="size-4 shrink-0" />
            <span>{t('menu.project.open')}</span>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={() => {
              setOpen(false)
              void pickAndRunProject('create')
            }}
          >
            <FolderPlus className="size-4 shrink-0" />
            <span>{t('menu.project.create')}</span>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    )
  }
)
