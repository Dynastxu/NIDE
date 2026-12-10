# ADR 0023 — UI 组件来源：shadcn/ui 源码 + Lucide 图标

- 状态：已采纳
- 日期：2026-12-01

## 背景

`ui` 包现在只有自己写的 `Button` / `Input` / 布局模板，`TitleBar` 的图标是手写的 SVG +
CSS mask。继续自己造控件会越来越慢，而且可访问性、焦点管理、暗色主题这些细节都要重复做。

候选：

1. **组件库依赖**（antd / MUI / Radix 直接当依赖用）：省事，但它们的样式体系与我们的
   token / Tailwind 打架，包体也大。
2. **shadcn/ui**：本质是"把组件源码复制进仓库"，依赖只有 Radix 原语 + cva + clsx +
   tailwind-merge。代码进仓库就是我们的代码，可以按需改，没有版本锁死。
3. 继续手写：完全可控，但每个控件都要重复解决同样的问题。

## 结论

- **组件：shadcn/ui 的源码**，放在 `packages/ui/src/components/ui/`。它是白盒：代码属于仓库，
  不存在"依赖了一个会变脸的库"的问题。
- **图标：Lucide**（`lucide-react`），作为 `ui` 的依赖。图标是纯 React 组件，按需 tree-shake。

  例外：**窗口控制按钮**（最小化 / 最大化 / 关闭）保留手写 SVG（`kit/icons/*.svg` + CSS mask）。
  它们只有 10×10，Lucide 的默认尺寸（14/16）在 34×26 的按钮里会显得撑满；手写文件的坐标
  就是像素，对齐更稳。
- **样式：Tailwind v4**，只作用于 `ui` 的组件与窗口布局；颜色仍然走 CSS 变量
  （shadcn 的 `--background` 等先映射到 `--nide-*`，等 `tokens` 能力（ADR 0012）落地后由主题注入）。

### 三条约束

1. **shadcn 组件不是模板**。它们是普通 React 组件（`forwardRef`、`cva` 变体），不进插槽；
   要进插槽的控件由 `ui/kit` 包一层 `defineTemplate`（比如 `kit/Button`）。这样
   "插槽只收模板"（ADR 0006）与"组件白盒"两边都不破。
2. **shadcn 组件的目录与上游一致**（`components/ui/*`、`lib/utils.ts`），这样以后
   `shadcn add` 生成的代码能直接落进来，不需要改写 import。
3. **不引入主题包**（不要 `shadcn/themes` 之类的运行时）：主题由 `tokens` 能力提供 CSS 变量，
   shadcn 只消费变量。

## 后果

- 新增依赖：`lucide-react`、`class-variance-authority`、`clsx`、`tailwind-merge`、
  `@radix-ui/react-slot`（Button 用）。
- 新增 `components.json`（shadcn CLI 的配置）与 `apps/desktop/src/renderer` 的 Tailwind 接线。
- `ui/kit` 的控件改成"模板壳 + shadcn 实现"：对外仍然是 `defineTemplate`，内部用 shadcn。
- `TitleBar` 的四个图标与"设置"图标改用 Lucide，删掉手写 SVG + mask。
- Tailwind 的类名进入 `ui` 包：`ui` 的 README/AGENTS 要写清"样式只作用于自己的组件"。

## 何时重看

- 需要复杂数据控件（表格、树、虚拟列表）→ 优先找 shadcn 的对应组件复制进来，仍不引组件库。
- 主题 token 落地后，shadcn 变量应改成引用 `--nide-*`，不要再维护两套色板。
- Tailwind 的构建耗时成为瓶颈 → 评估只给 `ui` 编译、窗口包用已编译的 CSS。

## 修订（2026-12-10）：切到 base 风格

官网文档（`docs/components/base/*`）用的是 shadcn v4 的 **base 风格**：组件基于
`@base-ui/react`，外观写在 `cn-*` 类里（`registry/styles/style-*.css` 用 `@apply` 到
`--primary` / `--background` 等变量上）。这与之前的 new-york 风格（Tailwind 类直接写在组件里）
是两套实现，摆在一起会"像两家"。

决定：

1. **实现文件换成 base 版**：`components/ui/{button,card,separator,scroll-area}.tsx`
   用 `@base-ui/react` + `cn-*` 类；`variant` / `size` 的用法不变。
2. **`cn-*` 类只摘用到的部分**，放在 `packages/ui/src/styles/cn.css`（完整 style 文件 81 KB，
   我们只用到 button / card / scroll-area；需要更多组件时从同一份文件补）。
3. **不引入第二套色板**：`cn-*` 只 `@apply` 到标准变量；链路是
   `--nide-color-*`（语义 token）→ `--primary` / `--background` … → `cn-*`。
   审计过 `style-vega.css`：没有自己的 `:root` 色板，字面色只有 4 处 `oklch(from var(--primary) …)`。
4. **`<html class="dark">`**：base 的 `cn-*` 大量使用 `dark:` 变体，需要 `.dark` 在祖先上。
5. 删掉 Radix 依赖（`@radix-ui/react-slot|separator|scroll-area`），换 `@base-ui/react`。

代价：`cn.css` 是我们自己维护的一份摘要，升级 shadcn 风格时要手动对齐；换风格 = 换那份摘要。
