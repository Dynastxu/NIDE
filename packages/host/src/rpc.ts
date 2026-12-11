import {
  isRpcRequest,
  type RpcError,
  type RpcRequest,
  type RpcResponse
} from '@nide/core/contracts/host-rpc.ts'

/**
 * RPC 注册表：宿主能力把自己的方法暴露给渲染进程。
 *
 * 只做三件事：登记命名空间、按帧分发、把结果写成回包。传输（MessagePort）由
 * bootstrap 通过 {@link HostPortLike} 递进来，所以这里可以用假端口单测。
 */

/** 一个 RPC 方法。参数是不可信输入，handler 必须自己校验。 */
export type RpcHandler = (...args: unknown[]) => unknown | Promise<unknown>

/** 一个命名空间的方法表。 */
export type RpcHandlers = Record<string, RpcHandler>

/** 能力包看到的 RPC 注册表形状。 */
export interface RpcFacade {
  /**
   * 注册一个命名空间。
   *
   * @param namespace - 服务名，与 `ctx.<name>` 对应
   * @param handlers - 方法表
   * @throws {Error} 同名命名空间已注册时
   */
  register(namespace: string, handlers: RpcHandlers): void

  /**
   * 注销一个命名空间。
   *
   * @param namespace - 服务名（不存在时静默忽略）
   */
  unregister(namespace: string): void
}

/**
 * host 侧的端口形状（Electron `MessagePort` 的子集）。
 *
 * 收消息的回调签名按 Electron 来（`event.data`）；适配别的端口由 bootstrap 负责。
 */
export interface HostPortLike {
  /**
   * 发一条消息给渲染进程。
   *
   * @param message - 结构化可克隆的数据
   */
  postMessage(message: unknown): void
  /**
   * 监听消息。
   *
   * @param event - 固定为 `message`
   * @param listener - 收到 `event.data` 时调用
   */
  on(event: 'message', listener: (event: { data: unknown }) => void): void
  /**
   * 开始接收消息。
   *
   * Electron 的 `MessagePortMain` 在调用它之前会把入站消息排队；假端口可以没有这个方法。
   */
  start?(): void
}

/** 注册表选项。 */
export interface RpcRegistryOptions {
  /** 写回包的地方（通常是 `port.postMessage`） */
  send: (response: RpcResponse) => void
  /** handler 抛错时的回调；默认不记录（由调用方接日志） */
  onError?: (error: unknown, request: RpcRequest) => void
  /** 收到合法请求时的回调（dev 排障用） */
  onRequest?: (request: RpcRequest) => void
}

/** 稳定的错误码：界面按它分支，不按 message。 */
const ERROR_CODES = {
  unknownNamespace: 'unknown_namespace',
  unknownMethod: 'unknown_method',
  handlerError: 'handler_error'
} as const

/**
 * RPC 注册表实现。
 */
export class RpcRegistry implements RpcFacade {
  readonly #namespaces = new Map<string, RpcHandlers>()
  readonly #options: RpcRegistryOptions

  /**
   * @param options - 回包出口与错误回调
   */
  constructor(options: RpcRegistryOptions) {
    this.#options = options
  }

  /**
   * 注册一个命名空间。
   *
   * @param namespace - 服务名
   * @param handlers - 方法表
   * @throws {Error} 同名命名空间已注册时（两个能力抢同一个名字是装配错误）
   */
  register(namespace: string, handlers: RpcHandlers): void {
    if (this.#namespaces.has(namespace)) {
      throw new Error(`RPC 命名空间 ${namespace} 已注册`)
    }
    this.#namespaces.set(namespace, handlers)
  }

  /**
   * 注销一个命名空间。
   *
   * @param namespace - 服务名
   */
  unregister(namespace: string): void {
    this.#namespaces.delete(namespace)
  }

  /**
   * 是否注册过某个命名空间（调试与测试用）。
   *
   * @param namespace - 服务名
   * @returns 已注册时为 `true`
   */
  has(namespace: string): boolean {
    return this.#namespaces.has(namespace)
  }

  /**
   * 处理一条入站消息。
   *
   * 不是 RPC 请求的帧直接丢弃（不抛错）——端口上还可能跑别的协议。
   *
   * @param frame - 从端口收到的任意数据
   */
  async handle(frame: unknown): Promise<void> {
    if (!isRpcRequest(frame)) return
    this.#options.onRequest?.(frame)

    const handlers = this.#namespaces.get(frame.namespace)
    if (!handlers) {
      this.#sendError(frame, ERROR_CODES.unknownNamespace, `未注册的服务：${frame.namespace}`)
      return
    }

    const handler = handlers[frame.method]
    if (!handler) {
      this.#sendError(
        frame,
        ERROR_CODES.unknownMethod,
        `服务 ${frame.namespace} 没有方法 ${frame.method}`
      )
      return
    }

    try {
      const result = await handler(...frame.args)
      this.#options.send({ type: 'rpc-response', id: frame.id, ok: true, result })
    } catch (error) {
      this.#options.onError?.(error, frame)
      this.#sendError(frame, ERROR_CODES.handlerError, messageOf(error))
    }
  }

  /**
   * 写一条失败回包。
   *
   * @param request - 原请求
   * @param code - 稳定错误码
   * @param message - 给人看的说明
   */
  #sendError(request: RpcRequest, code: string, message: string): void {
    const error: RpcError = { code, message }
    this.#options.send({ type: 'rpc-response', id: request.id, ok: false, error })
  }
}

/**
 * 把注册表接到端口上：入站帧交给 `handle`，回包走 `postMessage`。
 *
 * @param port - host 侧端口
 * @returns 已接好的注册表
 */
export function createRpcRegistry(port: HostPortLike): RpcRegistry {
  const registry = new RpcRegistry({
    send: (response) => port.postMessage(response)
  })
  port.on('message', (event) => {
    void registry.handle(event.data)
  })
  port.start?.()
  return registry
}

/**
 * 从抛出来的东西里取一句人话。
 *
 * @param error - 任意错误
 * @returns `Error` 取 message，其余 `String()`
 */
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
