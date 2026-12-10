import { Card, CardContent, CardHeader, CardTitle } from '@nide/ui/components/ui/card'
import { Separator } from '@nide/ui/components/ui/separator'
import { defineTemplate } from '@nide/ui-contracts'
import { useT } from '@nide/i18n'

/** 设置页内容的属性。 */
export interface SettingsContentProps {
  /** 打开设置时带过来的项目路径；没有项目时为 `null` */
  projectPath: string | null
}

/**
 * 设置页内容（shadcn Card，ADR 0023）。
 *
 * 项目路径可能为空——从欢迎页打开设置时没有项目，这里要明确说"未指定"，
 * 而不是显示一个空行让人猜。文案走 `settings.*`。
 */
export const SettingsContent = defineTemplate<SettingsContentProps>(
  { name: 'SettingsContent' },
  (props) => {
    const t = useT()

    return (
      <div className="flex h-full flex-col gap-6 overflow-auto p-8">
        <h1 className="text-xl font-semibold">{t('settings.title')}</h1>

        <Card>
          <CardHeader>
            <CardTitle>{t('settings.project.title')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="pt-4">
            {props.projectPath ? (
              <code className="bg-muted block rounded-md px-3 py-2 font-mono text-xs break-all">
                {props.projectPath}
              </code>
            ) : (
              <p className="text-muted-foreground text-sm">{t('settings.project.empty')}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('settings.other.title')}</CardTitle>
          </CardHeader>
          <Separator />
          <CardContent className="pt-4">
            <p className="text-muted-foreground text-sm">{t('settings.other.empty')}</p>
          </CardContent>
        </Card>
      </div>
    )
  }
)
