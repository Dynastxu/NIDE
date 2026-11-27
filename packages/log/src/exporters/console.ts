import type { LogLevel } from '@nide/core/log/format.ts'
import { renderLine, shouldEmit, type LogExporter, type LogMessageLike } from '../message.ts'

/** 控制台 exporter 的选项。 */
export interface ConsoleExporterOptions {
  /** 输出阈值，默认 `info` */
  level?: LogLevel
  /**
   * 真正写出去的地方。
   *
   * 默认是 `console.log`；测试与渲染进程（要转发给主进程）可以换掉它。
   */
  sink?: (line: string) => void
}

/**
 * 创建控制台 exporter。
 *
 * 只做"过滤 + 渲染 + 写一行"，不读环境变量、不碰文件 —— 那些属于插件壳。
 *
 * @param options - 阈值与输出目标
 * @returns exporter；未达阈值的消息会被丢弃
 */
export function createConsoleExporter(options: ConsoleExporterOptions = {}): LogExporter {
  const level = options.level ?? 'info'
  const sink = options.sink ?? ((line: string) => console.log(line))

  return {
    export(message: LogMessageLike): void {
      if (!shouldEmit(message, level)) return
      sink(renderLine(message))
    }
  }
}
