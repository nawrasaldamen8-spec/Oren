import { useRef, useState } from 'react';
import {
  generateNearlySortedArray,
  generateRandomArray,
  generateReversedArray,
  generateSortedArray,
} from '../../core/analyzer/datasets';

const MAX_RANDOM_SIZE = 100;

interface RandomTabProps {
  readonly onGenerate: (arr: readonly number[]) => void;
}

export function RandomTab({ onGenerate }: RandomTabProps) {
  const [size, setSize] = useState(10);
  const [min, setMin] = useState(1);
  const [max, setMax] = useState(99);
  const seedRef = useRef(100);

  const safeSize = () => Math.max(1, Math.min(MAX_RANDOM_SIZE, Math.round(size) || 10));
  const safeBounds = () => ({
    lo: Number.isFinite(min) && Number.isFinite(max) ? Math.min(min, max) : 1,
    hi: Number.isFinite(min) && Number.isFinite(max) ? Math.max(min, max) : 99,
  });
  const nextSeed = () => {
    seedRef.current += 37;
    return seedRef.current;
  };
  const invalidRange = min > max;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="panel-inline-row">
        <div className="panel-field-pair">
          <label className="panel-label" htmlFor="gen-size">
            Size
          </label>
          <input
            id="gen-size"
            type="number"
            min={1}
            max={MAX_RANDOM_SIZE}
            className="field-input tabular-nums"
            style={{ width: 64 }}
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
          />
        </div>
        <div className="panel-field-pair">
          <label className="panel-label" htmlFor="gen-min">
            Min
          </label>
          <input
            id="gen-min"
            type="number"
            className={`field-input tabular-nums${invalidRange ? ' is-invalid' : ''}`}
            style={{ width: 64 }}
            value={min}
            onChange={(e) => setMin(Number(e.target.value))}
          />
        </div>
        <div className="panel-field-pair">
          <label className="panel-label" htmlFor="gen-max">
            Max
          </label>
          <input
            id="gen-max"
            type="number"
            className={`field-input tabular-nums${invalidRange ? ' is-invalid' : ''}`}
            style={{ width: 64 }}
            value={max}
            onChange={(e) => setMax(Number(e.target.value))}
          />
        </div>
      </div>

      <div className="panel-inline-row">
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            const { lo, hi } = safeBounds();
            onGenerate(generateRandomArray(safeSize(), nextSeed(), lo, hi));
          }}
        >
          Random
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            const { lo, hi } = safeBounds();
            onGenerate(generateSortedArray(safeSize(), lo, hi));
          }}
        >
          Sorted
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            const { lo, hi } = safeBounds();
            onGenerate(generateReversedArray(safeSize(), lo, hi));
          }}
        >
          Reversed
        </button>
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            const { lo, hi } = safeBounds();
            onGenerate(generateNearlySortedArray(safeSize(), nextSeed(), lo, hi));
          }}
        >
          Nearly Sorted
        </button>
      </div>
    </div>
  );
}
