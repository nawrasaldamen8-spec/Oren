import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { type AnalysisResult } from '../../core/analyzer/analyzer';
import { type BenchmarkDepth } from '../../core/analyzer/datasets';
import { PRESETS } from '../../core/presets/presets';
import { type WorkspaceFile } from '../../core/workspace/workspace';
import { StopIcon } from '../Layout/Icons';
import {
  buildCompareChartData,
  buildCompareRows,
  encodeFileTarget,
  encodePresetTarget,
  formatCategoryLabel,
  formatDurationMs,
  formatMetricCell,
  pickLargestUncapped,
  resolveCompareTarget,
  type CompareCaseKey,
  type CompareMetric,
  type CompareScale,
  type CompareSnapshot,
} from './compareUtils';
import './Compare.css';

interface CompareTabProps {
  readonly files: readonly WorkspaceFile[];
  readonly targetA: string;
  readonly targetB: string;
  readonly onTargetAChange: (key: string) => void;
  readonly onTargetBChange: (key: string) => void;
  readonly depth: BenchmarkDepth;
  readonly onDepthChange: (depth: BenchmarkDepth) => void;
  readonly isComparing: boolean;
  readonly snapshot: CompareSnapshot | null;
  readonly onCompare: () => void;
  readonly onStop: () => void;
}

const COLOR_A = '#d97757';
const COLOR_B = '#7ea3cc';

const DEPTH_OPTIONS: readonly { readonly id: BenchmarkDepth; readonly label: string }[] = [
  { id: 'fast', label: 'Fast' },
  { id: 'standard', label: 'Standard' },
  { id: 'deep', label: 'Deep' },
];

const CASE_OPTIONS: readonly { readonly id: CompareCaseKey; readonly label: string }[] = [
  { id: 'best', label: 'Best' },
  { id: 'average', label: 'Avg' },
  { id: 'worst', label: 'Worst' },
];

const TOOLTIP_STYLE = {
  backgroundColor: '#252526',
  border: '1px solid #374151',
  borderRadius: '4px',
  boxShadow: 'none',
  fontSize: '11px',
  color: '#e8ebed',
};

const TOOLTIP_LABEL_STYLE = { color: '#cccccc', marginBottom: '2px' };

function renderTargetOptions(files: readonly WorkspaceFile[]) {
  return (
    <>
      {files.length > 0 && (
        <optgroup label="Workspace">
          {files.map((file) => (
            <option key={file.id} value={encodeFileTarget(file.id)}>
              {file.name}
            </option>
          ))}
        </optgroup>
      )}
      <optgroup label="Presets">
        {PRESETS.map((preset) => (
          <option key={preset.id} value={encodePresetTarget(preset.id)}>
            {preset.fileName}
          </option>
        ))}
      </optgroup>
    </>
  );
}

interface SummaryCardProps {
  readonly name: string;
  readonly variant: 'a' | 'b';
  readonly result: AnalysisResult;
  readonly caseKey: CompareCaseKey;
}

function CompareSummaryCard({ name, variant, result, caseKey }: SummaryCardProps) {
  const summary = result.summary[caseKey];
  const largest = pickLargestUncapped(result, caseKey);

  return (
    <div
      className={`compare-summary-card is-${variant}`}
      title={
        summary.bigO !== null
          ? `R² = ${summary.rSquared.toFixed(4)} (${summary.validPoints} pts)`
          : 'Insufficient uncapped data'
      }
    >
      <div className="compare-summary-name" title={name}>
        {name}
      </div>
      <div className="compare-summary-bigo">{summary.bigO ?? 'N/A'}</div>
      <div className="compare-summary-meta tabular-nums">
        {largest !== null ? (
          <>
            <span>n={largest.n}</span>
            <span>{largest.ops.toLocaleString()} ops</span>
            <span>{formatDurationMs(largest.durationMs)}</span>
          </>
        ) : (
          <span>All sizes capped</span>
        )}
      </div>
    </div>
  );
}

export function CompareTab({
  files,
  targetA,
  targetB,
  onTargetAChange,
  onTargetBChange,
  depth,
  onDepthChange,
  isComparing,
  snapshot,
  onCompare,
  onStop,
}: CompareTabProps) {
  const [caseKey, setCaseKey] = useState<CompareCaseKey>('average');
  const [metric, setMetric] = useState<CompareMetric>('ops');
  const [scale, setScale] = useState<CompareScale>('linear');

  const resolvedA = resolveCompareTarget(targetA, files);
  const resolvedB = resolveCompareTarget(targetB, files);
  const canCompare = resolvedA !== null && resolvedB !== null;

  const payload = snapshot?.payload ?? null;
  const validResultA =
    payload !== null && payload.resultA !== null && payload.resultA.error === undefined
      ? payload.resultA
      : null;
  const validResultB =
    payload !== null && payload.resultB !== null && payload.resultB.error === undefined
      ? payload.resultB
      : null;

  const errorMessages = useMemo(() => {
    if (snapshot === null) return [] as string[];
    const messages: string[] = [];
    if (snapshot.payload.mismatch !== undefined) {
      const { modeA, modeB } = snapshot.payload.mismatch;
      messages.push(
        `Mode mismatch: ${snapshot.nameA} (${formatCategoryLabel(modeA)}) vs ${snapshot.nameB} (${formatCategoryLabel(modeB)}).`,
      );
    }
    if (snapshot.payload.resultA?.error !== undefined) {
      messages.push(`${snapshot.nameA}: ${snapshot.payload.resultA.error.message}`);
    }
    if (snapshot.payload.resultB?.error !== undefined) {
      messages.push(`${snapshot.nameB}: ${snapshot.payload.resultB.error.message}`);
    }
    return messages;
  }, [snapshot]);

  const rows = useMemo(
    () =>
      validResultA !== null && validResultB !== null
        ? buildCompareRows(validResultA, validResultB, caseKey, metric)
        : [],
    [validResultA, validResultB, caseKey, metric],
  );

  const { chartData, logDomain } = useMemo(
    () => buildCompareChartData(rows, metric, scale),
    [rows, metric, scale],
  );

  return (
    <div className="compare-tab">
      <div className="compare-toolbar">
        <div className="compare-pickers">
          <div className="compare-picker">
            <span className="compare-tag is-a" aria-hidden="true">
              A
            </span>
            <select
              id="compare-file-a"
              name="compareFileA"
              aria-label="File A"
              value={resolvedA !== null ? targetA : ''}
              onChange={(e) => onTargetAChange(e.target.value)}
            >
              {resolvedA === null && <option value="">Select file...</option>}
              {renderTargetOptions(files)}
            </select>
          </div>
          <div className="compare-picker">
            <span className="compare-tag is-b" aria-hidden="true">
              B
            </span>
            <select
              id="compare-file-b"
              name="compareFileB"
              aria-label="File B"
              value={resolvedB !== null ? targetB : ''}
              onChange={(e) => onTargetBChange(e.target.value)}
            >
              {resolvedB === null && <option value="">Select file...</option>}
              {renderTargetOptions(files)}
            </select>
          </div>
        </div>

        <div className="compare-actions">
          {isComparing ? (
            <button type="button" className="btn-stop" onClick={onStop}>
              <StopIcon />
              <span>Stop</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-primary"
              disabled={!canCompare}
              onClick={onCompare}
            >
              Compare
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

          <div className="segmented" role="group" aria-label="Complexity case">
            {CASE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={caseKey === opt.id ? 'is-active' : ''}
                onClick={() => setCaseKey(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className={`compare-body scroller${isComparing && snapshot !== null ? ' is-stale' : ''}`}>
        {snapshot === null && !isComparing && (
          <div className="empty-state">Select two files and run Compare.</div>
        )}

        {isComparing && snapshot === null && (
          <div className="empty-state">Comparing...</div>
        )}

        {errorMessages.length > 0 && (
          <div className="compare-errors" role="alert">
            {errorMessages.map((msg) => (
              <div key={msg} className="compare-error">
                {msg}
              </div>
            ))}
          </div>
        )}

        {snapshot !== null && validResultA !== null && validResultB !== null && (
          <>
            <div className="compare-summary">
              <CompareSummaryCard
                name={snapshot.nameA}
                variant="a"
                result={validResultA}
                caseKey={caseKey}
              />
              <CompareSummaryCard
                name={snapshot.nameB}
                variant="b"
                result={validResultB}
                caseKey={caseKey}
              />
            </div>

            <div className="compare-chart-card">
              <div className="compare-chart-header">
                <div className="compare-legend">
                  <span className="compare-legend-item" title={snapshot.nameA}>
                    <i style={{ background: COLOR_A }} />
                    <span>{snapshot.nameA}</span>
                  </span>
                  <span className="compare-legend-item" title={snapshot.nameB}>
                    <i style={{ background: COLOR_B }} />
                    <span>{snapshot.nameB}</span>
                  </span>
                </div>

                <div className="compare-chart-controls">
                  <div className="segmented" role="group" aria-label="Comparison metric">
                    <button
                      type="button"
                      className={metric === 'ops' ? 'is-active' : ''}
                      onClick={() => setMetric('ops')}
                    >
                      Ops
                    </button>
                    <button
                      type="button"
                      className={metric === 'ms' ? 'is-active' : ''}
                      onClick={() => setMetric('ms')}
                    >
                      ms
                    </button>
                  </div>

                  <div className="segmented" role="group" aria-label="Y-axis scale">
                    <button
                      type="button"
                      className={scale === 'linear' ? 'is-active' : ''}
                      onClick={() => setScale('linear')}
                    >
                      Linear
                    </button>
                    <button
                      type="button"
                      className={scale === 'log' ? 'is-active' : ''}
                      onClick={() => setScale('log')}
                    >
                      Log
                    </button>
                  </div>
                </div>
              </div>

              <div className="compare-chart-canvas">
                <ResponsiveContainer width="100%" height={200}>
                  <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                    <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
                    <XAxis
                      dataKey="n"
                      type="number"
                      domain={['dataMin', 'dataMax']}
                      padding={{ left: 6, right: 6 }}
                      stroke="#8b949e"
                      tick={{ fontSize: 11, fill: '#8b949e' }}
                    />
                    <YAxis
                      stroke="#8b949e"
                      tick={{ fontSize: 11, fill: '#8b949e' }}
                      width={54}
                      scale={scale}
                      domain={scale === 'log' ? logDomain : ['auto', 'auto']}
                      allowDataOverflow={scale === 'log'}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={TOOLTIP_LABEL_STYLE}
                      labelFormatter={(label) => `n = ${String(label)}`}
                      formatter={(value) => {
                        if (typeof value === 'number') {
                          return metric === 'ops'
                            ? value.toLocaleString()
                            : formatDurationMs(value);
                        }
                        return String(value ?? '');
                      }}
                    />
                    <Line
                      type="monotone"
                      dataKey="a"
                      name={snapshot.nameA}
                      stroke={COLOR_A}
                      strokeWidth={2.2}
                      dot={{ r: 3 }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="b"
                      name={snapshot.nameB}
                      stroke={COLOR_B}
                      strokeWidth={2.2}
                      dot={{ r: 3 }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="compare-table-wrap scroller">
              <table className="flat-table compare-table tabular-nums">
                <thead>
                  <tr>
                    <th>n</th>
                    <th title={snapshot.nameA}>
                      <span className="compare-th-label">
                        <span className="compare-dot is-a" aria-hidden="true" />A
                      </span>
                    </th>
                    <th title={snapshot.nameB}>
                      <span className="compare-th-label">
                        <span className="compare-dot is-b" aria-hidden="true" />B
                      </span>
                    </th>
                    <th title="Ratio (A / B)">A/B</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.n}>
                      <td>{row.n}</td>
                      <td>{formatMetricCell(row.valueA, row.cappedA, metric)}</td>
                      <td>{formatMetricCell(row.valueB, row.cappedB, metric)}</td>
                      <td className="compare-ratio">{row.ratio}</td>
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
