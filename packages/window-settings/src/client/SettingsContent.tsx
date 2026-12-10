import { Card, CardContent, CardHeader, CardTitle } from '@nide/ui/components/ui/card'
import { Separator } from '@nide/ui/components/ui/separator'
import { defineTemplate } from '@nide/ui/templates'

/** 设置页内容的属性。 */
export interface SettingsContentProps {
  /** 打开设置时带过来的项目路径；没有项目时为 `null` */
  projectPath: string | null
}

/**
 * 设置页内容（shadcn Card，ADR 0023）。
 *
 * 项目路径可能为空——从欢迎页打开设置时没有项目，这里要明确说"未指定"，
 * 而不是显示一个空行让人猜。
 */
export const SettingsContent = defineTemplate<SettingsContentProps>(
  { name: 'SettingsContent' },
  (props) => (
    <div className="flex h-full flex-col gap-6 overflow-auto p-8">
      <h1 className="text-xl font-semibold">设置</h1>

      <Card>
        <CardHeader>
          <CardTitle>当前项目</CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="pt-4">
          {props.projectPath ? (
            <code className="bg-muted block rounded-md px-3 py-2 font-mono text-xs break-all">
              {props.projectPath}
            </code>
          ) : (
            <p className="text-muted-foreground text-sm">未指定项目（从欢迎页打开）。</p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>其它</CardTitle>
        </CardHeader>
        <Separator />
        <CardContent className="pt-4">
          <p className="text-muted-foreground text-sm">
            外观、编辑器、AI 供应商等设置还没做（M1）。
          </p>
        </CardContent>
      </Card>
    </div>
  )
)
