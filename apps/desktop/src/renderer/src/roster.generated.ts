// 生成物，不要手改；运行 `pnpm gen:client-roster` 重新生成。
// 数据来源：各包 package.json 的 nide.client（entry / windowTypes）。
import type { WindowView } from './roster.types.ts'
import ViewWindowError from '@nide/window-error/client'
import ViewWindowSettings from '@nide/window-settings/client'
import ViewWindowWelcome from '@nide/window-welcome/client'

export const BUILTIN_WINDOW_VIEWS: Readonly<Record<string, WindowView>> = {
  'window-error': ViewWindowError,
  'window-settings': ViewWindowSettings,
  'window-welcome': ViewWindowWelcome
}
