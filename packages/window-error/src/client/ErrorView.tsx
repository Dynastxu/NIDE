import { Card, CardContent, CardHeader, CardTitle } from '@nide/ui/components/ui/card'
import { defineTemplate } from '@nide/ui-contracts'

/** 错误窗口的属性。 */
export interface ErrorViewProps {
  /** 缺失的窗口 id；启动失败时为 `null` */
  missing?: string | null
  /** 失败原因（配置读坏、窗口没注册……） */
  reason?: string | null
}

/**
 * 错误窗口的界面（shadcn Card，ADR 0023）。
 *
 * 只回答三个问题：**哪里出错了 / 我能做什么 / 怎么把问题报上去**。
 * 不加载编辑器、不读项目——它能出现，往往说明那些东西已经坏了。
 */
export const ErrorView = defineTemplate<ErrorViewProps>({ name: 'ErrorView' }, (props) => (
  <main className="flex h-full flex-col gap-4 overflow-auto p-8">
    <h1 className="text-destructive text-xl font-semibold">窗口打不开</h1>

    <Card>
      <CardHeader>
        <CardTitle>
          {props.missing ? (
            <>
              没有找到窗口{' '}
              <code className="bg-muted rounded px-1.5 py-0.5 text-sm">{props.missing}</code>
            </>
          ) : (
            '启动过程中出错了'
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {props.reason ? (
          <pre className="bg-muted text-muted-foreground max-h-60 overflow-auto rounded-md p-3 font-mono text-xs whitespace-pre-wrap">
            {props.reason}
          </pre>
        ) : null}
        <ul className="text-muted-foreground mt-4 list-disc space-y-1 pl-5 text-sm">
          <li>重试：关闭这个窗口，再打开一次。</li>
          <li>日志：日志目录里的 crash 文件有完整堆栈。</li>
          <li>修不好：把这段文字和日志一起发给开发者。</li>
        </ul>
      </CardContent>
    </Card>
  </main>
))
