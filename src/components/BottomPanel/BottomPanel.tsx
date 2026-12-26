import { type ExecutionError, type OrenValue, type TraceStep } from '../../core/interpreter/types';
import { type AlgorithmMode } from '../../core/presets/presets';
import { InputTab } from './InputTab';
import { OutputTab } from './OutputTab';
import { RandomTab } from './RandomTab';
import { VariablesTab } from './VariablesTab';
import './BottomPanel.css';

export type BottomTabId = 'input' | 'output' | 'random' | 'variables';

interface BottomPanelProps {
  readonly height: number;
  readonly activeTab: BottomTabId;
  readonly onChangeTab: (tab: BottomTabId) => void;
  readonly arrayInput: string;
  readonly arrayError: string | null;
  readonly targetInput: string;
  readonly mode: AlgorithmMode | 'auto';
  readonly onArrayInputChange: (val: string) => void;
  readonly onTargetInputChange: (val: string) => void;
  readonly onModeChange: (mode: AlgorithmMode | 'auto') => void;
  readonly onApplyGeneratedArray: (arr: readonly number[]) => void;
  readonly prints: readonly string[];
  readonly returnValue: OrenValue;
  readonly hasRun: boolean;
  readonly error: ExecutionError | undefined;
  readonly onClearOutput: () => void;
  readonly onJumpToLine: (line: number) => void;
  readonly currentStep: TraceStep | null;
}

const BOTTOM_TABS: readonly { readonly id: BottomTabId; readonly label: string }[] = [
  { id: 'input', label: 'Input' },
  { id: 'output', label: 'Output' },
  { id: 'random', label: 'Random' },
  { id: 'variables', label: 'Variables' },
];

export function BottomPanel(props: BottomPanelProps) {
  return (
    <section className="bottom-panel-wrap" style={{ height: props.height }} aria-label="Bottom panel">
      <div className="bottom-panel-card">
        <div className="bottom-panel-tabs" role="tablist" aria-label="Panel tabs">
          {BOTTOM_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={props.activeTab === tab.id}
              className={`bottom-panel-tab${props.activeTab === tab.id ? ' is-active' : ''}`}
              onClick={() => props.onChangeTab(tab.id)}
            >
              {tab.label}
              {tab.id === 'output' && props.error !== undefined && (
                <span className="bottom-panel-dot" aria-label="Has error" />
              )}
            </button>
          ))}
        </div>

        <div className="bottom-panel-body scroller">
          <div key={props.activeTab} className="panel-view-enter">
            {props.activeTab === 'input' && (
              <InputTab
                arrayInput={props.arrayInput}
                arrayError={props.arrayError}
                targetInput={props.targetInput}
                mode={props.mode}
                onArrayInputChange={props.onArrayInputChange}
                onTargetInputChange={props.onTargetInputChange}
                onModeChange={props.onModeChange}
              />
            )}
            {props.activeTab === 'output' && (
              <OutputTab
                prints={props.prints}
                returnValue={props.returnValue}
                hasRun={props.hasRun}
                error={props.error}
                onClear={props.onClearOutput}
                onJumpToLine={props.onJumpToLine}
              />
            )}
            {props.activeTab === 'random' && (
              <RandomTab onGenerate={props.onApplyGeneratedArray} />
            )}
            {props.activeTab === 'variables' && (
              <VariablesTab step={props.currentStep} />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
