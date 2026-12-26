import {
  EndIcon,
  PauseIcon,
  PlayIcon,
  ResetIcon,
  StepBackIcon,
  StepForwardIcon,
} from '../Layout/Icons';
import { type PlaybackSpeed, type StepFilterMode } from '../../hooks/usePlayback';
import { type TraceStep } from '../../core/interpreter/types';

export type VisualizerViewMode = 'bars' | 'boxes';

interface PlaybackControlsProps {
  readonly viewMode: VisualizerViewMode;
  readonly onViewModeChange: (mode: VisualizerViewMode) => void;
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
}

const SPEED_OPTIONS: readonly PlaybackSpeed[] = [0.25, 0.5, 1, 2, 4, 8, 'real'];

function parsePlaybackSpeed(raw: string): PlaybackSpeed {
  if (raw === 'real') return 'real';
  const num = Number(raw);
  if (num === 0.25 || num === 0.5 || num === 1 || num === 2 || num === 4 || num === 8) {
    return num;
  }
  return 1;
}

function formatRealDuration(ms: number): string {
  return ms < 0.01 ? '< 0.01 ms' : `${ms.toFixed(2)} ms`;
}

export function PlaybackControls(props: PlaybackControlsProps) {
  const hasSteps = props.total > 0;
  const displayStep = hasSteps ? props.cursor + 1 : 0;

  return (
    <div className="viz-controls">
      <div className="viz-controls-top">
        <div className="viz-toggles">
          <div className="segmented" role="group" aria-label="View mode">
            <button
              type="button"
              className={props.viewMode === 'bars' ? 'is-active' : ''}
              onClick={() => props.onViewModeChange('bars')}
            >
              Bars
            </button>
            <button
              type="button"
              className={props.viewMode === 'boxes' ? 'is-active' : ''}
              onClick={() => props.onViewModeChange('boxes')}
            >
              Boxes
            </button>
          </div>

          <div className="segmented" role="group" aria-label="Step filter">
            <button
              type="button"
              className={props.filterMode === 'all' ? 'is-active' : ''}
              onClick={() => props.onFilterModeChange('all')}
            >
              All
            </button>
            <button
              type="button"
              className={props.filterMode === 'array' ? 'is-active' : ''}
              onClick={() => props.onFilterModeChange('array')}
            >
              Array
            </button>
          </div>
        </div>

        <div className="viz-legend">
          <span><i className="swatch is-compare" />Compare</span>
          <span><i className="swatch is-swap" />Swap</span>
          <span><i className="swatch is-sorted" />Sorted</span>
        </div>
      </div>

      <div className="viz-transport">
        <button type="button" className="btn-secondary viz-transport-btn" onClick={props.onReset} disabled={!hasSteps} title="Reset" aria-label="Reset">
          <ResetIcon />
        </button>
        <button type="button" className="btn-secondary viz-transport-btn" onClick={props.onStepBack} disabled={!hasSteps || props.cursor === 0} title="Back" aria-label="Back">
          <StepBackIcon />
        </button>
        <button type="button" className="btn-primary viz-transport-btn" onClick={props.onTogglePlay} disabled={!hasSteps} title={props.isPlaying ? 'Pause' : 'Play'} aria-label={props.isPlaying ? 'Pause' : 'Play'}>
          {props.isPlaying ? <PauseIcon /> : <PlayIcon />}
        </button>
        <button type="button" className="btn-secondary viz-transport-btn" onClick={props.onStepForward} disabled={!hasSteps || props.cursor >= props.total - 1} title="Step" aria-label="Step">
          <StepForwardIcon />
        </button>
        <button type="button" className="btn-secondary viz-transport-btn" onClick={props.onJumpEnd} disabled={!hasSteps || props.cursor >= props.total - 1} title="End" aria-label="End">
          <EndIcon />
        </button>

        <select
          id="viz-speed"
          name="viz-speed"
          className="field-select viz-speed tabular-nums"
          aria-label="Speed"
          value={props.speed}
          onChange={(e) => props.onSpeedChange(parsePlaybackSpeed(e.target.value))}
        >
          {SPEED_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {s === 'real' ? 'Real' : `${s}x`}
            </option>
          ))}
        </select>
      </div>

      <div className="viz-scrubber-row">
        <input
          id="viz-scrubber"
          name="viz-scrubber"
          type="range"
          min={0}
          max={Math.max(0, props.total - 1)}
          value={props.cursor}
          disabled={!hasSteps}
          aria-label="Step scrubber"
          onChange={(e) => props.onSeek(Number(e.target.value))}
        />
        <span className="viz-counter tabular-nums">
          {props.speed === 'real' && props.realDurationMs !== null && hasSteps
            ? `${formatRealDuration(props.realDurationMs)} · ${displayStep} / ${props.total}`
            : `${displayStep} / ${props.total}`}
        </span>
      </div>

      {props.currentStep !== null && (
        <div className="viz-narration" title={props.currentStep.message}>
          {props.currentStep.message}
        </div>
      )}
    </div>
  );
}
