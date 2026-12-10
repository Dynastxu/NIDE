# packages/i18n-en-us

English (US) messages. Missing keys fall back to `zh-CN`, then to the key itself.

## Shape

```ts
export const locale = 'en-US'
export const messages: Readonly<Record<string, string>> = {
  'welcome.projects.title': 'Projects',
  …
}
```

Pure data package: no logic, no dependencies.
