# ADR 0006 — UI 只有三种东西：窗口、模板、插槽

- 状态：已采纳
- 日期：2026-11-27

## 背景

旧实现的组件是"随手写的 React 组件"：任何组件都能出现在任何地方，插槽里能塞原生 DOM、
能塞第三方组件、能塞一段文本。结果是布局改不动 —— 想换一个区域的外观，得先找到那块
JSX 是谁写的；插槽名与内容之间没有任何契约。

## 选项

1. **不加约束**：写起来最自由；代价是布局与内容永远混在一起，"换皮肤"等于重写页面。
2. **只做 TS 类型约定**：用 `interface Props { children?: ReactNode }` 约束；代价是
   `ReactNode` 包含一切，等于没约束。
3. **三种类型 + 元数据 + 校验**：
   - **窗口**：页面级单元，有状态，声明自己的插槽，由应用装配；
   - **模板**：可复用 UI 单元，分终态（无插槽，只吃 props）与组合（有插槽）；
   - **插槽**：具名插入点 + 约束，**只接受模板**。
   编译期用类型卡住，运行期用元数据兜底（插件 bundle 绕过类型的情况）。

## 结论

选 **3**。

```ts
// 终态模板：没有插槽，内容只能通过 props 传
const Button = defineTemplate({ name: 'Button', slots: [] }, (props: ButtonProps) => …)

// 组合模板：必须声明插槽，内容只能来自插槽
const Workbench = defineTemplate({ name: 'Workbench', slots: ['nav', 'main', 'status'] },
  (props: { slots: Slots<'nav' | 'main' | 'status'> }) => …)

// 窗口：声明自己的插槽，由引导壳按 windowType 选中
const MainWindow = defineWindow({ name: 'main', slots: ['main.root', 'main.leftTop'] }, …)
```

四条规则：

1. 插槽里只能是**模板元素**（`null` / `false` 表示空位）。
2. 终态模板**不得**声明插槽，也不接收 `children`。
3. 组合模板**必须**声明插槽；插槽名是它的公开契约，改名即破坏性变更。
4. 状态在窗口或功能 store 里；模板只收发 props 与回调。

两种装配方式，各有各的场合：

- **静态装配**（窗口内、模板之间）：`<Workbench slots={{ nav: <Explorer />, … }} />`，
  TS 在编译期检查键与元素类型。
- **动态装配**（插件把视图插进宿主）：注册表 `slots.register(name, Template)`，
  运行期用组件上的元数据（全局固定键 `__nideTemplate`）校验 —— 插件 bundle 是另一个
  模块实例，只有跨实例也认得的键才有效。

## 代价与已知问题

- **每个控件都要 `defineTemplate` 包一层**。这是纪律成本，也是约束生效的唯一方式。
- `React.memo` / `forwardRef` / `lazy` 会丢元数据 → 规定所有包装在 `defineTemplate`
  内部完成，元数据复制到外层组件。
- `cond && <Template/>` 会产生 `false` → `SlotContent` 联合类型必须包含 `null | false`。
- 一个插槽塞多个模板用 **数组**（keyed / list 模式），不靠 Fragment —— Fragment 里的
  元素无法逐个校验。
- 校验只在 dev 全量执行；生产降级为一次性 warn，不打断页面（渲染失败比一个警告糟得多）。

## 何时重看

- 校验的成本（每次渲染一层检查）变得可测地慢 → 改成构建期插件做静态检查。
- 需要"同一处同时挂多个不同种类的模板"时 → 扩展插槽模式，而不是放松"只能放模板"。
