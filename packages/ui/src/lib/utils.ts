import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

/**
 * 合并类名：`clsx` 处理条件，`tailwind-merge` 处理冲突（后者覆盖前者）。
 *
 * shadcn 生成的组件都 import 这个函数；路径与上游一致，`shadcn add` 落进来的代码
 * 不需要改写 import。
 *
 * @param inputs - 类名、条件对象、数组
 * @returns 合并后的类名字符串
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}
