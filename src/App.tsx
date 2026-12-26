import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { makeEmptyResult, type AnalysisResult } from './core/analyzer/analyzer';
import { type BenchmarkDepth } from './core/analyzer/datasets';
import { type ExecutionError, type OrenValue, type TraceStep } from './core/interpreter/types';
import { getPresetById, type AlgorithmMode } from './core/presets/presets';
import {
  closeTab,
  createFile,
  deleteFile,
  deserializeWorkspace,
  duplicateFile,
  getTabMeta,
  openTab,
  renameFile,
  sameTab,
  serializeWorkspace,
  updateActiveContent,
  type OpenTab,
  type WorkspaceState,
} from './core/workspace/workspace';
import {
  encodePresetTarget,
  resolveCompareTarget,
  type CompareSnapshot,
} from './components/Compare/compareUtils';
import { BottomPanel, type BottomTabId } from './components/BottomPanel/BottomPanel';
import { CodeMirrorEditor, type JumpRequest } from './components/Editor/CodeMirrorEditor';
import { EditorTabs } from './components/Editor/EditorTabs';
import { ResizeHandle } from './components/Layout/ResizeHandle';
import { SyntaxGuideModal } from './components/Layout/SyntaxGuideModal';
import { TopBar } from './components/Layout/TopBar';
import { RightPanel, type RightTabId } from './components/RightPanel/RightPanel';
import { FileExplorer } from './components/Sidebar/FileExplorer';
import { useEngineWorker } from './hooks/useEngineWorker';
import { usePersistedState } from './hooks/usePersistedState';
import { usePlayback } from './hooks/usePlayback';

const WORKSPACE_STORAGE_KEY = 'oren.workspace.v1';
const MIN_LEFT_WIDTH = 160;
const MIN_RIGHT_WIDTH = 260;
const MIN_CENTER_WIDTH = 320;
const MIN_BOTTOM_HEIGHT = 130;
const MIN_EDITOR_HEIGHT = 180;

function parseArrayInput(raw: string): { readonly values: number[]; readonly error: string | null } {
  const trimmed = raw.trim();
  if (trimmed.length === 0) return { values: [], error: null };
  const parts = trimmed.split(/[\s,]+/).filter(Boolean);
  const values: number[] = [];
  for (const part of parts) {
    const num = Number(part);
    if (!Number.isFinite(num)) {
      return { values: [], error: `Invalid number '${part}'` };
    }
    values.push(num);
  }
  return { values, error: null };
}

export function App() {
  const [workspace, setWorkspace] = usePersistedState<WorkspaceState>(
    WORKSPACE_STORAGE_KEY,
    deserializeWorkspace,
    serializeWorkspace,
  );
  const [showLeft, setShowLeft] = useState(true);
  const [showBottom, setShowBottom] = useState(true);
  const [showRight, setShowRight] = useState(true);
  const [syntaxOpen, setSyntaxOpen] = useState(false);

  const [leftWidth, setLeftWidth] = useState(210);
  const [rightWidth, setRightWidth] = useState(440);
  const [bottomHeight, setBottomHeight] = useState(175);

  const centerRef = useRef<HTMLDivElement>(null);
  const dragStartRef = useRef(0);

  const [bottomTab, setBottomTab] = useState<BottomTabId>('input');
  const [rightTab, setRightTab] = useState<RightTabId>('visualizer');

  const [arrayInput, setArrayInput] = useState('5, 2, 9, 1, 5, 6');
  const [targetInput, setTargetInput] = useState('23');
  const [mode, setMode] = useState<AlgorithmMode | 'auto'>('auto');
  const [depth, setDepth] = useState<BenchmarkDepth>('standard');

  const [steps, setSteps] = useState<readonly TraceStep[]>([]);
  const [realDurationMs, setRealDurationMs] = useState<number | null>(null);
  const [prints, setPrints] = useState<readonly string[]>([]);
  const [returnValue, setReturnValue] = useState<OrenValue>(null);
  const [hasRun, setHasRun] = useState(false);
  const [runError, setRunError] = useState<ExecutionError | undefined>(undefined);
  const [analysisResult, setAnalysisResult] = useState<AnalysisResult | null>(null);
  const [compareTargetA, setCompareTargetA] = useState<string>(() => encodePresetTarget('bubble-sort'));
  const [compareTargetB, setCompareTargetB] = useState<string>(() => encodePresetTarget('merge-sort'));
  const [compareSnapshot, setCompareSnapshot] = useState<CompareSnapshot | null>(null);
  const [jumpRequest, setJumpRequest] = useState<JumpRequest | null>(null);

  const [editorSessionKey, setEditorSessionKey] = useState(0);

  const worker = useEngineWorker();
  const playback = usePlayback(steps, realDurationMs);

  const activeMeta = useMemo(() => getTabMeta(workspace, workspace.activeTab), [workspace]);
  const parsedArray = useMemo(() => parseArrayInput(arrayInput), [arrayInput]);
  const docKey = `session:${editorSessionKey}`;

  const clampWidths = useCallback(
    (nextLeft: number, nextRight: number) => {
      const vw = window.innerWidth;
      const maxLeft = Math.min(300, Math.floor(vw * 0.25));
      const maxRight = Math.floor(vw * 0.55);
      const clampedLeft = Math.max(MIN_LEFT_WIDTH, Math.min(maxLeft, nextLeft));
      const availableForRight = Math.max(
        MIN_RIGHT_WIDTH,
        Math.min(maxRight, vw - (showLeft ? clampedLeft : 0) - MIN_CENTER_WIDTH),
      );
      const clampedRight = Math.max(MIN_RIGHT_WIDTH, Math.min(availableForRight, nextRight));
      return { clampedLeft, clampedRight };
    },
    [showLeft],
  );

  useEffect(() => {
    const onResize = () => {
      const { clampedLeft, clampedRight } = clampWidths(leftWidth, rightWidth);
      setLeftWidth(clampedLeft);
      setRightWidth(clampedRight);
      const centerH = centerRef.current?.clientHeight ?? window.innerHeight - 36;
      const maxBottom = Math.min(Math.floor(centerH * 0.55), Math.max(MIN_BOTTOM_HEIGHT, centerH - MIN_EDITOR_HEIGHT));
      setBottomHeight((prev) => Math.max(MIN_BOTTOM_HEIGHT, Math.min(maxBottom, prev)));
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [leftWidth, rightWidth, clampWidths]);

  const handleSelectTab = useCallback(
    (tab: OpenTab) => {
      if (tab.kind === 'preset') {
        const preset = getPresetById(tab.id);
        if (preset !== undefined) {
          setArrayInput(preset.defaultArray.join(', '));
          if (preset.defaultTarget !== undefined) setTargetInput(String(preset.defaultTarget));
          setMode(preset.defaultMode);
        }
      }
      setWorkspace((prev) => openTab(prev, tab));
      if (!sameTab(workspace.activeTab, tab)) {
        setEditorSessionKey((prev) => prev + 1);
      }
    },
    [setWorkspace, workspace.activeTab],
  );

  const handleCreateFile = useCallback(() => {
    setWorkspace((prev) => createFile(prev));
    setEditorSessionKey((prev) => prev + 1);
  }, [setWorkspace]);

  const handleDuplicateFile = useCallback(
    (id: string) => {
      setWorkspace((prev) => duplicateFile(prev, id));
      setEditorSessionKey((prev) => prev + 1);
    },
    [setWorkspace],
  );

  const handleCloseTab = useCallback(
    (tab: OpenTab) => {
      setWorkspace((prev) => closeTab(prev, tab));
      if (sameTab(workspace.activeTab, tab)) {
        setEditorSessionKey((prev) => prev + 1);
      }
    },
    [setWorkspace, workspace.activeTab],
  );

  const handleDeleteFile = useCallback(
    (id: string) => {
      setWorkspace((prev) => deleteFile(prev, id));
      if (sameTab(workspace.activeTab, { kind: 'file', id })) {
        setEditorSessionKey((prev) => prev + 1);
      }
    },
    [setWorkspace, workspace.activeTab],
  );

  const handleEditorChange = useCallback(
    (nextValue: string) => {
      setWorkspace((prev) => updateActiveContent(prev, nextValue));
      setRunError((prev) => (prev === undefined ? prev : undefined));
    },
    [setWorkspace],
  );

  const handleJumpToLine = useCallback((line: number) => {
    setJumpRequest((prev) => ({ line, token: (prev?.token ?? 0) + 1 }));
  }, []);

  const handleRun = useCallback(async () => {
    if (activeMeta === null) return;
    if (parsedArray.error !== null) {
      setShowBottom(true);
      setBottomTab('input');
      return;
    }

    const trimmedTarget = targetInput.trim();
    const targetVal = trimmedTarget.length > 0 && Number.isFinite(Number(trimmedTarget))
      ? Number(trimmedTarget)
      : undefined;

    try {
      const payload = await worker.runTrace(activeMeta.code, parsedArray.values, targetVal);
      if (payload === null) return;

      const res = payload.result;
      setHasRun(true);
      setPrints(res.prints);
      setReturnValue(res.returnValue);
      setRunError(res.error);
      setSteps(res.steps ?? []);
      setRealDurationMs(payload.realDurationMs);

      if (res.error !== undefined || res.prints.length > 0) {
        setShowBottom(true);
        setBottomTab('output');
      }
      setShowRight(true);
      setRightTab('visualizer');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Execution failed';
      setHasRun(true);
      setPrints([]);
      setReturnValue(null);
      setSteps([]);
      setRealDurationMs(null);
      setRunError({ message, line: 1, code: 'runtime' });
      setShowBottom(true);
      setBottomTab('output');
    }
  }, [activeMeta, parsedArray, targetInput, worker]);

  const handleAnalyze = useCallback(async () => {
    if (activeMeta === null) return;
    try {
      const res = await worker.runAnalyze(activeMeta.code, mode, depth);
      if (res === null) return;
      setAnalysisResult(res);
      setShowRight(true);
      setRightTab('analyzer');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Analysis failed';
      const fallbackMode: AlgorithmMode = mode === 'auto' ? 'sort' : mode;
      setAnalysisResult(makeEmptyResult(fallbackMode, depth, { message, line: 1, code: 'runtime' }));
      setShowRight(true);
      setRightTab('analyzer');
    }
  }, [activeMeta, mode, depth, worker]);

  const handleCompare = useCallback(async () => {
    const a = resolveCompareTarget(compareTargetA, workspace.files);
    const b = resolveCompareTarget(compareTargetB, workspace.files);
    if (a === null || b === null) return;
    try {
      const payload = await worker.runCompare(a.code, a.mode, b.code, b.mode, depth);
      if (payload === null) return;
      setCompareSnapshot({ nameA: a.name, nameB: b.name, payload });
      setShowRight(true);
      setRightTab('compare');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Comparison failed';
      setCompareSnapshot({
        nameA: a.name,
        nameB: b.name,
        payload: {
          resultA: makeEmptyResult('sort', depth, { message, line: 1, code: 'runtime' }),
          resultB: null,
        },
      });
      setShowRight(true);
      setRightTab('compare');
    }
  }, [compareTargetA, compareTargetB, workspace.files, depth, worker]);

  return (
    <div className="ide-shell">
      <TopBar
        files={workspace.files}
        showLeft={showLeft}
        showBottom={showBottom}
        showRight={showRight}
        onToggleLeft={() => setShowLeft((prev) => !prev)}
        onToggleBottom={() => setShowBottom((prev) => !prev)}
        onToggleRight={() => setShowRight((prev) => !prev)}
        onOpenSyntaxGuide={() => setSyntaxOpen(true)}
        onSelectTab={handleSelectTab}
      />

      <div className="ide-body">
        {showLeft && (
          <>
            <FileExplorer
              width={leftWidth}
              files={workspace.files}
              activeTab={workspace.activeTab}
              onSelectTab={handleSelectTab}
              onCreateFile={handleCreateFile}
              onRenameFile={(id, name) => setWorkspace((prev) => renameFile(prev, id, name))}
              onDuplicateFile={handleDuplicateFile}
              onDeleteFile={handleDeleteFile}
            />
            <ResizeHandle
              orientation="col"
              ariaLabel="Resize explorer"
              onDragStart={() => {
                dragStartRef.current = leftWidth;
              }}
              onDragDelta={(delta) => {
                const maxLeft = Math.min(300, Math.floor(window.innerWidth * 0.25));
                const next = Math.max(MIN_LEFT_WIDTH, Math.min(maxLeft, dragStartRef.current + delta));
                setLeftWidth(next);
              }}
            />
          </>
        )}

        <main ref={centerRef} className="ide-center">
          <EditorTabs
            workspace={workspace}
            isRunning={worker.runningTask === 'trace'}
            onSelectTab={handleSelectTab}
            onCloseTab={handleCloseTab}
            onCreateFile={handleCreateFile}
            onRun={() => void handleRun()}
            onStop={worker.cancel}
          />

          <div className="editor-pane">
            {activeMeta === null ? (
              <div className="empty-state">Select a file.</div>
            ) : (
              <CodeMirrorEditor
                docKey={docKey}
                value={activeMeta.code}
                activeLine={playback.currentStep?.line ?? null}
                errorLine={runError?.line ?? null}
                jumpRequest={jumpRequest}
                onChange={handleEditorChange}
              />
            )}
          </div>

          {showBottom && (
            <>
              <ResizeHandle
                orientation="row"
                ariaLabel="Resize bottom panel"
                onDragStart={() => {
                  dragStartRef.current = bottomHeight;
                }}
                onDragDelta={(delta) => {
                  const centerH = centerRef.current?.clientHeight ?? window.innerHeight - 36;
                  const maxBottom = Math.min(
                    Math.floor(centerH * 0.55),
                    Math.max(MIN_BOTTOM_HEIGHT, centerH - MIN_EDITOR_HEIGHT),
                  );
                  const next = Math.max(MIN_BOTTOM_HEIGHT, Math.min(maxBottom, dragStartRef.current - delta));
                  setBottomHeight(next);
                }}
              />
              <BottomPanel
                height={bottomHeight}
                activeTab={bottomTab}
                onChangeTab={setBottomTab}
                arrayInput={arrayInput}
                arrayError={parsedArray.error}
                targetInput={targetInput}
                mode={mode}
                onArrayInputChange={setArrayInput}
                onTargetInputChange={setTargetInput}
                onModeChange={setMode}
                onApplyGeneratedArray={(arr) => {
                  setArrayInput(arr.join(', '));
                  setBottomTab('input');
                }}
                prints={prints}
                returnValue={returnValue}
                hasRun={hasRun}
                error={runError}
                onClearOutput={() => {
                  setPrints([]);
                  setReturnValue(null);
                  setRunError(undefined);
                  setHasRun(false);
                  setRealDurationMs(null);
                }}
                onJumpToLine={handleJumpToLine}
                currentStep={playback.currentStep}
              />
            </>
          )}
        </main>

        {showRight && (
          <>
            <ResizeHandle
              orientation="col"
              ariaLabel="Resize tools panel"
              onDragStart={() => {
                dragStartRef.current = rightWidth;
              }}
              onDragDelta={(delta) => {
                const vw = window.innerWidth;
                const maxRight = Math.min(
                  Math.floor(vw * 0.55),
                  vw - (showLeft ? leftWidth : 0) - MIN_CENTER_WIDTH,
                );
                const next = Math.max(
                  MIN_RIGHT_WIDTH,
                  Math.min(Math.max(MIN_RIGHT_WIDTH, maxRight), dragStartRef.current - delta),
                );
                setRightWidth(next);
              }}
            />
            <RightPanel
              width={rightWidth}
              activeTab={rightTab}
              onChangeTab={setRightTab}
              filterMode={playback.filterMode}
              onFilterModeChange={playback.setFilterMode}
              cursor={playback.cursor}
              total={playback.total}
              isPlaying={playback.isPlaying}
              speed={playback.speed}
              onSpeedChange={playback.setSpeed}
              realDurationMs={realDurationMs}
              onReset={playback.reset}
              onStepBack={playback.stepBack}
              onTogglePlay={playback.togglePlay}
              onStepForward={playback.stepForward}
              onJumpEnd={playback.jumpEnd}
              onSeek={playback.seek}
              currentStep={playback.currentStep}
              stepTransition={playback.stepTransition}
              initialArray={playback.initialArray}
              depth={depth}
              onDepthChange={setDepth}
              isAnalyzing={worker.runningTask === 'analyze'}
              analysisResult={analysisResult}
              onAnalyze={() => void handleAnalyze()}
              onStop={worker.cancel}
              onJumpToLine={handleJumpToLine}
              files={workspace.files}
              compareTargetA={compareTargetA}
              compareTargetB={compareTargetB}
              onCompareTargetAChange={setCompareTargetA}
              onCompareTargetBChange={setCompareTargetB}
              isComparing={worker.runningTask === 'compare'}
              compareSnapshot={compareSnapshot}
              onCompare={() => void handleCompare()}
            />
          </>
        )}
      </div>

      <SyntaxGuideModal open={syntaxOpen} onClose={() => setSyntaxOpen(false)} />
    </div>
  );
}
