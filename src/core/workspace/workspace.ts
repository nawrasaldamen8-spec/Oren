import { PRESETS, getPresetById, type AlgorithmMode } from '../presets/presets';

export interface WorkspaceFile {
  readonly id: string;
  readonly name: string;
  readonly content: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export type OpenTab =
  | { readonly kind: 'file'; readonly id: string }
  | { readonly kind: 'preset'; readonly id: string };

export interface WorkspaceState {
  readonly files: readonly WorkspaceFile[];
  readonly openTabs: readonly OpenTab[];
  readonly activeTab: OpenTab | null;
}

export function sameTab(a: OpenTab | null, b: OpenTab | null): boolean {
  if (a === null || b === null) return a === b;
  return a.kind === b.kind && a.id === b.id;
}

function ensureOrenExtension(rawName: string): string {
  const trimmed = rawName.trim();
  if (trimmed.length === 0) return 'untitled.oren';
  return trimmed.toLowerCase().endsWith('.oren') ? trimmed : `${trimmed}.oren`;
}

function makeUniqueName(existing: readonly WorkspaceFile[], desired: string): string {
  const normalized = ensureOrenExtension(desired);
  const used = new Set(existing.map((f) => f.name.toLowerCase()));
  if (!used.has(normalized.toLowerCase())) return normalized;

  const base = normalized.slice(0, -5);
  let counter = 2;
  while (used.has(`${base}-${counter}.oren`.toLowerCase())) {
    counter += 1;
  }
  return `${base}-${counter}.oren`;
}

function makeFileId(now: number, existing: readonly WorkspaceFile[]): string {
  let candidate = `file-${now}-${existing.length + 1}`;
  const used = new Set(existing.map((f) => f.id));
  let bump = 1;
  while (used.has(candidate)) {
    candidate = `file-${now}-${existing.length + 1 + bump}`;
    bump += 1;
  }
  return candidate;
}

export function createInitialWorkspace(): WorkspaceState {
  const defaultPreset = PRESETS[0];
  const initialTab: OpenTab = { kind: 'preset', id: defaultPreset.id };
  return {
    files: [],
    openTabs: [initialTab],
    activeTab: initialTab,
  };
}

export function createFile(
  state: WorkspaceState,
  desiredName = 'untitled.oren',
  content = '// Write 1-based pseudocode using A, n, target\n',
  now = Date.now(),
): WorkspaceState {
  const name = makeUniqueName(state.files, desiredName);
  const file: WorkspaceFile = {
    id: makeFileId(now, state.files),
    name,
    content,
    createdAt: now,
    updatedAt: now,
  };
  const tab: OpenTab = { kind: 'file', id: file.id };
  return {
    files: [...state.files, file],
    openTabs: [...state.openTabs, tab],
    activeTab: tab,
  };
}

export function openTab(state: WorkspaceState, tab: OpenTab): WorkspaceState {
  const exists = state.openTabs.some((t) => sameTab(t, tab));
  return {
    ...state,
    openTabs: exists ? state.openTabs : [...state.openTabs, tab],
    activeTab: tab,
  };
}

export function closeTab(state: WorkspaceState, tab: OpenTab): WorkspaceState {
  const idx = state.openTabs.findIndex((t) => sameTab(t, tab));
  if (idx === -1) return state;

  const nextTabs = state.openTabs.filter((t) => !sameTab(t, tab));
  let nextActive = state.activeTab;
  if (sameTab(state.activeTab, tab)) {
    nextActive = nextTabs[Math.min(idx, nextTabs.length - 1)] ?? null;
  }
  return {
    ...state,
    openTabs: nextTabs,
    activeTab: nextActive,
  };
}

export function renameFile(state: WorkspaceState, id: string, rawName: string, now = Date.now()): WorkspaceState {
  const target = state.files.find((f) => f.id === id);
  if (target === undefined) return state;
  const trimmed = rawName.trim();
  if (trimmed.length === 0) return state;

  const others = state.files.filter((f) => f.id !== id);
  const nextName = makeUniqueName(others, trimmed);
  return {
    ...state,
    files: state.files.map((f) => (f.id === id ? { ...f, name: nextName, updatedAt: now } : f)),
  };
}

export function duplicateFile(state: WorkspaceState, id: string, now = Date.now()): WorkspaceState {
  const source = state.files.find((f) => f.id === id);
  if (source === undefined) return state;
  const base = source.name.toLowerCase().endsWith('.oren') ? source.name.slice(0, -5) : source.name;
  return createFile(state, `${base}-copy.oren`, source.content, now);
}

export function deleteFile(state: WorkspaceState, id: string): WorkspaceState {
  const exists = state.files.some((f) => f.id === id);
  if (!exists) return state;
  const nextFiles = state.files.filter((f) => f.id !== id);
  const tab: OpenTab = { kind: 'file', id };
  const afterClose = closeTab({ ...state, files: nextFiles }, tab);
  return afterClose;
}

/**
 * Updates active editor content. Editing a built-in preset auto-forks it into a
 * workspace file while leaving the original preset intact.
 */
export function updateActiveContent(state: WorkspaceState, content: string, now = Date.now()): WorkspaceState {
  const active = state.activeTab;
  if (active === null) return state;

  if (active.kind === 'file') {
    const file = state.files.find((f) => f.id === active.id);
    if (file === undefined || file.content === content) return state;
    return {
      ...state,
      files: state.files.map((f) => (f.id === active.id ? { ...f, content, updatedAt: now } : f)),
    };
  }

  const preset = getPresetById(active.id);
  if (preset === undefined || preset.code === content) return state;

  const base = preset.fileName.slice(0, -5);
  const forkName = makeUniqueName(state.files, `${base}-copy.oren`);
  const forkFile: WorkspaceFile = {
    id: makeFileId(now, state.files),
    name: forkName,
    content,
    createdAt: now,
    updatedAt: now,
  };
  const forkTab: OpenTab = { kind: 'file', id: forkFile.id };
  const nextTabs = state.openTabs.map((t) => (sameTab(t, active) ? forkTab : t));
  return {
    files: [...state.files, forkFile],
    openTabs: nextTabs,
    activeTab: forkTab,
  };
}

export interface TabMeta {
  readonly name: string;
  readonly code: string;
  readonly defaultMode?: AlgorithmMode;
  readonly defaultArray?: readonly number[];
  readonly defaultTarget?: number;
}

export function getTabMeta(state: WorkspaceState, tab: OpenTab | null): TabMeta | null {
  if (tab === null) return null;
  if (tab.kind === 'file') {
    const file = state.files.find((f) => f.id === tab.id);
    return file === undefined ? null : { name: file.name, code: file.content };
  }
  const preset = getPresetById(tab.id);
  if (preset === undefined) return null;
  return {
    name: preset.fileName,
    code: preset.code,
    defaultMode: preset.defaultMode,
    defaultArray: preset.defaultArray,
    defaultTarget: preset.defaultTarget,
  };
}

export function splitFileName(name: string): { readonly stem: string; readonly ext: string } {
  const dot = name.lastIndexOf('.');
  if (dot <= 0) return { stem: name, ext: '' };
  return { stem: name.slice(0, dot), ext: name.slice(dot) };
}

export function serializeWorkspace(state: WorkspaceState): string {
  return JSON.stringify(state);
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null;
}

function isValidFile(val: unknown): val is WorkspaceFile {
  if (!isRecord(val)) return false;
  return (
    typeof val.id === 'string' &&
    typeof val.name === 'string' &&
    typeof val.content === 'string' &&
    typeof val.createdAt === 'number' &&
    typeof val.updatedAt === 'number'
  );
}

function isValidTab(val: unknown, fileIds: ReadonlySet<string>): val is OpenTab {
  if (!isRecord(val) || typeof val.id !== 'string') return false;
  if (val.kind === 'file') return fileIds.has(val.id);
  if (val.kind === 'preset') return getPresetById(val.id) !== undefined;
  return false;
}

export function deserializeWorkspace(raw: string | null): WorkspaceState {
  if (raw === null || raw.trim().length === 0) return createInitialWorkspace();
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || !Array.isArray(parsed.files) || !Array.isArray(parsed.openTabs)) {
      return createInitialWorkspace();
    }
    const files = parsed.files.filter(isValidFile);
    const fileIds = new Set(files.map((f) => f.id));
    const openTabs = parsed.openTabs.filter((t) => isValidTab(t, fileIds));
    const activeTab = isValidTab(parsed.activeTab, fileIds)
      ? parsed.activeTab
      : openTabs[0] ?? null;

    if (openTabs.length === 0 && files.length === 0) {
      return createInitialWorkspace();
    }
    return { files, openTabs, activeTab };
  } catch {
    return createInitialWorkspace();
  }
}
