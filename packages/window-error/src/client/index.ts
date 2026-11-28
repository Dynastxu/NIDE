/**
 * 错误窗口的 client 半。
 *
 * 导出界面组件；等客户端树建好后，由窗口引导壳按 `--nide-window=window-error` 挂载。
 * 现在也可以被预览页（`pnpm dev:preview`）直接渲染。
 */
export { ErrorView, type ErrorViewProps } from './ErrorView.tsx'
