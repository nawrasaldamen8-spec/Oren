import { describe, expect, it } from 'vitest';
import { getPresetById } from '../../presets/presets';
import {
  closeTab,
  createFile,
  createInitialWorkspace,
  deleteFile,
  deserializeWorkspace,
  duplicateFile,
  getTabMeta,
  openTab,
  renameFile,
  serializeWorkspace,
  updateActiveContent,
} from '../workspace';

describe('workspace — pure virtual file transitions', () => {
  it('initializes with default preset open', () => {
    const ws = createInitialWorkspace();
    expect(ws.openTabs).toHaveLength(1);
    expect(ws.activeTab?.kind).toBe('preset');
    expect(getTabMeta(ws, ws.activeTab)?.name).toBe('bubble-sort.oren');
  });

  it('creates, renames, duplicates, opens, closes, and deletes files cleanly', () => {
    let ws = createInitialWorkspace();
    ws = createFile(ws, 'my-algo', 'x = 1', 100);
    expect(ws.files).toHaveLength(1);
    expect(ws.files[0].name).toBe('my-algo.oren');

    ws = renameFile(ws, ws.files[0].id, 'renamed', 200);
    expect(ws.files[0].name).toBe('renamed.oren');

    ws = duplicateFile(ws, ws.files[0].id, 300);
    expect(ws.files).toHaveLength(2);
    expect(ws.files[1].name).toBe('renamed-copy.oren');

    const secondTab = { kind: 'file' as const, id: ws.files[1].id };
    ws = closeTab(ws, secondTab);
    expect(ws.openTabs.some((t) => t.id === ws.files[1].id)).toBe(false);

    ws = openTab(ws, secondTab);
    expect(ws.activeTab).toEqual(secondTab);

    ws = deleteFile(ws, ws.files[1].id);
    expect(ws.files).toHaveLength(1);
    expect(ws.openTabs.some((t) => t.kind === 'file' && t.id === 'missing')).toBe(false);
  });

  it('auto-forks a built-in preset on first edit without mutating the preset', () => {
    const ws = createInitialWorkspace();
    const original = getPresetById('bubble-sort');
    if (original === undefined) throw new Error('Missing bubble-sort');

    const unchanged = updateActiveContent(ws, original.code, 100);
    expect(unchanged.files).toHaveLength(0);

    const forked = updateActiveContent(ws, `${original.code}\n// edited`, 200);
    expect(forked.files).toHaveLength(1);
    expect(forked.files[0].name).toBe('bubble-sort-copy.oren');
    expect(forked.activeTab).toEqual({ kind: 'file', id: forked.files[0].id });
    expect(original.code.includes('// edited')).toBe(false);
  });

  it('serializes/deserializes cleanly and recovers from corrupt JSON', () => {
    let ws = createInitialWorkspace();
    ws = createFile(ws, 'test.oren', 'return 1', 123);
    const restored = deserializeWorkspace(serializeWorkspace(ws));
    expect(restored.files).toEqual(ws.files);
    expect(restored.openTabs).toEqual(ws.openTabs);
    expect(restored.activeTab).toEqual(ws.activeTab);

    expect(deserializeWorkspace('{bad json').activeTab?.kind).toBe('preset');
    expect(deserializeWorkspace(null).activeTab?.kind).toBe('preset');
  });
});
