import { useState } from 'react';
import { PRESETS } from '../../core/presets/presets';
import {
  sameTab,
  splitFileName,
  type OpenTab,
  type WorkspaceFile,
} from '../../core/workspace/workspace';
import { CopyIcon, EditIcon, FileIcon, PlusIcon, TrashIcon } from '../Layout/Icons';
import './FileExplorer.css';

interface FileExplorerProps {
  readonly width: number;
  readonly files: readonly WorkspaceFile[];
  readonly activeTab: OpenTab | null;
  readonly onSelectTab: (tab: OpenTab) => void;
  readonly onCreateFile: () => void;
  readonly onRenameFile: (id: string, name: string) => void;
  readonly onDuplicateFile: (id: string) => void;
  readonly onDeleteFile: (id: string) => void;
}

export function FileExplorer({
  width,
  files,
  activeTab,
  onSelectTab,
  onCreateFile,
  onRenameFile,
  onDuplicateFile,
  onDeleteFile,
}: FileExplorerProps) {
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');

  const commitRename = (id: string) => {
    if (renameDraft.trim().length > 0) {
      onRenameFile(id, renameDraft);
    }
    setRenamingId(null);
  };

  return (
    <aside className="explorer" style={{ width }} aria-label="Explorer">
      <div className="explorer-section">
        <div className="explorer-heading">
          <span>WORKSPACE</span>
          <button
            type="button"
            className="btn-icon"
            title="New File"
            aria-label="New File"
            onClick={onCreateFile}
          >
            <PlusIcon />
          </button>
        </div>

        <div className="explorer-list scroller">
          {files.length === 0 ? (
            <div className="explorer-empty">No files.</div>
          ) : (
            files.map((file) => {
              const tab: OpenTab = { kind: 'file', id: file.id };
              const isActive = sameTab(activeTab, tab);
              const { stem, ext } = splitFileName(file.name);

              if (renamingId === file.id) {
                return (
                  <div key={file.id} className="explorer-row is-active">
                    <FileIcon />
                    <input
                      id="explorer-rename"
                      name="explorer-rename"
                      type="text"
                      className="explorer-rename-input"
                      value={renameDraft}
                      autoFocus
                      aria-label="Rename file"
                      onChange={(e) => setRenameDraft(e.target.value)}
                      onBlur={() => commitRename(file.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitRename(file.id);
                        if (e.key === 'Escape') setRenamingId(null);
                      }}
                    />
                  </div>
                );
              }

              return (
                <div key={file.id} className={`explorer-row${isActive ? ' is-active' : ''}`}>
                  <button
                    type="button"
                    className="explorer-row-main"
                    onClick={() => onSelectTab(tab)}
                    title={file.name}
                  >
                    <FileIcon />
                    <span className="filename">
                      <span>{stem}</span>
                      {ext}
                    </span>
                  </button>
                  <div className="explorer-row-actions">
                    <button
                      type="button"
                      className="btn-icon"
                      title="Rename"
                      aria-label={`Rename ${file.name}`}
                      onClick={() => {
                        setRenamingId(file.id);
                        setRenameDraft(file.name);
                      }}
                    >
                      <EditIcon />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      title="Duplicate"
                      aria-label={`Duplicate ${file.name}`}
                      onClick={() => onDuplicateFile(file.id)}
                    >
                      <CopyIcon />
                    </button>
                    <button
                      type="button"
                      className="btn-icon explorer-delete"
                      title="Delete"
                      aria-label={`Delete ${file.name}`}
                      onClick={() => onDeleteFile(file.id)}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="explorer-section explorer-presets">
        <div className="explorer-heading">
          <span>PRESETS</span>
        </div>
        <div className="explorer-list scroller">
          {PRESETS.map((preset) => {
            const tab: OpenTab = { kind: 'preset', id: preset.id };
            const isActive = sameTab(activeTab, tab);
            const { stem, ext } = splitFileName(preset.fileName);
            return (
              <div key={preset.id} className={`explorer-row${isActive ? ' is-active' : ''}`}>
                <button
                  type="button"
                  className="explorer-row-main"
                  onClick={() => onSelectTab(tab)}
                  title={preset.name}
                >
                  <FileIcon />
                  <span className="filename">
                    <span>{stem}</span>
                    {ext}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
