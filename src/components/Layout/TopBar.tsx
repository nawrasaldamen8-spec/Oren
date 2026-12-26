import { useEffect, useMemo, useRef, useState } from 'react';
import { PRESETS } from '../../core/presets/presets';
import { type OpenTab, type WorkspaceFile } from '../../core/workspace/workspace';
import { HelpIcon, PanelBottomIcon, PanelLeftIcon, PanelRightIcon, SearchIcon } from './Icons';
import './TopBar.css';

interface TopBarProps {
  readonly files: readonly WorkspaceFile[];
  readonly showLeft: boolean;
  readonly showBottom: boolean;
  readonly showRight: boolean;
  readonly onToggleLeft: () => void;
  readonly onToggleBottom: () => void;
  readonly onToggleRight: () => void;
  readonly onOpenSyntaxGuide: () => void;
  readonly onSelectTab: (tab: OpenTab) => void;
}

interface SearchItem {
  readonly tab: OpenTab;
  readonly label: string;
  readonly group: 'WORKSPACE' | 'PRESETS';
}

export function TopBar({
  files,
  showLeft,
  showBottom,
  showRight,
  onToggleLeft,
  onToggleBottom,
  onToggleRight,
  onOpenSyntaxGuide,
  onSelectTab,
}: TopBarProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const items = useMemo<SearchItem[]>(() => {
    const q = query.trim().toLowerCase();
    const workspaceItems: SearchItem[] = files
      .filter((f) => f.name.toLowerCase().includes(q))
      .map((f) => ({ tab: { kind: 'file', id: f.id }, label: f.name, group: 'WORKSPACE' }));
    const presetItems: SearchItem[] = PRESETS
      .filter((p) => p.name.toLowerCase().includes(q) || p.fileName.toLowerCase().includes(q))
      .map((p) => ({ tab: { kind: 'preset', id: p.id }, label: p.name, group: 'PRESETS' }));
    return [...workspaceItems, ...presetItems];
  }, [files, query]);

  const safeActiveIndex = items.length === 0 ? 0 : Math.min(activeIndex, items.length - 1);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
        inputRef.current?.select();
        setIsOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const choose = (item: SearchItem | undefined) => {
    if (item === undefined) return;
    onSelectTab(item.tab);
    setQuery('');
    setIsOpen(false);
    inputRef.current?.blur();
  };

  return (
    <header className="topbar">
      <div className="topbar-brand">
        <img src="/OREN.svg" alt="Oren" width={20} height={20} />
        <span>Oren</span>
      </div>

      <div className="topbar-search-wrap">
        <div className="topbar-search">
          <SearchIcon />
          <input
            ref={inputRef}
            id="quick-search"
            name="quick-search"
            type="text"
            value={query}
            placeholder="Search files & presets..."
            aria-label="Search files and presets"
            onFocus={() => setIsOpen(true)}
            onBlur={() => window.setTimeout(() => setIsOpen(false), 120)}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
              setIsOpen(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setIsOpen(false);
                inputRef.current?.blur();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => Math.min(items.length - 1, prev + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => Math.max(0, prev - 1));
              } else if (e.key === 'Enter') {
                e.preventDefault();
                choose(items[safeActiveIndex]);
              }
            }}
          />
        </div>

        {isOpen && (
          <div className="topbar-dropdown scroller" role="listbox" aria-label="Search results">
            {items.length === 0 ? (
              <div className="topbar-dropdown-empty">No matches.</div>
            ) : (
              items.map((item, idx) => (
                <button
                  key={`${item.tab.kind}-${item.tab.id}`}
                  type="button"
                  role="option"
                  aria-selected={idx === safeActiveIndex}
                  className={`topbar-dropdown-item${idx === safeActiveIndex ? ' is-active' : ''}`}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    choose(item);
                  }}
                >
                  <span className="topbar-dropdown-label">{item.label}</span>
                  <span className="topbar-dropdown-group">{item.group}</span>
                </button>
              ))
            )}
          </div>
        )}
      </div>

      <div className="topbar-actions">
        <button
          type="button"
          className={`btn-icon${showLeft ? ' is-active' : ''}`}
          title="Toggle Explorer"
          aria-label="Toggle Explorer"
          onClick={onToggleLeft}
        >
          <PanelLeftIcon />
        </button>
        <button
          type="button"
          className={`btn-icon${showBottom ? ' is-active' : ''}`}
          title="Toggle Panel"
          aria-label="Toggle Panel"
          onClick={onToggleBottom}
        >
          <PanelBottomIcon />
        </button>
        <button
          type="button"
          className={`btn-icon${showRight ? ' is-active' : ''}`}
          title="Toggle Tools"
          aria-label="Toggle Tools"
          onClick={onToggleRight}
        >
          <PanelRightIcon />
        </button>
        <button
          type="button"
          className="btn-icon"
          title="Syntax Guide"
          aria-label="Syntax Guide"
          onClick={onOpenSyntaxGuide}
        >
          <HelpIcon />
        </button>
      </div>
    </header>
  );
}
