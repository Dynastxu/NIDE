import type { ReactElement } from 'react'
import { bootInfo } from '@nide/sdk'
import { SettingsContent } from './SettingsContent.tsx'
import './settings.css'

/**
 * 设置窗口的界面。
 *
 * 项目路径来自启动信息（建窗时通过 `--nide-project=` 传进来），可能为空。
 */
export function SettingsView(): ReactElement {
  return <SettingsContent projectPath={bootInfo()?.projectPath ?? null} />
}
