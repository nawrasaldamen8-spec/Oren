import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CloseIcon } from '../Layout/Icons';
import { FoldText } from './FoldText';
import {
  AUTOCOMPLETE_ITEMS,
  BOTTOM_STRIP_DISTRIBUTIONS,
  BOTTOM_STRIP_VARS,
  EXPLORER_PRESETS,
  EXPLORER_WORKSPACE,
  FILE_TAB_ORDER,
  FILES_BY_ID,
  GITHUB_REPO_URL,
  SCENES,
  TEAM_MEMBERS,
  TOOL_TAB_TO_STEP,
  type CodeToken,
  type LandingStep,
  type LandingToolTab,
} from './LandingMockData';
import { LandingRightViews } from './LandingRightViews';
import { TypedCodeLine } from './TypedCodeLine';
import './LandingShell.css';
import './LandingEditor.css';
import './LandingViews.css';
import './LandingOverlays.css';

interface LandingPageProps {
  readonly onEnterIde: () => void;
}

interface ScrollStageState {
  readonly step: LandingStep;
  readonly explainStep: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  readonly dir: 1 | -1;
}

interface TabIndicatorRect {
  readonly left: number;
  readonly width: number;
}

const SENTINEL_STEPS: readonly LandingStep[] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const TOOL_TABS: readonly { readonly id: LandingToolTab; readonly label: string }[] = [
  { id: 'visualizer', label: 'Visualizer' },
  { id: 'analyzer', label: 'Analyzer' },
  { id: 'charts', label: 'Charts' },
  { id: 'compare', label: 'Compare' },
];
const CODE_LINE_HEIGHT_PX = 26;

function isLandingStep(n: number): n is LandingStep {
  return Number.isInteger(n) && n >= 0 && n <= 8;
}

function renderStaticTokens(tokens: readonly CodeToken[]) {
  return tokens.map((tok, idx) =>
    tok.cls !== undefined ? (
      <span key={idx} className={`landing-tok-${tok.cls}`}>
        {tok.text}
      </span>
    ) : (
      tok.text
    ),
  );
}

function useSlidingIndicator(
  barRef: React.RefObject<HTMLDivElement | null>,
  activeKey: string,
  itemRefs: React.MutableRefObject<Map<string, HTMLElement>>,
): TabIndicatorRect {
  const [rect, setRect] = useState<TabIndicatorRect>({ left: 0, width: 0 });

  useLayoutEffect(() => {
    const measure = () => {
      const el = itemRefs.current.get(activeKey);
      if (el === undefined) return;
      const next = { left: el.offsetLeft, width: el.offsetWidth };
      setRect((prev) =>
        prev.left === next.left && prev.width === next.width ? prev : next,
      );
    };

    measure();
    const bar = barRef.current;
    if (bar === null || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(bar);
    return () => {
      ro.disconnect();
    };
  }, [barRef, activeKey, itemRefs]);

  return rect;
}

export function LandingPage({ onEnterIde }: LandingPageProps) {
  const scrollRootRef = useRef<HTMLDivElement>(null);
  const sentinelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const aboutDialogRef = useRef<HTMLDialogElement>(null);

  const fileTabBarRef = useRef<HTMLDivElement>(null);
  const fileTabRefs = useRef<Map<string, HTMLElement>>(new Map());
  const toolTabBarRef = useRef<HTMLDivElement>(null);
  const toolTabRefs = useRef<Map<string, HTMLElement>>(new Map());

  const [stage, setStage] = useState<ScrollStageState>({
    step: 0,
    explainStep: 1,
    dir: 1,
  });

  useEffect(() => {
    const root = scrollRootRef.current;
    if (root === null || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const raw = entry.target.getAttribute('data-sentinel-step');
          const parsed = Number(raw);
          if (!isLandingStep(parsed)) continue;
          setStage((prev) => {
            if (parsed === prev.step) return prev;
            const nextExplain: 1 | 2 | 3 | 4 | 5 | 6 | 7 =
              parsed >= 1 && parsed <= 7
                ? (parsed as 1 | 2 | 3 | 4 | 5 | 6 | 7)
                : prev.explainStep;
            return {
              step: parsed,
              explainStep: nextExplain,
              dir: parsed > prev.step ? 1 : -1,
            };
          });
        }
      },
      { root, rootMargin: '-45% 0px -45% 0px', threshold: 0 },
    );

    for (const el of sentinelRefs.current) {
      if (el !== null) observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  const scene = SCENES[stage.step];
  const fileSpec = FILES_BY_ID[scene.fileId];
  const explain = SCENES[stage.explainStep].explain ?? {
    title: 'Start from 7 course presets',
    body: 'Open classic sorting and searching algorithms or create your own workspace files.',
  };

  const fileIndicator = useSlidingIndicator(fileTabBarRef, scene.fileId, fileTabRefs);
  const toolIndicator = useSlidingIndicator(toolTabBarRef, scene.toolTab, toolTabRefs);

  const jumpToStep = (targetStep: LandingStep) => {
    const root = scrollRootRef.current;
    const sentinel = sentinelRefs.current[targetStep];
    if (root === null || sentinel === null || sentinel === undefined) return;
    root.scrollTo({ top: sentinel.offsetTop, behavior: 'smooth' });
  };

  const openAbout = () => {
    const dialog = aboutDialogRef.current;
    if (dialog !== null && !dialog.open) dialog.showModal();
  };

  const closeAbout = () => {
    const dialog = aboutDialogRef.current;
    if (dialog !== null && dialog.open) dialog.close();
  };

  const isHero = stage.step === 0;
  const activeLineOffset =
    scene.activeLineNum !== null ? (scene.activeLineNum - 1) * CODE_LINE_HEIGHT_PX : 0;

  return (
    <div className="landing-scroll scroller" ref={scrollRootRef}>
      <header className="landing-topbar">
        <a
          href="#top"
          className="landing-brand"
          onClick={(e) => {
            e.preventDefault();
            scrollRootRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        >
          <img src="/OREN.svg" alt="" width={20} height={20} />
          <span>Oren</span>
        </a>
        <button
          type="button"
          className={`${isHero ? 'btn-secondary' : 'btn-primary'} landing-top-cta`}
          onClick={onEnterIde}
        >
          Try Oren
        </button>
      </header>

      <main className="landing-track" id="top">
        <div className="landing-sentinels" aria-hidden="true">
          {SENTINEL_STEPS.map((s, idx) => (
            <div
              key={s}
              className="landing-sentinel"
              data-sentinel-step={s}
              ref={(el) => {
                sentinelRefs.current[idx] = el;
              }}
            />
          ))}
        </div>

        <div className="landing-sticky-stage">
          <div className="landing-hero" data-step={stage.step}>
            <div className="landing-hero-logo">
              <img src="/OREN.svg" alt="Oren" width={36} height={36} />
            </div>
            <h1>Write pseudocode. See how it runs.</h1>
            <p>
              An algorithms IDE with live visualization, Big-O analysis, and side-by-side
              comparison.
            </p>
            <button
              type="button"
              className="btn-primary landing-hero-cta"
              onClick={onEnterIde}
            >
              Try Oren
            </button>
          </div>

          <section
            className="landing-ide"
            data-step={stage.step}
            data-focus={scene.focusArea}
            aria-label="Oren IDE preview"
          >
            {/* Left Rail: Explorer & Presets */}
            <aside className="landing-explorer" aria-label="Explorer preview">
              <div className="landing-pane-bar landing-explorer-bar">
                <span className="landing-explorer-heading">EXPLORER</span>
              </div>
              <div className="landing-explorer-body">
                <div className="landing-explorer-group">WORKSPACE</div>
                {EXPLORER_WORKSPACE.map((name) => (
                  <button
                    key={name}
                    type="button"
                    className="landing-explorer-row"
                    onClick={() => jumpToStep(1)}
                  >
                    {name}
                  </button>
                ))}

                <div className="landing-explorer-group">PRESETS</div>
                {EXPLORER_PRESETS.map((preset) => {
                  const isActive = preset.fileId === scene.fileId;
                  return (
                    <button
                      key={preset.name}
                      type="button"
                      className={`landing-explorer-row${isActive ? ' is-active' : ''}`}
                      onClick={() => jumpToStep(preset.targetStep)}
                    >
                      {preset.name}
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Center Column: Editor + Bottom Strip + Bare Explain Text */}
            <div className="landing-ide-center">
              <div className="landing-editor-pane">
                <div className="landing-pane-bar">
                  <div className="landing-tabs" ref={fileTabBarRef}>
                    {FILE_TAB_ORDER.map((fid) => {
                      const f = FILES_BY_ID[fid];
                      const active = fid === scene.fileId;
                      return (
                        <button
                          key={fid}
                          type="button"
                          className={`landing-file-tab${active ? ' is-active' : ''}`}
                          ref={(el) => {
                            if (el === null) fileTabRefs.current.delete(fid);
                            else fileTabRefs.current.set(fid, el);
                          }}
                          onClick={() =>
                            jumpToStep(fid === 'merge' ? 6 : fid === 'bubble' ? 7 : 2)
                          }
                        >
                          {f.name}
                        </button>
                      );
                    })}
                    <span
                      className="landing-tab-indicator"
                      aria-hidden="true"
                      style={{
                        transform: `translateX(${fileIndicator.left}px) scaleX(${fileIndicator.width})`,
                      }}
                    />
                  </div>
                  <span className="landing-run-badge">Run</span>
                </div>

                <div className="landing-code-area">
                  {scene.activeLineNum !== null && (
                    <div
                      className="landing-active-line-bar"
                      aria-hidden="true"
                      style={{ transform: `translateY(${activeLineOffset}px)` }}
                    />
                  )}

                  <div key={fileSpec.id} className="landing-code-lines">
                    {fileSpec.lines.map((line) => {
                      const isActive = line.num === scene.activeLineNum;
                      return (
                        <div
                          key={line.num}
                          className={`landing-code-line${isActive ? ' is-active' : ''}`}
                        >
                          <span className="landing-ln tabular-nums">{line.num}</span>
                          <span className="landing-code-text">
                            {isActive && scene.liveTypeLine ? (
                              <TypedCodeLine
                                tokens={line.tokens}
                                liveType
                                typingKey={`${stage.step}-${fileSpec.id}-${line.num}`}
                              />
                            ) : (
                              renderStaticTokens(line.tokens)
                            )}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div
                    className={`landing-ac${scene.showAutocomplete ? ' is-visible' : ''}`}
                    aria-hidden="true"
                  >
                    {AUTOCOMPLETE_ITEMS.map((item) => (
                      <div
                        key={item.label}
                        className={`landing-ac-row${item.selected ? ' is-selected' : ''}`}
                      >
                        <span className="landing-ac-label">{item.label}</span>
                        <span className="landing-ac-detail">{item.detail}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Compact Bottom Panel Preview (Scene 3) */}
                <div
                  className={`landing-bottom-strip${scene.showBottomStrip ? ' is-visible' : ''}`}
                  aria-hidden={!scene.showBottomStrip}
                >
                  <div className="landing-bottom-bar">
                    <span>Input</span>
                    <span>Output</span>
                    <span className="is-active">Random</span>
                    <span className="is-active">Variables</span>
                  </div>
                  <div className="landing-bottom-grid">
                    <div className="landing-bottom-gen">
                      {BOTTOM_STRIP_DISTRIBUTIONS.map((label) => (
                        <span key={label} className="landing-gen-chip">
                          {label}
                        </span>
                      ))}
                    </div>
                    <table className="flat-table landing-vars-table tabular-nums">
                      <tbody>
                        {BOTTOM_STRIP_VARS.map((v) => (
                          <tr key={v.name}>
                            <td>{v.name}</td>
                            <td>{v.value}</td>
                            <td>{v.scope}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              {/* Bare Corner Explain Text with React Bits-style FoldText */}
              <div className="landing-explain-slot">
                <FoldText as="h2" text={explain.title} delayMs={100} />
                <FoldText as="p" text={explain.body} delayMs={155} />
              </div>
            </div>

            {/* Right Tool Panel */}
            <div className="landing-ide-right">
              <div className="landing-pane-bar">
                <div className="landing-tabs" ref={toolTabBarRef}>
                  {TOOL_TABS.map((tab) => {
                    const active = tab.id === scene.toolTab;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        className={`landing-tool-tab${active ? ' is-active' : ''}`}
                        ref={(el) => {
                          if (el === null) toolTabRefs.current.delete(tab.id);
                          else toolTabRefs.current.set(tab.id, el);
                        }}
                        onClick={() => jumpToStep(TOOL_TAB_TO_STEP[tab.id])}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                  <span
                    className="landing-tab-indicator"
                    aria-hidden="true"
                    style={{
                      transform: `translateX(${toolIndicator.left}px) scaleX(${toolIndicator.width})`,
                    }}
                  />
                </div>
              </div>

              <LandingRightViews
                activeTab={scene.toolTab}
                animateViz={stage.step === 4}
                scrollDir={stage.dir}
              />
            </div>

            {/* Final CTA inside dimmed IDE shell */}
            <div className="landing-cta-overlay">
              <h2>Open the workspace.</h2>
              <button
                type="button"
                className="btn-primary landing-cta-btn"
                onClick={onEnterIde}
              >
                Try Oren
              </button>
            </div>
          </section>
        </div>
      </main>

      <footer className="landing-footer">
        <span className="landing-brand">
          <img src="/OREN.svg" alt="" width={18} height={18} />
          <span>Oren</span>
        </span>
        <div className="landing-footer-actions">
          <a
            href={GITHUB_REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-secondary landing-link-btn"
          >
            GitHub
          </a>
          <button type="button" className="btn-secondary" onClick={openAbout}>
            About
          </button>
        </div>
      </footer>

      <dialog
        ref={aboutDialogRef}
        className="landing-about-dialog"
        aria-labelledby="landing-about-title"
        onClick={(e) => {
          if (e.target === aboutDialogRef.current) closeAbout();
        }}
      >
        <div className="landing-about-header">
          <h2 id="landing-about-title">About Oren</h2>
          <button
            type="button"
            className="btn-icon"
            aria-label="Close"
            onClick={closeAbout}
          >
            <CloseIcon size={14} />
          </button>
        </div>
        <div className="landing-about-body">
          <p>Browser-based pseudocode IDE, visualizer, and Big-O analyzer.</p>
          <ul className="landing-team-list">
            {TEAM_MEMBERS.map((member) => (
              <li key={member}>{member}</li>
            ))}
          </ul>
          <div className="landing-about-actions">
            <a
              href={GITHUB_REPO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary landing-link-btn"
            >
              GitHub
            </a>
            <button type="button" className="btn-primary" onClick={closeAbout}>
              Close
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}
