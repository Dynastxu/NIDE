/// <reference types="vite/client" />

/**
 * 渲染进程的类型声明。
 *
 * `vite/client` 提供了 `*.css` 等资源的模块声明，所以 `import './styles/app.css'`
 * 能通过类型检查；没有它，tsc 会报"找不到模块"。
 */
