/**
 * host ↔ 渲染进程的 RPC 帧。
 *
 * 渲染进程与 host 之间是一条 `MessagePort` 直连（主进程建 `MessageChannelMain`，
 * 两个 port 分别给两端）。帧形状放在这里，是因为两端都要用它解析；两个校验函数
 * 也放在这里，**只此一份**——两端各写一份判断，迟早一边放宽一边收紧。
 */

/** 主进程把 port 交给渲染进程时用的通道名（与 `core` 的其余通道一样，是纯字符串）。 */
export const HOST_PORT_CHANNEL = 'nide:host-port'

/** 一条 RPC 请求。 */
export interface RpcRequest {
  /** 请求 id，由发起方生成，回包带同一个 id */
  type: 'rpc'
  id: string
  /** 服务名，与 host 侧 `ctx.<name>` 对应 */
  namespace: string
  /** 方法名 */
  method: string
  /** 参数（不可信输入，handler 必须自己校验） */
  args: unknown[]
  /** 插件 UI 发起的调用会带上，宿主据此做权限判断；核心 UI 不带 */
  caller?: { pluginId: string }
}

/** 失败原因。`code` 是稳定的，界面按它分支；`message` 只用于显示。 */
export interface RpcError {
  code: string
  message: string
}

/** host 的回包。成功与失败是同一形状的两个分支。 */
export type RpcResponse =
  | { type: 'rpc-response'; id: string; ok: true; result: unknown }
  | { type: 'rpc-response'; id: string; ok: false; error: RpcError }

/**
 * 校验一条入站消息是不是 RPC 请求。
 *
 * @param value - 从 MessagePort / IPC 收到的任意数据（不可信）
 * @returns 合法时为 `true`；否则 `false`（不抛错，调用方直接丢弃即可）
 */
export function isRpcRequest(value: unknown): value is RpcRequest {
  if (typeof value !== 'object' || value === null) return false
  const frame = value as Partial<RpcRequest>
  return (
    frame.type === 'rpc' &&
    typeof frame.id === 'string' &&
    typeof frame.namespace === 'string' &&
    typeof frame.method === 'string' &&
    Array.isArray(frame.args)
  )
}

/**
 * 校验一条入站消息是不是 RPC 回应。
 *
 * 成功分支只要求 `ok: true`；失败分支额外要求 `error.code` 与 `error.message` 都是字符串——
 * 否则界面只能显示 `undefined`。
 *
 * @param value - 从 MessagePort 收到的任意数据（不可信）
 * @returns 合法时为 `true`；否则 `false`
 */
export function isRpcResponse(value: unknown): value is RpcResponse {
  if (typeof value !== 'object' || value === null) return false
  const frame = value as Partial<RpcResponse> & { error?: Partial<RpcError> }
  if (frame.type !== 'rpc-response' || typeof frame.id !== 'string') return false
  if (frame.ok === true) return true
  return (
    frame.ok === false &&
    typeof frame.error === 'object' &&
    frame.error !== null &&
    typeof frame.error.code === 'string' &&
    typeof frame.error.message === 'string'
  )
}

/** host 进程 → 父进程（主进程）的消息。 */
export type HostMessage =
  | { type: 'ready'; pid: number; profile: string; entries: readonly string[] }
  | { type: 'fatal'; message: string }

/**
 * 校验 host 发来的启动消息。
 *
 * @param value - 主进程从子进程收到的任意消息
 * @returns 是 `ready` 或 `fatal` 时为 `true`；否则 `false`
 */
export function isHostMessage(value: unknown): value is HostMessage {
  if (typeof value !== 'object' || value === null) return false
  const frame = value as { type?: unknown }
  return frame.type === 'ready' || frame.type === 'fatal'
}
