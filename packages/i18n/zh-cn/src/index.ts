/** 这份词条所属的 locale。 */
export const locale = 'zh-CN'

/**
 * 简体中文词条：扁平 key → 文案（唯一真相源）。
 *
 * 新增文案先加这里，再给其它 locale 补；缺 key 时界面会显示 key 本身并 warn。
 */
export const messages: Readonly<Record<string, string>> = {
  /* 通用 UI */
  'ui.window.minimize': '最小化',
  'ui.window.maximize': '最大化',
  'ui.window.restore': '还原',
  'ui.window.close': '关闭',
  'ui.window.settings': '设置',
  'ui.sidebar.nav': '导航',
  'ui.sidebar.workspace': '本地工作区',
  'ui.sidebar.footer': '本地模式 · 数据不出本机',
  'ui.waiting': '等待内容',
  'ui.dialog.close': '关闭',
  'ui.tab.tabs': '标签页',
  'ui.tab.close': '关闭标签页',
  'ui.toolwindow.more': '更多',
  'ui.toolwindow.close': '关闭工具窗',

  /* 欢迎 */
  'welcome.projects.title': '项目',
  'welcome.projects.subtitle': '打开一个项目，开始写作。',
  'welcome.projects.refresh': '刷新',
  'welcome.projects.emptyTitle': '还没有项目',
  'welcome.projects.emptyDescription':
    '新建一个项目，或打开已有的目录。最近打开的项目会出现在这里。',
  'welcome.projects.create': '新建项目',
  'welcome.projects.open': '打开项目',
  'welcome.projects.picked': '已选择目录：{path}',
  'welcome.projects.cancelled': '已取消选择',
  'welcome.projects.created': '已创建项目：{path}',
  'welcome.projects.opened': '已打开项目：{path}',
  'welcome.projects.actionFailed': '操作失败（{reason}）：{detail}',
  'welcome.projects.disabledHint': '文件对话框能力（M1）落地后可用',
  'welcome.plugins.title': '插件',
  'welcome.plugins.subtitle': '扩展 NIDE 的能力。',
  'welcome.plugins.emptyTitle': '还没有可用插件',
  'welcome.plugins.emptyDescription': '插件管理还没做（M4）：装在哪、启停了哪些、各自贡献了什么。',

  /* 编辑器 */
  'editor.loading': '正在加载编辑器…',
  'editor.loadFailed': '编辑器加载失败',
  'editor.document.loading': '正在读取文件…',
  'editor.document.openFailedFormat': '打开文件失败（{reason}）：{detail}',
  'editor.document.saveFailedFormat': '保存失败（{reason}）：{detail}',
  'editor.document.saved': '已保存',
  'editor.document.unsaved': '未保存',
  'editor.document.saving': '保存中…',
  'editor.document.save': '保存',

  /* 项目文件树 */
  'project.explorer.chapters': '章节',
  'project.explorer.compendiums': '图鉴',
  'project.explorer.clues': '线索',
  'project.explorer.newChapter': '新建章节',
  'project.explorer.createFailed': '新建章节失败（{reason}）：{detail}',
  'project.explorer.renameChapter': '重命名',
  'project.explorer.deleteChapter': '删除',
  'project.explorer.renameTitle': '重命名章节',
  'project.explorer.renameLabel': '章节名',
  'project.explorer.renameDescription': '输入新的章节名；正文 .md 与同名 .yaml 会一起改名。',
  'project.explorer.renamePlaceholder': '输入新的章节名',
  'project.explorer.renameConfirm': '重命名',
  'project.explorer.deleteTitle': '删除章节',
  'project.explorer.deleteDescription': '确定删除“{name}”吗？正文和同名 YAML 会被一起删除。',
  'project.explorer.deleteConfirm': '删除',
  'project.explorer.cancel': '取消',
  'project.explorer.renameFailed': '重命名失败（{reason}）：{detail}',
  'project.explorer.deleteFailed': '删除失败（{reason}）：{detail}',
  'project.explorer.emptyTitle': '还没有打开项目',
  'project.explorer.emptyDescription': '从欢迎页新建或打开一个项目，这里会显示章节、图鉴与线索。',
  'project.explorer.loading': '正在读取项目…',
  'project.explorer.error': '读取项目失败',

  /* 设置 */
  'settings.title': '设置',
  'settings.project.title': '当前项目',
  'settings.project.empty': '未指定项目（从欢迎页打开）。',
  'settings.other.title': '其它',
  'settings.other.empty': '外观、编辑器、AI 供应商等设置还没做（M1）。',

  /* 工作台 */
  'workbench.explorer': '项目',
  'workbench.editor': '编辑器',
  'workbench.outline': '大纲',
  'workbench.clues': '线索',
  'workbench.git': 'Git',
  'workbench.search': '搜索',
  'workbench.status': '状态',
  'workbench.editor.empty': '双击左侧文件打开标签页',
  'workbench.editor.unsavedTitle': '未保存的更改',
  'workbench.editor.unsavedDescription': '“{name}”还有未保存的更改，关闭后这些更改会丢失。',
  'workbench.editor.cancel': '取消',
  'workbench.editor.discardAndClose': '不保存并关闭',
  'workbench.ready': '就绪',
  'workbench.structure': '结构',
  'workbench.changes': '变更',
  'workbench.terminal': '终端',
  'workbench.output': '输出',
  'workbench.notifications': '通知',
  'workbench.vocab': '单词本',
  'workbench.characters': '角色',
  'workbench.assistant': '协作',
  'workbench.log': '日志',

  /* 错误窗口 */
  'error.title': '窗口打不开',
  'error.missingPrefix': '没有找到窗口',
  'error.generic': '启动过程中出错了',
  'error.hintRetry': '重试：关闭这个窗口，再打开一次。',
  'error.hintLog': '日志：日志目录里的 crash 文件有完整堆栈。',
  'error.hintReport': '修不好：把这段文字和日志一起发给开发者。'
}
