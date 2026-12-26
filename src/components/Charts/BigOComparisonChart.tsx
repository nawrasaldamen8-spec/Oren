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
import { buildReferenceCurves, type BigOClass } from '../../core/analyzer/bigO';

interface BigOComparisonChartProps {
  readonly result: AnalysisResult;
}

type CaseKey = 'best' | 'average' | 'worst';
type AxisScale = 'linear' | 'log';

const REF_CLASSES: readonly BigOClass[] = ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)', 'O(n^2)', 'O(n^3)'];

const REF_COLORS: Readonly<Record<BigOClass, string>> = {
  'O(1)': '#6b7280',
  'O(log n)': '#6b9e9b',
  'O(n)': '#7ea3cc',
  'O(n log n)': '#c9a96e',
  'O(n^2)': '#c77d99',
  'O(n^3)': '#d16969',
};

function getDefaultRefs(matched: BigOClass | null): readonly BigOClass[] {
  switch (matched) {
    case 'O(1)':
      return ['O(1)', 'O(log n)'];
    case 'O(log n)':
      return ['O(log n)', 'O(n)'];
    case 'O(n)':
      return ['O(n)', 'O(n log n)'];
    case 'O(n log n)':
      return ['O(n log n)', 'O(n^2)'];
    case 'O(n^2)':
      return ['O(n log n)', 'O(n^2)'];
    case 'O(n^3)':
      return ['O(n^2)', 'O(n^3)'];
    case null:
      return ['O(n)', 'O(n^2)'];
  }
}

const TOOLTIP_STYLE = {
  backgroundColor: '#252526',
  border: '1px solid #374151',
  borderRadius: '4px',
  boxShadow: 'none',
  fontSize: '11px',
  color: '#e8ebed',
};

const TOOLTIP_LABEL_STYLE = { color: '#cccccc', marginBottom: '2px' };

export function BigOComparisonChart({ result }: BigOComparisonChartProps) {
  const [caseKey, setCaseKey] = useState<CaseKey>('average');
  const [scale, setScale] = useState<AxisScale>('linear');
  const [enabledRefs, setEnabledRefs] = useState<readonly BigOClass[]>(() =>
    getDefaultRefs(result.summary.average.bigO),
  );
  const [prevResult, setPrevResult] = useState(result);

  if (prevResult !== result) {
    setPrevResult(result);
    setEnabledRefs(getDefaultRefs(result.summary[caseKey].bigO));
  }

  const matchedBigO = result.summary[caseKey].bigO;

  const selectCase = (nextKey: CaseKey) => {
    setCaseKey(nextKey);
    setEnabledRefs(getDefaultRefs(result.summary[nextKey].bigO));
  };

  const toggleRef = (cls: BigOClass) => {
    setEnabledRefs((prev) =>
      prev.includes(cls) ? prev.filter((item) => item !== cls) : [...prev, cls],
    );
  };

  const { chartData, logDomain } = useMemo(() => {
    const points = result.rows.map((row) => {
      const m = row[caseKey];
      return { n: row.n, ops: m.ops, capped: m.capped };
    });
    const refCurves = buildReferenceCurves(points, enabledRefs);

    let minPos = Number.POSITIVE_INFINITY;
    let maxPos = 1;
    const rows = points.map((pt, idx) => {
      const entry: Record<string, number | null> = {
        n: pt.n,
        measured: pt.capped ? null : scale === 'log' ? Math.max(0.1, pt.ops) : pt.ops,
      };
      if (entry.measured !== null && entry.measured > 0) {
        minPos = Math.min(minPos, entry.measured);
        maxPos = Math.max(maxPos, entry.measured);
      }
      for (const curve of refCurves) {
        const val = Number(curve.values[idx].value.toFixed(1));
        entry[curve.bigO] = scale === 'log' ? Math.max(0.1, val) : val;
        if (val > 0) {
          minPos = Math.min(minPos, val);
          maxPos = Math.max(maxPos, val);
        }
      }
      return entry;
    });

    const safeMin = Number.isFinite(minPos) ? Math.max(0.1, Math.floor(minPos * 0.8)) : 0.1;
    const safeMax = Math.max(safeMin * 2, Math.ceil(maxPos * 1.15));
    return { chartData: rows, logDomain: [safeMin, safeMax] as [number, number] };
  }, [result.rows, caseKey, enabledRefs, scale]);

  return (
    <div className="chart-card">
      <div className="chart-header">
        <div className="chart-heading">
          <span className="chart-title">Big-O Reference</span>
          <span className="chart-match tabular-nums">Match: {matchedBigO ?? 'N/A'}</span>
        </div>
        <div className="chart-controls">
          <div className="segmented" role="group" aria-label="Measured case">
            {([
              ['best', 'Best'],
              ['average', 'Avg'],
              ['worst', 'Worst'],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={caseKey === key ? 'is-active' : ''}
                onClick={() => selectCase(key)}
              >
                {label}
              </button>
            ))}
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

      <div className="chart-ref-toggles">
        <span className="ref-measured">
          <i style={{ background: '#d97757' }} />
          Measured
        </span>
        {REF_CLASSES.map((cls) => {
          const active = enabledRefs.includes(cls);
          return (
            <button
              key={cls}
              type="button"
              className={`ref-toggle${active ? ' is-active' : ''}`}
              onClick={() => toggleRef(cls)}
            >
              <i style={{ background: REF_COLORS[cls] }} />
              {cls}
            </button>
          );
        })}
      </div>

      <div className="chart-canvas">
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
            <XAxis
              dataKey="n"
              type="number"
              domain={['dataMin', 'dataMax']}
              stroke="#8b949e"
              tick={{ fontSize: 11, fill: '#8b949e' }}
            />
            <YAxis
              stroke="#8b949e"
              tick={{ fontSize: 11, fill: '#8b949e' }}
              width={56}
              scale={scale}
              domain={scale === 'log' ? logDomain : ['auto', 'auto']}
              allowDataOverflow={scale === 'log'}
            />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              labelFormatter={(label) => `n = ${String(label)}`}
              formatter={(value) => (typeof value === 'number' ? value.toLocaleString() : String(value ?? ''))}
            />
            <Line
              type="monotone"
              dataKey="measured"
              name="Measured"
              stroke="#d97757"
              strokeWidth={2.5}
              dot={{ r: 3 }}
              connectNulls={false}
              isAnimationActive={false}
            />
            {enabledRefs.map((cls) => (
              <Line
                key={cls}
                type="monotone"
                dataKey={cls}
                name={cls}
                stroke={REF_COLORS[cls]}
                strokeWidth={1.3}
                strokeDasharray="4 3"
                dot={false}
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
