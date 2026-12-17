/** 扫描结果里的图鉴字段（客户端渲染表单用）。 */
export interface ScanCompendiumField {
  /** 字段名；`id` 是必填保留字段 */
  name: string
  /** 预设类型（或旧格式的联合类型表达式） */
  type: string
  /** 范围下限（数值 / 长度 / 日期） */
  min?: number | string
  /** 范围上限（数值 / 长度 / 日期） */
  max?: number | string
}

/** 扫描结果里的一个图鉴条目。 */
export interface ScanCompendiumEntry {
  /** 条目 YAML 文件绝对路径 */
  file: string
  /** 用户填写的全局唯一 id */
  id: string
  /** 树里显示的标签（第一个非 id 的非空字段值，否则 id） */
  label: string
  /** 字段名 → 标量值 */
  values: Record<string, string | number | boolean>
}

/** 扫描结果里的一个图鉴本节点。 */
export interface ScanCompendium {
  kind: 'compendium'
  /** 图鉴本目录绝对路径 */
  dir: string
  /** 图鉴本名字 */
  name: string
  /** 字段定义 */
  fields: ScanCompendiumField[]
  /** 条目 */
  entries: ScanCompendiumEntry[]
  /** 嵌套的子图鉴本 */
  children: ScanCompendium[]
}
