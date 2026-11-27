# ADR 0019 — 插件元数据只有一份：`package.json` 的 `nide` 字段

- 状态：已采纳（细化 [0009](0009-everything-is-a-plugin.md)）
- 日期：2026-11-28

## 背景

Cordis 对插件没有任何元数据文件要求：一个模块导出 `{ name, inject, apply }` 就够了，
配置 schema 由插件自己的 `Config` 声明。`package.json` 也是 Node/pnpm 的解析需要，
不是 Cordis 的。

但插件还有产品级元数据：**id、权限点、贡献点（视图 / 设置页 / 语言包）、后端入口**。
这些不是 Cordis 的概念，是 `plugins` 能力（插件管理、权限拦截、插件市场）要用的数据。

早期文档里出现过独立的 `manifest.json`，后来又写了 `package.json` 的 `nide.plugin` ——
两处说法并存，等于两份真相。旧仓库的教训正是如此：`manifest.json` 和 `package.json`
各存一半信息，改一个忘一个。

## 选项

1. **独立 `manifest.json`**：插件目录自带一份声明；代价是同一个包有两个清单文件，
   安装校验要读两处，且两者迟早对不上。
2. **只用 `package.json` 的 `nide` 字段**：包的身份、入口、权限、贡献点都在一起；
   代价是 `package.json` 会因为产品字段变大。
3. **两者并存**：`manifest.json` 放产品字段、`package.json` 放 Node 字段；这就是旧仓库
   的做法，直接排除。

## 结论

选 **2**。**没有 `manifest.json`。** 一个插件的全部元数据都在它的 `package.json` 里：

```json
"nide": {
  "host": "./src/host/index.ts",
  "client": { "entry": "./src/client/index.ts", "windowTypes": ["main"] },
  "plugin": {
    "id": "demo",
    "permissions": ["fs:project", "network"],
    "contributes": { "views": [], "settings": [], "locales": [] },
    "backend": "./src/backend/index.ts"
  }
}
```

| 字段 | 谁读 | 作用 |
| --- | --- | --- |
| `nide.host` | `gen:host-rows` | 宿主半入口（能力包必填，库不填） |
| `nide.client.entry` / `.windowTypes` | `gen:client-roster` | 客户端半入口与挂到哪些窗口 |
| `nide.plugin.id` / `.permissions` / `.contributes` / `.backend` | `plugins` 能力 | 插件管理、权限拦截、贡献点、后端子进程 |

- **内置插件与第三方插件同形状**：都是"带 `package.json` 的目录"。差别只有装在哪
  （`packages/*` vs `userData/plugins`）与安装时的信任确认。
- 安装 = 复制目录 + 校验 `package.json` 的 `nide.plugin` + 重扫；只校验一处。
- 文档里不再使用 "manifest" 这个词指代插件元数据；说"元数据"或 `nide.plugin`。

## 后果

- 少一个文件、少一套校验；插件的身份与入口天然在一起（都指向同一个包）。
- `package.json` 会带产品字段：这是有意的，它本来就是"这个包是什么"的唯一说明。
- 第三方插件如果要被安装，就必须是一个带 `package.json` 的包（不能是裸 JS 文件）。

## 何时重看

- 第三方插件需要以**单文件 / 单个 bundle** 分发（没有 `package.json`）→ 那时才需要一份
  外部元数据文件，新写 ADR，并明确它只承载"不能放进 package.json 的部分"。
- `nide` 字段膨胀到影响可读性 → 拆成 `nide.plugin.json` 之类，同样要先写 ADR。
