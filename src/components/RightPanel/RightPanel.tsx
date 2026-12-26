import { type AnalysisResult } from '../../core/analyzer/analyzer';
import { type BenchmarkDepth } from '../../core/analyzer/datasets';
import { type OrenValue, type TraceStep } from '../../core/interpreter/types';
import { type WorkspaceFile } from '../../core/workspace/workspace';
import {
  type PlaybackSpeed,
  type StepFilterMode,
  type StepTransition,
} from '../../hooks/usePlayback';
import { AnalyzerTab } from '../Analyzer/AnalyzerTab';
import { ChartsTab } from '../Charts/ChartsTab';
import { CompareTab } from '../Compare/CompareTab';
import { type CompareSnapshot } from '../Compare/compareUtils';
import { VisualizerTab } from '../Visualizer/VisualizerTab';
import './RightPanel.css';

export type RightTabId = 'visualizer' | 'analyzer' | 'charts' | 'compare';

interface RightPanelProps {
  readonly width: number;
  readonly activeTab: RightTabId;
  readonly onChangeTab: (tab: RightTabId) => void;
  readonly filterMode: StepFilterMode;
  readonly onFilterModeChange: (mode: StepFilterMode) => void;
  readonly cursor: number;
  readonly total: number;
  readonly isPlaying: boolean;
  readonly speed: PlaybackSpeed;
  readonly onSpeedChange: (speed: PlaybackSpeed) => void;
  readonly realDurationMs: number | null;
  readonly onReset: () => void;
  readonly onStepBack: () => void;
  readonly onTogglePlay: () => void;
  readonly onStepForward: () => void;
  readonly onJumpEnd: () => void;
  readonly onSeek: (index: number) => void;
  readonly currentStep: TraceStep | null;
  readonly stepTransition: StepTransition;
  readonly initialArray: readonly OrenValue[];
  readonly depth: BenchmarkDepth;
  readonly onDepthChange: (depth: BenchmarkDepth) => void;
  readonly isAnalyzing: boolean;
  readonly analysisResult: AnalysisResult | null;
  readonly onAnalyze: () => void;
  readonly onStop: () => void;
  readonly onJumpToLine: (line: number) => void;
  readonly files: readonly WorkspaceFile[];
  readonly compareTargetA: string;
  readonly compareTargetB: string;
  readonly onCompareTargetAChange: (key: string) => void;
  readonly onCompareTargetBChange: (key: string) => void;
  readonly isComparing: boolean;
  readonly compareSnapshot: CompareSnapshot | null;
  readonly onCompare: () => void;
}

const RIGHT_TABS: readonly { readonly id: RightTabId; readonly label: string }[] = [
  { id: 'visualizer', label: 'Visualizer' },
  { id: 'analyzer', label: 'Analyzer' },
  { id: 'charts', label: 'Charts' },
  { id: 'compare', label: 'Compare' },
];

export function RightPanel(props: RightPanelProps) {
  return (
    <aside className="right-panel" style={{ width: props.width }} aria-label="Tools">
      <div className="right-panel-tabs" role="tablist" aria-label="Tool tabs">
        {RIGHT_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={props.activeTab === tab.id}
            className={`right-panel-tab${props.activeTab === tab.id ? ' is-active' : ''}`}
            onClick={() => props.onChangeTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="right-panel-body">
        <div key={props.activeTab} className="panel-view-enter panel-view-fill">
          {props.activeTab === 'visualizer' && (
            <VisualizerTab
              filterMode={props.filterMode}
              onFilterModeChange={props.onFilterModeChange}
              cursor={props.cursor}
              total={props.total}
              isPlaying={props.isPlaying}
              speed={props.speed}
              onSpeedChange={props.onSpeedChange}
              realDurationMs={props.realDurationMs}
              onReset={props.onReset}
              onStepBack={props.onStepBack}
              onTogglePlay={props.onTogglePlay}
              onStepForward={props.onStepForward}
              onJumpEnd={props.onJumpEnd}
              onSeek={props.onSeek}
              currentStep={props.currentStep}
              stepTransition={props.stepTransition}
              initialArray={props.initialArray}
            />
          )}
          {props.activeTab === 'analyzer' && (
            <AnalyzerTab
              depth={props.depth}
              onDepthChange={props.onDepthChange}
              isAnalyzing={props.isAnalyzing}
              result={props.analysisResult}
              onAnalyze={props.onAnalyze}
              onStop={props.onStop}
              onJumpToLine={props.onJumpToLine}
            />
          )}
          {props.activeTab === 'charts' && <ChartsTab result={props.analysisResult} />}
          {props.activeTab === 'compare' && (
            <CompareTab
              files={props.files}
              targetA={props.compareTargetA}
              targetB={props.compareTargetB}
              onTargetAChange={props.onCompareTargetAChange}
              onTargetBChange={props.onCompareTargetBChange}
              depth={props.depth}
              onDepthChange={props.onDepthChange}
              isComparing={props.isComparing}
              snapshot={props.compareSnapshot}
              onCompare={props.onCompare}
              onStop={props.onStop}
            />
          )}
        </div>
      </div>
    </aside>
  );
}
