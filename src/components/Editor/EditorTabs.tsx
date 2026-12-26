import {
  getTabMeta,
  sameTab,
  splitFileName,
  type OpenTab,
  type WorkspaceState,
} from '../../core/workspace/workspace';
import { CloseIcon, PlayIcon, PlusIcon, StopIcon } from '../Layout/Icons';
import './Editor.css';

interface EditorTabsProps {
  readonly workspace: WorkspaceState;
  readonly isRunning: boolean;
  readonly onSelectTab: (tab: OpenTab) => void;
  readonly onCloseTab: (tab: OpenTab) => void;
  readonly onCreateFile: () => void;
  readonly onRun: () => void;
  readonly onStop: () => void;
}

export function EditorTabs({
  workspace,
  isRunning,
  onSelectTab,
  onCloseTab,
  onCreateFile,
  onRun,
  onStop,
}: EditorTabsProps) {
  return (
    <div className="editor-tabbar">
      <div className="editor-tabs scroller" role="tablist" aria-label="Open files">
        {workspace.openTabs.map((tab) => {
          const meta = getTabMeta(workspace, tab);
          if (meta === null) return null;
          const isActive = sameTab(workspace.activeTab, tab);
          const { stem, ext } = splitFileName(meta.name);
          return (
            <div
              key={`${tab.kind}-${tab.id}`}
              role="tab"
              aria-selected={isActive}
              className={`editor-tab${isActive ? ' is-active' : ''}`}
            >
              <button
                type="button"
                className="editor-tab-label"
                title={meta.name}
                onClick={() => onSelectTab(tab)}
              >
                <span className="filename">
                  <span>{stem}</span>
                  {ext}
                </span>
              </button>
              <button
                type="button"
                className="btn-icon editor-tab-close"
                aria-label={`Close ${meta.name}`}
                title="Close"
                onClick={() => onCloseTab(tab)}
              >
                <CloseIcon size={11} />
              </button>
            </div>
          );
        })}
        <button
          type="button"
          className="btn-icon editor-tab-add"
          aria-label="New File"
          title="New File"
          onClick={onCreateFile}
        >
          <PlusIcon />
        </button>
      </div>

      <div className="editor-tabbar-actions">
        {isRunning ? (
          <button type="button" className="btn-stop" onClick={onStop} title="Stop">
            <StopIcon />
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="button"
            className="btn-primary"
            onClick={onRun}
            disabled={workspace.activeTab === null}
            title="Run"
          >
            <PlayIcon />
            <span>Run</span>
          </button>
        )}
      </div>
    </div>
  );
}
