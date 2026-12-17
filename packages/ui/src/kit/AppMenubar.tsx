import { Fragment, type ReactNode } from 'react'
import { useT } from '@nide/i18n'
import {
  defineTemplate,
  formatShortcut,
  groupMenuItems,
  resolveMenuText,
  useTopLevelMenus,
  type MenuGroup,
  type MenuItem
} from '@nide/ui-contracts'
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarShortcut,
  MenubarSub,
  MenubarSubContent,
  MenubarSubTrigger,
  MenubarTrigger
} from '../components/ui/menubar.tsx'

/** 数据驱动菜单栏的属性。 */
export interface AppMenubarProps {
  /** 选中一个叶子菜单项并执行动作后调用（壳可据此收起菜单视图） */
  onAction?: () => void
  /** 额外的菜单栏容器类名 */
  className?: string
}

/** 把快捷键写法转成显示文本；写错时退回原字符串而不是让菜单崩掉。 */
function shortcutLabel(keys: string | undefined): string | undefined {
  if (!keys) return undefined
  try {
    return formatShortcut(keys)
  } catch {
    return keys
  }
}

/** 菜单条目的图标槽；没有图标时也保留占位，保证同一菜单的文字对齐。 */
function ItemIcon(props: { children?: ReactNode }): ReactNode {
  return (
    <span
      className="flex size-4 shrink-0 items-center justify-center [&>svg]:size-4"
      aria-hidden="true"
    >
      {props.children}
    </span>
  )
}

/** 递归渲染若干分组：组间只画分割线，组 id 不显示。 */
function MenuGroups(props: { groups: readonly MenuGroup[]; onAction?: () => void }): ReactNode {
  const t = useT()
  return props.groups.map((group, groupIndex) => (
    <Fragment key={`${group.id}:${groupIndex}`}>
      {groupIndex > 0 ? <MenubarSeparator /> : null}
      {group.items.map((item) => (
        <MenuEntry key={item.id} item={item} onAction={props.onAction} t={t} />
      ))}
    </Fragment>
  ))
}

/** 一条叶子或可展开子菜单的条目。 */
function MenuEntry(props: {
  item: MenuItem
  onAction?: () => void
  t: (key: string) => string
}): ReactNode {
  const { item, t } = props
  const label = resolveMenuText(item.label, t)
  const shortcut = shortcutLabel(item.shortcut)

  if (item.submenu && item.submenu.length > 0) {
    return (
      <MenubarSub>
        <MenubarSubTrigger disabled={item.disabled === true}>
          <ItemIcon>{item.icon}</ItemIcon>
          <span>{label}</span>
        </MenubarSubTrigger>
        <MenubarSubContent>
          <MenuGroups groups={groupMenuItems(item.submenu)} onAction={props.onAction} />
        </MenubarSubContent>
      </MenubarSub>
    )
  }

  return (
    <MenubarItem
      disabled={item.disabled === true}
      onClick={() => {
        item.action?.()
        props.onAction?.()
      }}
    >
      <ItemIcon>{item.icon}</ItemIcon>
      <span>{label}</span>
      {shortcut ? <MenubarShortcut>{shortcut}</MenubarShortcut> : null}
    </MenubarItem>
  )
}

/**
 * 菜单栏（终态模板）：读取 `menus` 注册表的顶栏菜单并横向渲染。
 *
 * 顶栏顺序按菜单 priority 降序（越大越靠左）；每个菜单内容按分组 + 条目 priority 排。
 * 想加菜单 / 往已有菜单插条目，在能力包里 `menus.register` 即可，不用改这个组件。
 */
export const AppMenubar = defineTemplate<AppMenubarProps>({ name: 'AppMenubar' }, (props) => {
  const t = useT()
  const menus = useTopLevelMenus()
  if (menus.length === 0) return null

  return (
    <Menubar
      data-slot="app-menubar"
      className={`nide-titlebar__no-drag h-7 gap-0 rounded-md border-0 bg-transparent p-0 ${props.className ?? ''}`}
    >
      {menus.map((menu) => (
        <MenubarMenu key={menu.id}>
          <MenubarTrigger className="text-muted-foreground hover:text-foreground data-open:text-foreground h-7 rounded-md px-2 py-0 text-xs font-normal">
            {menu.title !== undefined ? resolveMenuText(menu.title, t) : menu.id}
          </MenubarTrigger>
          <MenubarContent className="min-w-44">
            <MenuGroups groups={menu.groups} onAction={props.onAction} />
          </MenubarContent>
        </MenubarMenu>
      ))}
    </Menubar>
  )
})
