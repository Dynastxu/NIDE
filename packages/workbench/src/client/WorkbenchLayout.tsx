import { WORKBENCH_INTERFACE, defineTemplate } from '@nide/ui-contracts'

/** 七视图占位内容的属性。 */
export interface PanePlaceholderProps {
  /** 区域名，显示在占位里 */
  title: string
}

/**
 * 某个区域的占位。
 *
 * 七视图的内容由其他能力包贡献；没有贡献时显示"等待内容"，而不是空白——
 * 空白会让人以为界面挂了。
 */
export const PanePlaceholder = defineTemplate<PanePlaceholderProps>(
  { name: 'PanePlaceholder' },
  (props) => (
    <div className="text-muted-foreground flex h-full items-center justify-center p-3 text-sm">
      {props.title} · 等待内容
    </div>
  )
)

/** 工作台布局的属性（插槽由 `WORKBENCH_INTERFACE` 推导）。 */
export interface WorkbenchLayoutProps {
  /** 工作台不接收其它属性；插槽由接口给出 */
  readonly layout?: never
}

/**
 * 工作台默认布局：七视图 + 状态栏。
 *
 * 布局是"当前 UI 包/工作台默认实现"的自由；第三方 UI 包实现同一个
 * `WORKBENCH_INTERFACE` 即可替换摆放，但七个区域必须都在。
 */
export const WorkbenchLayout = defineTemplate<WorkbenchLayoutProps, [typeof WORKBENCH_INTERFACE]>(
  { name: 'WorkbenchLayout', implements: [WORKBENCH_INTERFACE] },
  (props) => (
    <div className="bg-border grid h-full grid-cols-[240px_minmax(0,1fr)_280px] grid-rows-[minmax(0,1fr)_180px_28px] gap-px">
      <section className="bg-background min-h-0 overflow-auto" aria-label="浏览器">
        {props.slots?.explorer}
      </section>
      <section className="bg-background min-h-0 overflow-auto" aria-label="编辑器">
        {props.slots?.editor}
      </section>
      <section className="bg-background min-h-0 overflow-auto" aria-label="大纲">
        {props.slots?.outline}
      </section>
      <section className="bg-background min-h-0 overflow-auto" aria-label="Git">
        {props.slots?.git}
      </section>
      <section className="bg-background min-h-0 overflow-auto" aria-label="搜索">
        {props.slots?.search}
      </section>
      <section className="bg-background min-h-0 overflow-auto" aria-label="线索">
        {props.slots?.clues}
      </section>
      <section className="bg-muted col-span-3 flex items-center px-3" aria-label="状态栏">
        {props.slots?.status}
      </section>
    </div>
  )
)
