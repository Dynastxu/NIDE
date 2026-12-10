# packages/ui

**渲染进程的公共层：模板、插槽契约、stores、渲染器、组件与布局。**

## 组件来源（ADR 0023）

- 控件外观来自 **shadcn/ui 的源码**（`src/components/ui/`）：白盒，代码属于仓库；
- 图标统一用 **Lucide**（`lucide-react`）；
- 样式用 **Tailwind v4**，颜色走 CSS 变量（`--background` 等；`--nide-*` 映射到它们）。

shadcn 组件**不是模板**：要进插槽的控件由 `src/kit/` 包一层 `defineTemplate`（如 `kit/Button`）。
`components/ui/*` 与 `lib/utils.ts` 的目录与上游一致，`shadcn add` 生成的代码可以直接落进来。

## 三种类型（ADR 0006）

| 类型 | 是什么 | 在哪 | 有状态吗 |
| --- | --- | --- | --- |
| **窗口** | 页面级单元，声明自己的插槽 | `packages/window-<名>/`（不在本包） | 有 |
| **模板·终态** | 只吃 props，不声明插槽 | `src/kit/` | 无 |
| **模板·组合** | 声明插槽，内容只能来自插槽 | `src/kit/` | 无 |
| **插槽** | 具名插入点 + 约束，不是组件 | 由窗口或组合模板声明 | — |

```tsx
// 插槽 = 接口（ADR 0024，Java 式）：接口是插槽签名表，模板 implements 后插槽由接口推导
const WorkbenchInterface = defineInterface('layout.workbench', {
  nav: CONTENT,
  main: CONTENT,
  status: CONTENT
})

const Button = defineTemplate({ name: 'Button' }, (props: ButtonProps) => …)
const Workbench = defineTemplate({ name: 'Workbench', implements: [WorkbenchInterface] },
  (props) => …)
```

**插槽里只能是模板元素，且必须实现该插槽要求的接口。** 原生 DOM、纯文本、第三方组件
一律不允许；空位用 `null` / `false`；多个用数组（keyed / list）。接口校验在运行期做
（dev 抛错、生产 warn），因为插件 bundle 是运行时才出现的。

## 目录

| 目录 | 放什么 |
| --- | --- |
| `src/kit/` | 模板：终态（Button / Input / Dialog）与组合（Workbench / SplitPane） |
| `src/slots/` | `defineTemplate` / `defineWindow` 的元数据与运行期校验；动态注册表 |
| `src/renderer/` | `<Slot>` / `<SlotProvider>`，把注册表接到 React 上 |
| `src/stores/` | 跨窗口共用的客户端状态（打开的文件、布局、插件表） |

## 边界

- 允许依赖：`core`。**不许** import `host`、`apps`、`sdk`（sdk 依赖它，反向会成环）。
- **不许**出现 `node:`、`electron`、`fs`、`path`。这是浏览器代码。
- 不放业务：不读项目文件、不解析章节。数据从 `window.hostAPI` 来。
- 不放"某扇窗专属"的状态。窗口专属状态在 `window-*` 包里，功能状态在对应能力包里。

## 什么时候该放这里

问两句：**第二个窗口会用到它吗？** 会 → 放这里。**它是可复用的展示单元吗？** 是 → 做成模板；
只在一个能力里用 → 放那个能力包的 `src/kit/`。

插槽基础设施是例外：它必须在这里，因为插件也要用。
