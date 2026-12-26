import { useMemo, useState, type CSSProperties } from 'react';
import { type OrenValue, type TraceStep } from '../../core/interpreter/types';
import {
  type PlaybackSpeed,
  type StepFilterMode,
  type StepTransition,
} from '../../hooks/usePlayback';
import { BarsView } from './BarsView';
import { BoxesView } from './BoxesView';
import { PlaybackControls, type VisualizerViewMode } from './PlaybackControls';
import { computeMotionDurationMs, computeStepMotion } from './visualizerMotion';
import './Visualizer.css';

type VizStyle = CSSProperties & { readonly '--viz-dur': string };

interface VisualizerTabProps {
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
}

export function VisualizerTab(props: VisualizerTabProps) {
  const [viewMode, setViewMode] = useState<VisualizerViewMode>('bars');
  const motionDurationMs = computeMotionDurationMs(props.speed, props.isPlaying);
  const colorDurMs =
    props.speed === 'real' ? 0 : Math.min(180, Math.max(36, Math.round(motionDurationMs * 0.6)));
  const vizStyle: VizStyle = { '--viz-dur': `${colorDurMs}ms` };

  const stepMotion = useMemo(
    () =>
      props.currentStep === null
        ? { kind: 'none' as const }
        : computeStepMotion(
            props.stepTransition.prevStep,
            props.currentStep,
            props.stepTransition.direction,
          ),
    [props.currentStep, props.stepTransition],
  );

  return (
    <div className="viz-tab" style={vizStyle}>
      <PlaybackControls
        viewMode={viewMode}
        onViewModeChange={setViewMode}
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
      />

      <div className="viz-stage-wrap">
        {props.currentStep === null ? (
          <div className="empty-state">Run code to visualize.</div>
        ) : viewMode === 'bars' ? (
          <BarsView
            step={props.currentStep}
            initialArray={props.initialArray}
            motion={stepMotion}
            motionDurationMs={motionDurationMs}
            cursor={props.cursor}
          />
        ) : (
          <BoxesView
            step={props.currentStep}
            motion={stepMotion}
            motionDurationMs={motionDurationMs}
            direction={props.stepTransition.direction}
            cursor={props.cursor}
          />
        )}
      </div>
    </div>
  );
}
