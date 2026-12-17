/**
 * 图鉴的领域规则（纯逻辑，不碰盘）：字段预设、范围限制、条目校验与显示名。
 *
 * 磁盘格式见 ADR 0022 / ADR 0033：每个图鉴本一个目录，`compendium.yaml` 声明
 * `name` 与 `field[]`；条目是目录里另一些 `.yaml`（平铺的 `id` + 各字段）。
 */

/** 图鉴字段可选的预设标量类型。 */
export type CompendiumFieldType = 'str' | 'int' | 'float' | 'bool' | 'date'

/** 字段预设的展示顺序（也是新项目 / 新图鉴本可选的类型）。 */
export const COMPENDIUM_FIELD_TYPES: readonly CompendiumFieldType[] = [
  'str',
  'int',
  'float',
  'bool',
  'date'
]

/** 图鉴字段校验通过后可存放在 YAML 里的标量值。 */
export type CompendiumValue = string | number | boolean

/** 图鉴字段定义（`compendium.yaml` 的 `field[]` 项）。 */
export interface CompendiumField {
  /** 字段名（在同一个图鉴本内唯一；`id` 是保留的必填字段名） */
  name: string
  /** 原始类型表达式：新字段是预设类型之一；扫描兼容旧写法 `int | '未知'` */
  type: string
  /**
   * 范围下限（可选，含端点）。语义由类型决定：
   * - `int` / `float`：数值下限
   * - `str`：字符串长度下限
   * - `date`：最早日期（`YYYY-MM-DD`）
   */
  min?: number | string
  /** 范围上限（可选，含端点），语义同 `min`。 */
  max?: number | string
}

/** 一条图鉴条目（扫描结果）。 */
export interface CompendiumEntry {
  /** 条目 YAML 文件的绝对路径 */
  file: string
  /** 用户填写的 id（在全部图鉴条目里唯一） */
  id: string
  /** 已填写的字段：字段名 → 标量值（含 `id`） */
  values: Record<string, CompendiumValue>
  /** 树 / 列表的显示名：第一个非 `id` 的非空字段值，否则用 `id` */
  label: string
}

/** 字段名最大长度。 */
const FIELD_NAME_MAX = 64

/** 必填的 id 字段名。 */
export const COMPENDIUM_ID_FIELD = 'id'

/**
 * 取类型表达式里的纯预设类型名。
 *
 * 旧格式里的联合类型（如 `int | '未知'`）返回 `null`；新创建 / 更新的字段只接受预设类型。
 *
 * @param type - 类型表达式
 * @returns 预设类型；不是纯预设时返回 `null`
 */
export function scalarTypeOf(type: string): CompendiumFieldType | null {
  const normalized = type.trim()
  return (COMPENDIUM_FIELD_TYPES as readonly string[]).includes(normalized)
    ? (normalized as CompendiumFieldType)
    : null
}

/**
 * 判断一个值是不是合法的 `YYYY-MM-DD` 日期（真实存在的日历日）。
 *
 * @param value - 待检查的值
 * @returns 是合法日期字符串时为 `true`
 */
export function isIsoDate(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const date = new Date(0)
  date.setUTCFullYear(year, month - 1, day)
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  )
}

/**
 * 校验字段名本身（不检查类型）。
 *
 * @param name - 字段名（调用方已去除首尾空白）
 * @param existing - 同一图鉴本里已经存在的字段名
 * @returns 有问题时返回原因；没问题返回 `null`
 */
export function compendiumFieldNameProblem(
  name: string,
  existing: readonly string[] = []
): string | null {
  if (name.trim() === '') return '字段名不能为空'
  if (name.length > FIELD_NAME_MAX) return `字段名不能超过 ${FIELD_NAME_MAX} 个字符`
  if (/[\u0000-\u001f\u007f]/u.test(name)) return `字段名 ${name} 不能包含控制字符`
  if (existing.includes(name)) return `字段名 ${name} 重复`
  return null
}

/**
 * 校验一个字段的 `min` / `max` 是否与类型匹配、区间是否合法。
 *
 * - `str`：非负整数长度；
 * - `int`：整数；
 * - `float`：有限数字；
 * - `date`：`YYYY-MM-DD` 字符串；
 * - `bool` 与旧联合类型不支持范围限制。
 *
 * @param field - 字段定义
 * @returns 有问题时返回原因；没问题返回 `null`
 */
export function fieldRangeProblem(
  field: Pick<CompendiumField, 'name' | 'type' | 'min' | 'max'>
): string | null {
  const type = scalarTypeOf(field.type)
  const hasMin = field.min !== undefined
  const hasMax = field.max !== undefined
  if (type === null) {
    return hasMin || hasMax ? `字段 ${field.name} 的类型 ${field.type} 不支持范围限制` : null
  }
  if (type === 'bool') {
    return hasMin || hasMax ? `字段 ${field.name} 是布尔类型，不支持范围限制` : null
  }
  if (type === 'date') {
    if (hasMin && !isIsoDate(field.min)) {
      return `字段 ${field.name} 的 min 必须是 YYYY-MM-DD 日期`
    }
    if (hasMax && !isIsoDate(field.max)) {
      return `字段 ${field.name} 的 max 必须是 YYYY-MM-DD 日期`
    }
    if (typeof field.min === 'string' && typeof field.max === 'string' && field.min > field.max) {
      return `字段 ${field.name} 的 min 不能大于 max`
    }
    return null
  }

  const checkNumber = (value: unknown, which: 'min' | 'max'): string | null => {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return `字段 ${field.name} 的 ${which} 必须是数字`
    }
    if (type !== 'float' && !Number.isInteger(value)) {
      return `字段 ${field.name} 的 ${which} 必须是整数`
    }
    if (type === 'str' && value < 0) {
      return `字段 ${field.name} 的 ${which} 不能是负数（字符串长度）`
    }
    return null
  }
  if (hasMin) {
    const problem = checkNumber(field.min, 'min')
    if (problem) return problem
  }
  if (hasMax) {
    const problem = checkNumber(field.max, 'max')
    if (problem) return problem
  }
  if (typeof field.min === 'number' && typeof field.max === 'number' && field.min > field.max) {
    return `字段 ${field.name} 的 min 不能大于 max`
  }
  return null
}

/**
 * 校验图鉴本的全部字段定义（用于新建 / 编辑字段表）。
 *
 * 规则：字段名去空白后非空、不重复、不超过 64 字符；类型必须是预设之一；
 * 范围符合类型；**必须有名为 `id` 的字段，且类型是 `str`**。
 *
 * @param fields - 字段定义列表（调用方通常已 trim 字段名）
 * @returns 有问题时返回第一条原因；没问题返回 `null`
 */
export function validateCompendiumFields(fields: readonly CompendiumField[]): string | null {
  const names: string[] = []
  for (const field of fields) {
    const nameProblem = compendiumFieldNameProblem(field.name, names)
    if (nameProblem) return nameProblem
    if (!(COMPENDIUM_FIELD_TYPES as readonly string[]).includes(field.type)) {
      return `字段 ${field.name} 的类型 ${field.type} 不是预设类型（${COMPENDIUM_FIELD_TYPES.join(' / ')}）`
    }
    const rangeProblem = fieldRangeProblem(field)
    if (rangeProblem) return rangeProblem
    names.push(field.name)
  }
  const idField = fields.find((field) => field.name === COMPENDIUM_ID_FIELD)
  if (!idField) return '图鉴必须包含 id 字段'
  if (idField.type !== 'str') return 'id 字段的类型必须是字符串（str）'
  return null
}

/**
 * 校验单个字段值是否满足类型与范围限制（不含 id 必填检查）。
 *
 * 旧联合类型表达式（`scalarTypeOf` 为 `null`）不做类型限制，避免旧图鉴文件读不出来。
 *
 * @param field - 字段定义
 * @param value - 待检查的值
 * @returns 有问题时返回原因；没问题返回 `null`
 */
export function fieldValueProblem(field: CompendiumField, value: unknown): string | null {
  const type = scalarTypeOf(field.type)
  if (type === null) return null

  if (type === 'str') {
    if (typeof value !== 'string') return '必须是字符串'
    if (typeof field.min === 'number' && value.length < field.min) {
      return `长度不能小于 ${field.min}`
    }
    if (typeof field.max === 'number' && value.length > field.max) {
      return `长度不能大于 ${field.max}`
    }
    return null
  }
  if (type === 'int') {
    if (typeof value !== 'number' || !Number.isInteger(value)) return '必须是整数'
    if (typeof field.min === 'number' && value < field.min) return `不能小于 ${field.min}`
    if (typeof field.max === 'number' && value > field.max) return `不能大于 ${field.max}`
    return null
  }
  if (type === 'float') {
    if (typeof value !== 'number' || !Number.isFinite(value)) return '必须是有限数字'
    if (typeof field.min === 'number' && value < field.min) return `不能小于 ${field.min}`
    if (typeof field.max === 'number' && value > field.max) return `不能大于 ${field.max}`
    return null
  }
  if (type === 'bool') {
    return typeof value === 'boolean' ? null : '必须是布尔值（true / false）'
  }
  if (!isIsoDate(value)) return '必须是 YYYY-MM-DD 日期'
  if (typeof field.min === 'string' && value < field.min) return `不能早于 ${field.min}`
  if (typeof field.max === 'string' && value > field.max) return `不能晚于 ${field.max}`
  return null
}

/**
 * 校验一份图鉴条目的输入并整理成要写盘的标量值。
 *
 * 规则：只能出现已定义字段；`id` 必填、必须是非空字符串（会 trim）；其它字段没填可以省略；
 * 填了的值必须满足字段类型与范围。
 *
 * @param fields - 所属图鉴本的字段定义
 * @param input - 字段名 → 输入值（来自表单或扫描的 YAML 映射）
 * @returns 合法时带整理后的值；失败时带第一条原因
 */
export function validateCompendiumEntry(
  fields: readonly CompendiumField[],
  input: Record<string, unknown>
): { ok: true; values: Record<string, CompendiumValue> } | { ok: false; detail: string } {
  const names = new Set(fields.map((field) => field.name))
  for (const key of Object.keys(input)) {
    if (!names.has(key)) return { ok: false, detail: `未知字段 ${key}` }
  }

  const values: Record<string, CompendiumValue> = {}
  for (const field of fields) {
    const raw = input[field.name]
    if (field.name === COMPENDIUM_ID_FIELD) {
      if (typeof raw !== 'string') return { ok: false, detail: 'id 必须填写（非空字符串）' }
      const trimmed = raw.trim()
      if (trimmed === '') return { ok: false, detail: 'id 必须填写（非空字符串）' }
      const problem = fieldValueProblem(field, trimmed)
      if (problem) return { ok: false, detail: `字段 id ${problem}` }
      values[field.name] = trimmed
      continue
    }
    if (raw === undefined || raw === null || raw === '') continue
    if (typeof raw !== 'string' && typeof raw !== 'number' && typeof raw !== 'boolean') {
      return { ok: false, detail: `字段 ${field.name} 必须是标量值` }
    }
    const problem = fieldValueProblem(field, raw)
    if (problem) return { ok: false, detail: `字段 ${field.name} ${problem}` }
    values[field.name] = raw
  }
  return { ok: true, values }
}

/**
 * 算一条图鉴条目的显示名：第一个非 `id` 的非空字段值；没有就用 `id` / `未命名`。
 *
 * @param fields - 所属图鉴本的字段定义（决定字段顺序）
 * @param values - 条目的字段值
 * @returns 显示名
 */
export function compendiumEntryLabel(
  fields: readonly CompendiumField[],
  values: Record<string, CompendiumValue>
): string {
  for (const field of fields) {
    if (field.name === COMPENDIUM_ID_FIELD) continue
    const value = values[field.name]
    if (value === undefined || value === '') continue
    const text = typeof value === 'string' ? value.trim() : String(value)
    if (text !== '') return text
  }
  const id = values[COMPENDIUM_ID_FIELD]
  return typeof id === 'string' && id.trim() !== '' ? id : '未命名'
}
