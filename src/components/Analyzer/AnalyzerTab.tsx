import { type AnalysisResult } from '../../core/analyzer/analyzer';
import { type BenchmarkDepth } from '../../core/analyzer/datasets';
import { type AlgorithmMode } from '../../core/presets/presets';
import { StopIcon } from '../Layout/Icons';
import './Analyzer.css';

interface AnalyzerTabProps {
  readonly depth: BenchmarkDepth;
  readonly onDepthChange: (depth: BenchmarkDepth) => void;
  readonly isAnalyzing: boolean;
  readonly result: AnalysisResult | null;
  readonly onAnalyze: () => void;
  readonly onStop: () => void;
  readonly onJumpToLine: (line: number) => void;
}

const DEPTH_OPTIONS: readonly { readonly id: BenchmarkDepth; readonly label: string }[] = [
  { id: 'fast', label: 'Fast' },
  { id: 'standard', label: 'Standard' },
  { id: 'deep', label: 'Deep' },
];

function formatModeLabel(mode: AlgorithmMode): string {
  if (mode === 'sort') return 'Sort';
  if (mode === 'search-sorted') return 'Search: Sorted';
  return 'Search: Unsorted';
}

export function AnalyzerTab({
  depth,
  onDepthChange,
  isAnalyzing,
  result,
  onAnalyze,
  onStop,
  onJumpToLine,
}: AnalyzerTabProps) {
  return (
    <div className="analyzer-tab">
      <div className="analyzer-toolbar">
        {isAnalyzing ? (
          <button type="button" className="btn-secondary" onClick={onStop}>
            <StopIcon />
            <span>Stop</span>
          </button>
        ) : (
          <button type="button" className="btn-primary" onClick={onAnalyze}>
            Analyze
          </button>
        )}

        <div className="segmented" role="group" aria-label="Benchmark depth">
          {DEPTH_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              className={depth === opt.id ? 'is-active' : ''}
              onClick={() => onDepthChange(opt.id)}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {result !== null && result.error === undefined && (
          <span className="analyzer-mode">{formatModeLabel(result.resolvedMode)}</span>
        )}
      </div>

      <div className={`analyzer-body scroller${isAnalyzing && result !== null ? ' is-stale' : ''}`}>
        {result === null && !isAnalyzing && (
          <div className="empty-state">Run Analyze to measure complexity.</div>
        )}

        {isAnalyzing && result === null && (
          <div className="empty-state">Analyzing...</div>
        )}

        {result !== null && result.error !== undefined && (
          <button
            type="button"
            className="output-error-btn"
            style={{ width: '100%' }}
            onClick={() => onJumpToLine(result.error?.line ?? 1)}
          >
            {result.error.message}
          </button>
        )}

        {result !== null && result.error === undefined && (
          <>
            <div className="analyzer-summary">
              {([
                ['Best', result.summary.best],
                ['Avg', result.summary.average],
                ['Worst', result.summary.worst],
              ] as const).map(([label, summary]) => (
                <div
                  key={label}
                  className="summary-cell"
                  title={
                    summary.bigO !== null
                      ? `R² = ${summary.rSquared.toFixed(4)} (${summary.validPoints} pts)`
                      : 'Insufficient uncapped data'
                  }
                >
                  <div className="summary-top">
                    <span className="summary-label">{label}</span>
                    <span className="summary-dist">{summary.distribution}</span>
                  </div>
                  <div className="summary-bigo">{summary.bigO ?? 'N/A'}</div>
                </div>
              ))}
            </div>

            <div className="analyzer-table-wrap scroller">
              <table className="flat-table analyzer-table tabular-nums">
                <thead>
                  <tr>
                    <th>n</th>
                    <th>Best</th>
                    <th>Avg</th>
                    <th>Worst</th>
                    <th>Cmps</th>
                    <th>Writes</th>
                    <th>ms</th>
                  </tr>
                </thead>
                <tbody>
                  {result.rows.map((row) => (
                    <tr key={row.n}>
                      <td>{row.n}</td>
                      <td>{row.best.capped ? 'cap' : row.best.ops.toLocaleString()}</td>
                      <td>{row.average.capped ? 'cap' : row.average.ops.toLocaleString()}</td>
                      <td>{row.worst.capped ? 'cap' : row.worst.ops.toLocaleString()}</td>
                      <td>{row.average.capped ? 'cap' : row.average.comparisons.toLocaleString()}</td>
                      <td>{row.average.capped ? 'cap' : row.average.writes.toLocaleString()}</td>
                      <td>{row.average.capped ? 'cap' : row.average.durationMs.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
