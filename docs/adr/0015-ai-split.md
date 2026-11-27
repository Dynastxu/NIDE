# ADR 0015 — AI 拆成 ai-provider 与 agent；调用走服务，事件只做拦截

- 状态：已采纳
- 日期：2026-11-27

## 背景

原来 `ai` 一个包同时装「供应商配置 + 密钥 + 对话循环 + 界面」。问题是：对话循环（agent）
和密钥持有者（provider）在同一个包里，很容易在实现时把 `apiKey` 顺手传进 agent 的上下文。

目标：**agent 永远拿不到 key**，并且 provider 可被替换、agent 不必知道具体供应商。

## 选项

1. **保持一个包，靠纪律**：最少改动；但"不要传 key"只是一句注释，迟早被绕过。
2. **拆两个包，agent 通过服务调 provider**：`inject: ['aiProvider']`；
   provider 是唯一持有 key 的地方，公开类型里没有 key 字段。
3. **拆两个包，agent 通过事件调 provider**：看起来更解耦；但流式响应要靠
   "请求事件 + chunk 事件 + requestId 关联"自己拼一套协议，取消与背压都难做；
   Cordis 的 `bail` 只能一次性返回值，不适合流。

## 结论

选 **2**，并把事件用在它擅长的地方 —— **拦截与观察**，不用于调用。

### 分工

| 包 | 提供 | 持有 | 不碰 |
| --- | --- | --- | --- |
| `ai-provider`（host + client） | `ctx.aiProvider`：供应商注册表、`stream(request)`、`abort(id)`；client 半是供应商设置页 | **密钥**（经 `ctx.secrets` 解引用） | 对话历史、工具、UI 对话面板 |
| `agent`（host + client） | `ctx.agent`：回合、流式消费、工具调用；client 半是对话面板 | 会话状态 | 密钥、供应商 HTTP 细节 |

依赖方向单向：`agent` → `aiProvider`（`inject: ['aiProvider']`），provider 不认识 agent。

### 调用形状

```ts
// ai-provider 提供；返回异步流 + 取消句柄
interface AiProviderService {
  list(): ProviderSummary[]                       // 无 key，只有 configured: boolean
  stream(request: ChatRequest): AiStream           // AsyncIterable<Chunk> + abort()
}

// agent 消费
for await (const chunk of ctx.aiProvider.stream(request)) emit('agent/delta', chunk)
```

### 事件（拦截，不传流）

| 事件 | 模式 | 用途 |
| --- | --- | --- |
| `ai/before-request` | waterfall | 改模型/参数；拒绝（限额、脱敏、审计）；**payload 里没有 key** |
| `ai/request-settled` | emit | 遥测、计费、日志 |

### 密钥怎么保证不泄漏

1. **类型上不存在**：`ProviderSummary` / `ChatRequest` 里没有任何 key 字段；RPC 返回值同样是
   redacted 形状。想传也没有地方放。
2. **单一持有者**：只有 `ai-provider` 在 `stream()` 内部向 `ctx.secrets` 取值，取完即用，
   不进任何返回对象。
3. **测试断言**：`ai-provider` 的测试里有一条"任何公开返回值与事件载荷都不含密钥字符串"。

## 后果

- 包数 +1（`ai` → `ai-provider` + `agent`）。
- 供应商设置页归 `ai-provider`，对话面板归 `agent` —— 边界与职责一致。
- 换供应商/加路由策略只改 `ai-provider`；agent 不用动。
- 工具调用暂时留在 `agent` 里；如果它长成独立能力（工具注册表、权限、审计），再按
  ADR 0009 拆包。

## 何时重看

- 需要"多个 provider 之间自动路由/降级" → 在 `ai-provider` 内部加策略，不要拆包。
- 需要"agent 跑在独立进程"（真正的隔离，而不只是类型隔离）→ 那是 ADR 0008 的沙箱议题。
