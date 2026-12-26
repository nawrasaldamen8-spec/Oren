import { type AlgorithmMode } from '../../core/presets/presets';

interface InputTabProps {
  readonly arrayInput: string;
  readonly arrayError: string | null;
  readonly targetInput: string;
  readonly mode: AlgorithmMode | 'auto';
  readonly onArrayInputChange: (val: string) => void;
  readonly onTargetInputChange: (val: string) => void;
  readonly onModeChange: (mode: AlgorithmMode | 'auto') => void;
}

export function InputTab({
  arrayInput,
  arrayError,
  targetInput,
  mode,
  onArrayInputChange,
  onTargetInputChange,
  onModeChange,
}: InputTabProps) {
  return (
    <div className="panel-form-grid">
      <label className="panel-label" htmlFor="input-array-field">
        A
      </label>
      <input
        id="input-array-field"
        type="text"
        className={`field-input tabular-nums${arrayError !== null ? ' is-invalid' : ''}`}
        value={arrayInput}
        placeholder="5, 2, 9, 1, 5, 6"
        onChange={(e) => onArrayInputChange(e.target.value)}
      />
      {arrayError !== null && <div className="panel-error-text">{arrayError}</div>}

      <label className="panel-label" htmlFor="input-target-field">
        Target
      </label>
      <div className="panel-inline-row">
        <input
          id="input-target-field"
          type="number"
          className="field-input tabular-nums"
          style={{ width: 96 }}
          value={targetInput}
          placeholder="None"
          onChange={(e) => onTargetInputChange(e.target.value)}
        />

        <div className="panel-field-pair">
          <label className="panel-label" htmlFor="input-mode-select">
            Mode
          </label>
          <select
            id="input-mode-select"
            className="field-select"
            value={mode}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'auto' || val === 'sort' || val === 'search-unsorted' || val === 'search-sorted') {
                onModeChange(val);
              }
            }}
          >
            <option value="auto">Auto</option>
            <option value="sort">Sort</option>
            <option value="search-unsorted">Search: Unsorted</option>
            <option value="search-sorted">Search: Sorted</option>
          </select>
        </div>
      </div>
    </div>
  );
}
