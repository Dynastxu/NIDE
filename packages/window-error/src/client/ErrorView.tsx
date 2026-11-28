import { defineTemplate } from '@nide/ui/templates'

/** 错误窗口的属性。 */
export interface ErrorViewProps {
  /** 缺失的窗口 id；启动失败时为 `null` */
  missing?: string | null
  /** 失败原因（配置读坏、窗口没注册……） */
  reason?: string | null
}

/**
 * 错误窗口的界面。
 *
 * 只回答三个问题：**哪里出错了 / 我能做什么 / 怎么把问题报上去**。
 * 不加载编辑器、不读项目——它能出现，往往说明那些东西已经坏了。
 */
export const ErrorView = defineTemplate<ErrorViewProps>({ name: 'ErrorView' }, (props) => (
  <main className="nide-error">
    <h1>窗口打不开</h1>
    {props.missing ? (
      <p className="nide-error__detail">
        没有找到窗口 <code>{props.missing}</code>。
      </p>
    ) : (
      <p className="nide-error__detail">启动过程中出错了。</p>
    )}
    {props.reason ? <pre className="nide-error__reason">{props.reason}</pre> : null}
    <ul className="nide-error__hints">
      <li>重试：关闭这个窗口，再打开一次。</li>
      <li>日志：日志目录里的 crash 文件有完整堆栈。</li>
      <li>修不好：把这段文字和日志一起发给开发者。</li>
    </ul>
  </main>
))
