# packages/i18n-zh-cn

简体中文词条（**唯一真相源**）。新增文案先加这里，再给其它 locale 补。

## 结构

```ts
export const locale = 'zh-CN'
export const messages: Readonly<Record<string, string>> = {
  'welcome.projects.title': '项目',
  …
}
```

key 是扁平的 `<namespace>.<area>.<name>`；`{name}` 形式的占位符由 `t(key, vars)` 替换。

## 边界

纯数据包：没有逻辑、没有依赖。缺 key 时界面会显示 key 并 warn，不会白屏。
