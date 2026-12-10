// 生成物，不要手改；运行 `pnpm gen:client-roster` 重新生成。
// 数据来源：各包 package.json 的 nide.client（entry / windowTypes）。
import type { WindowView } from './roster.types.ts'
import ViewSettings from '@nide/settings/client'
import ViewWelcome from '@nide/welcome/client'
import ViewWindowError from '@nide/window-error/client'
import ViewWorkbench from '@nide/workbench/client'

export const BUILTIN_WINDOW_VIEWS: Readonly<Record<string, WindowView>> = {
  'window-settings': ViewSettings,
  'window-welcome': ViewWelcome,
  'window-error': ViewWindowError,
  'window-workbench': ViewWorkbench
}
