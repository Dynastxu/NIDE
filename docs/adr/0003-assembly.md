# ADR 0003 — 装配是数据：三层 patch + 静态窗口选择

- 状态：**客户端部分已被 [0010](0010-client-roster.md) 取代；host 的三层 patch 已被 [0014](0014-two-layer-assembly.md) 取代**（保留原文，作为当时的判断记录）
- 日期：2026-11-27

## 背景

旧实现有两套装配：

- host 侧：三层 patch（bundle → `cordis.yml` → `cordis.patch.yml`）合成行表，由 loader 逐行 import。
  这套很好用，保留。
- 渲染进程：每个界面包在 `package.json` 里声明 `nide.client.windowTypes`，由
  `gen-client-roster` 生成一张静态 import 表。

第二套的问题是：窗口本身也是包，生成器要按目录名前缀（`client-ui-*`）过滤，于是
**名字成了装配逻辑的一部分**；改目录名要重跑生成器，忘了就白屏。

## 选项

1. **保留生成器**：加窗口 = 加包 + 跑脚本。收益：运行时不认识具体窗口；代价：多一个
   生成物、多一处"名字即配置"的隐式约定。
2. **静态选择**：窗口是 `apps/desktop/src/renderer/src/views/` 下的目录，引导壳用一行
   `switch` 选，每个视图用 `React.lazy` 单独成 chunk。
3. **运行时注册表**：启动后动态发现并挂载窗口。收益：无静态清单；代价：分包失效
   （所有窗口进一个 bundle），启动变慢。

## 结论

- host 侧继续用 **三层 patch**（选项 1 的机制，但保留）。
- 渲染进程改成 **选项 2**。理由：窗口只有三扇，且都跟着这个应用发布；为"可发现"付出
  一个生成物和一条名字约定，不划算。`switch` 是显式的，编译器能检查，缺一个窗口会直接
  报类型错。

## 后果

- 删掉 `gen-client-roster` 与 `roster.generated.ts`，`pnpm dev` 不再需要预生成步骤。
- 加一扇窗 = 加一个 `views/<name>/` 目录 + `WindowType` 联合类型加一个成员 + `switch` 加一行。
- 窗口的代码分割靠 `React.lazy`：欢迎窗口不会把 Monaco 拉进来。
- 功能视图仍然通过 slot 注册到窗口上，窗口不 import 功能。

## 何时重看

- 窗口数量超过 5 个，或者需要"用户自己安装窗口"时 → 回到选项 1/3。
