import type { ThemeKey, ThemeSettingsView } from '@/lib/theme-settings'

export type ThemeCssVars = Record<string, string>

type ThemePalette = {
  accent: string
  accentInk: string
  accentSoft: string
  accentBorder: string
  accentHover: string
  bg: string
  panel: string
  panelHover: string
  border: string
  text: string
  muted: string
  stage: string
  stageGlow: string
  stageGrid: string
  stageSweep: string
  terminalBg: string
  terminalBar: string
  terminalBorder: string
  placeholder: string
  headerGlow: string
}

const THEME_PALETTES: Record<ThemeKey, { light: ThemePalette; dark: ThemePalette; defaultMode: 'light' | 'dark' }> = {
  'geek-dark': {
    defaultMode: 'dark',
    dark: {
      accent: '#7cf5cb',
      accentInk: '#09201b',
      accentSoft: '#142a26',
      accentBorder: '#2d6153',
      accentHover: '#a7ffde',
      bg: '#0a1115',
      panel: '#111b21',
      panelHover: '#15242b',
      border: '#293b42',
      text: '#edf7f6',
      muted: '#a6bac0',
      stage: '#0d171d',
      stageGlow: '#153830',
      stageGrid: '#73f5ca18',
      stageSweep: '#7cf5cb2a',
      terminalBg: '#0c161be8',
      terminalBar: '#14252a',
      terminalBorder: '#34534f',
      placeholder: '#122622',
      headerGlow: '#16362e',
    },
    light: {
      accent: '#0f766e',
      accentInk: '#ffffff',
      accentSoft: '#e6f2ef',
      accentBorder: '#9bc4bc',
      accentHover: '#0b5d56',
      bg: '#f4f7f6',
      panel: '#ffffff',
      panelHover: '#edf2f0',
      border: '#d6e0dd',
      text: '#132220',
      muted: '#586b68',
      stage: '#ffffff',
      stageGlow: '#e1efeb',
      stageGrid: '#0f766e14',
      stageSweep: '#0f766e1c',
      terminalBg: '#f9fbfaf5',
      terminalBar: '#eaf1ef',
      terminalBorder: '#cad8d4',
      placeholder: '#e8efed',
      headerGlow: '#dfece8',
    },
  },
  'editorial-timeline': {
    defaultMode: 'light',
    light: {
      accent: '#111111',
      accentInk: '#ffffff',
      accentSoft: '#f3f3f3',
      accentBorder: '#d8d8d8',
      accentHover: '#2b2b2b',
      bg: '#ffffff',
      panel: '#ffffff',
      panelHover: '#f7f7f7',
      border: '#e7e7e7',
      text: '#111111',
      muted: '#666666',
      stage: '#f5f5f5',
      stageGlow: '#f5f5f5',
      stageGrid: '#11111108',
      stageSweep: '#11111108',
      terminalBg: '#fafafa',
      terminalBar: '#f3f3f3',
      terminalBorder: '#e5e5e5',
      placeholder: '#f5f5f5',
      headerGlow: '#f8f8f8',
    },
    dark: {
      accent: '#f5f5f5',
      accentInk: '#111111',
      accentSoft: '#222224',
      accentBorder: '#3a3a3e',
      accentHover: '#ffffff',
      bg: '#111112',
      panel: '#18181a',
      panelHover: '#222225',
      border: '#2a2a2d',
      text: '#f2f2f2',
      muted: '#9b9ba1',
      stage: '#1a1a1c',
      stageGlow: '#202023',
      stageGrid: '#ffffff08',
      stageSweep: '#ffffff08',
      terminalBg: '#18181a',
      terminalBar: '#202023',
      terminalBorder: '#2e2e32',
      placeholder: '#1c1c1e',
      headerGlow: '#1b1b1d',
    },
  },
  'editorial-hybrid': {
    defaultMode: 'light',
    light: {
      accent: '#111111',
      accentInk: '#fdfcf9',
      accentSoft: '#efebe0',
      accentBorder: '#d5cfc2',
      accentHover: '#2a2a2a',
      bg: '#f6f3ec',
      panel: '#fdfcf9',
      panelHover: '#f1ede3',
      border: '#e5e0d4',
      text: '#161513',
      muted: '#69655c',
      stage: '#f1ede4',
      stageGlow: '#ece7dc',
      stageGrid: '#16151308',
      stageSweep: '#16151308',
      terminalBg: '#fdfcf9',
      terminalBar: '#f3efe5',
      terminalBorder: '#e5e0d4',
      placeholder: '#f0ece2',
      headerGlow: '#f2eee5',
    },
    dark: {
      accent: '#f3f1eb',
      accentInk: '#121211',
      accentSoft: '#242320',
      accentBorder: '#3b3934',
      accentHover: '#ffffff',
      bg: '#131312',
      panel: '#1b1b19',
      panelHover: '#232320',
      border: '#2c2b28',
      text: '#f2f0ea',
      muted: '#9c9990',
      stage: '#1f1e1c',
      stageGlow: '#262522',
      stageGrid: '#ffffff08',
      stageSweep: '#ffffff08',
      terminalBg: '#1b1b19',
      terminalBar: '#232320',
      terminalBorder: '#31302c',
      placeholder: '#201f1d',
      headerGlow: '#1e1d1b',
    },
  },
}

const FONT_STACKS: Record<ThemeSettingsView['fontStyle'], string> = {
  system: "system-ui, 'PingFang SC', 'Microsoft YaHei', sans-serif",
  serif: "'Songti SC', 'Noto Serif SC', Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'Cascadia Code', Consolas, 'Courier New', monospace",
}

export function resolveColorMode(
  theme: ThemeSettingsView,
  systemPrefersDark: boolean,
): 'light' | 'dark' {
  if (theme.colorMode === 'light') {
    return 'light'
  }
  if (theme.colorMode === 'dark') {
    return 'dark'
  }
  if (theme.colorMode === 'system') {
    return systemPrefersDark ? 'dark' : 'light'
  }
  return THEME_PALETTES[theme.activeTheme]?.defaultMode ?? 'dark'
}

export function buildThemeCssVars(
  theme: ThemeSettingsView,
  resolvedMode?: 'light' | 'dark',
): ThemeCssVars {
  const entry = THEME_PALETTES[theme.activeTheme] ?? THEME_PALETTES['geek-dark']
  const mode = resolvedMode ?? entry.defaultMode
  const preset = entry[mode]
  const accent = theme.accentColor || preset.accent

  return {
    '--blog-bg': preset.bg,
    '--blog-panel': preset.panel,
    '--blog-panel-hover': preset.panelHover,
    '--blog-border': preset.border,
    '--blog-text': preset.text,
    '--blog-muted': preset.muted,
    '--blog-accent': accent,
    '--blog-accent-ink': preset.accentInk,
    '--blog-accent-soft': preset.accentSoft,
    '--blog-accent-border': preset.accentBorder,
    '--blog-accent-hover': preset.accentHover,
    '--blog-placeholder': preset.placeholder,
    '--blog-header-glow': preset.headerGlow,
    '--blog-width': `${theme.contentWidth}rem`,
    '--blog-radius': `${theme.cardRadius}px`,
    '--blog-font': FONT_STACKS[theme.fontStyle] ?? FONT_STACKS.system,
    '--blog-stage-bg': preset.stage,
    '--blog-stage-glow': preset.stageGlow,
    '--blog-stage-grid': preset.stageGrid,
    '--blog-stage-sweep': preset.stageSweep,
    '--blog-terminal-bg': preset.terminalBg,
    '--blog-terminal-bar': preset.terminalBar,
    '--blog-terminal-border': preset.terminalBorder,
  }
}
