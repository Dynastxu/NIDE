/** Locale this dictionary belongs to. */
export const locale = 'en-US'

/**
 * English (US) messages: flat keys → text.
 *
 * Missing keys fall back to `zh-CN`, then to the key itself.
 */
export const messages: Readonly<Record<string, string>> = {
  'ui.window.minimize': 'Minimize',
  'ui.window.maximize': 'Maximize',
  'ui.window.restore': 'Restore',
  'ui.window.close': 'Close',
  'ui.window.settings': 'Settings',
  'ui.sidebar.nav': 'Navigation',
  'ui.sidebar.workspace': 'Local workspace',
  'ui.sidebar.footer': 'Local mode · data stays on this machine',
  'ui.waiting': 'Waiting for content',
  'ui.dialog.close': 'Close',
  'ui.tab.tabs': 'Tabs',
  'ui.tab.close': 'Close tab',
  'ui.toolwindow.more': 'More',
  'ui.toolwindow.close': 'Close tool window',

  'welcome.projects.title': 'Projects',
  'welcome.projects.subtitle': 'Open a project to start writing.',
  'welcome.projects.refresh': 'Refresh',
  'welcome.projects.emptyTitle': 'No projects yet',
  'welcome.projects.emptyDescription':
    'Create a project or open an existing folder. Recently opened projects show up here.',
  'welcome.projects.create': 'Create project',
  'welcome.projects.open': 'Open project',
  'welcome.projects.picked': 'Selected folder: {path}',
  'welcome.projects.cancelled': 'Selection cancelled',
  'welcome.projects.created': 'Project created: {path}',
  'welcome.projects.opened': 'Project opened: {path}',
  'welcome.projects.actionFailed': 'Failed ({reason}): {detail}',
  'welcome.projects.disabledHint': 'Available after the file dialog lands (M1)',
  'welcome.plugins.title': 'Plugins',
  'welcome.plugins.subtitle': 'Extend what NIDE can do.',
  'welcome.plugins.emptyTitle': 'No plugins yet',
  'welcome.plugins.emptyDescription':
    'Plugin management is not built yet (M4): install location, enablement, contributions.',

  'editor.loading': 'Loading editor…',
  'editor.loadFailed': 'Failed to load the editor',
  'editor.document.loading': 'Reading file…',
  'editor.document.openFailedFormat': 'Could not open file ({reason}): {detail}',
  'editor.document.saveFailedFormat': 'Could not save ({reason}): {detail}',
  'editor.document.saved': 'Saved',
  'editor.document.unsaved': 'Unsaved',
  'editor.document.saving': 'Saving…',
  'editor.document.save': 'Save',

  'project.explorer.chapters': 'Chapters',
  'project.explorer.compendiums': 'Compendium',
  'project.explorer.clues': 'Clues',
  'project.explorer.newChapter': 'New chapter',
  'project.explorer.createFailed': 'Could not create chapter ({reason}): {detail}',
  'project.explorer.renameChapter': 'Rename',
  'project.explorer.deleteChapter': 'Delete',
  'project.explorer.renameTitle': 'Rename chapter',
  'project.explorer.renameLabel': 'Chapter name',
  'project.explorer.renameDescription':
    'Enter a new chapter name. The .md and matching .yaml are renamed together.',
  'project.explorer.renamePlaceholder': 'Enter a new chapter name',
  'project.explorer.renameConfirm': 'Rename',
  'project.explorer.deleteTitle': 'Delete chapter',
  'project.explorer.deleteDescription':
    'Delete “{name}”? Both the text and the matching YAML will be deleted.',
  'project.explorer.deleteConfirm': 'Delete',
  'project.explorer.cancel': 'Cancel',
  'project.explorer.renameFailed': 'Rename failed ({reason}): {detail}',
  'project.explorer.deleteFailed': 'Delete failed ({reason}): {detail}',
  'project.explorer.emptyTitle': 'No project open',
  'project.explorer.emptyDescription':
    'Create or open a project from the welcome window to see chapters, compendium, and clues.',
  'project.explorer.loading': 'Reading project…',
  'project.explorer.error': 'Failed to read the project',

  'settings.title': 'Settings',
  'settings.project.title': 'Current project',
  'settings.project.empty': 'No project selected (opened from the welcome window).',
  'settings.other.title': 'More',
  'settings.other.empty': 'Appearance, editor, and AI provider settings are not built yet (M1).',

  'workbench.explorer': 'Project',
  'workbench.editor': 'Editor',
  'workbench.outline': 'Outline',
  'workbench.clues': 'Clues',
  'workbench.git': 'Git',
  'workbench.search': 'Search',
  'workbench.status': 'Status',
  'workbench.editor.empty': 'Double-click a file on the left to open a tab',
  'workbench.editor.unsavedTitle': 'Unsaved changes',
  'workbench.editor.unsavedDescription':
    '“{name}” has unsaved changes. Closing it will discard them.',
  'workbench.editor.cancel': 'Cancel',
  'workbench.editor.discardAndClose': 'Close without saving',
  'workbench.ready': 'Ready',
  'workbench.structure': 'Structure',
  'workbench.changes': 'Changes',
  'workbench.terminal': 'Terminal',
  'workbench.output': 'Output',
  'workbench.notifications': 'Notifications',
  'workbench.vocab': 'Vocabulary',
  'workbench.characters': 'Characters',
  'workbench.assistant': 'Assistant',
  'workbench.log': 'Log',

  'error.title': 'This window cannot open',
  'error.missingPrefix': 'No window found for',
  'error.generic': 'Something failed during startup',
  'error.hintRetry': 'Retry: close this window and open it again.',
  'error.hintLog': 'Logs: the crash file in the log directory has the full stack.',
  'error.hintReport': 'Still broken: send this text and the log to the developer.'
}
