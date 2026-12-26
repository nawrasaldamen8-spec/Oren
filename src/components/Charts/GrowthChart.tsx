import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { type AnalysisResult } from '../../core/analyzer/analyzer';

interface GrowthChartProps {
  readonly result: AnalysisResult;
}

type GrowthMetric = 'ops' | 'ms';

const TOOLTIP_STYLE = {
  backgroundColor: '#252526',
  border: '1px solid #374151',
  borderRadius: '4px',
  boxShadow: 'none',
  fontSize: '11px',
  color: '#e8ebed',
};

const TOOLTIP_LABEL_STYLE = { color: '#cccccc', marginBottom: '2px' };

export function GrowthChart({ result }: GrowthChartProps) {
  const [metric, setMetric] = useState<GrowthMetric>('ops');

  const data = useMemo(
    () =>
      result.rows.map((row) => ({
        n: row.n,
        best: row.best.capped ? null : metric === 'ops' ? row.best.ops : Number(row.best.durationMs.toFixed(3)),
        average: row.average.capped
          ? null
          : metric === 'ops'
            ? row.average.ops
            : Number(row.average.durationMs.toFixed(3)),
        worst: row.worst.capped
          ? null
          : metric === 'ops'
            ? row.worst.ops
            : Number(row.worst.durationMs.toFixed(3)),
      })),
    [result.rows, metric],
  );

  return (
    <div className="chart-card">
      <div className="chart-header">
        <span className="chart-title">Growth</span>
        <div className="segmented" role="group" aria-label="Growth metric">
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
      </div>

      <div className="chart-canvas">
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
            <CartesianGrid stroke="#374151" strokeDasharray="3 3" />
            <XAxis
              dataKey="n"
              type="number"
              domain={['dataMin', 'dataMax']}
              stroke="#8b949e"
              tick={{ fontSize: 11, fill: '#8b949e' }}
            />
            <YAxis stroke="#8b949e" tick={{ fontSize: 11, fill: '#8b949e' }} width={52} />
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              labelStyle={TOOLTIP_LABEL_STYLE}
              labelFormatter={(label) => `n = ${String(label)}`}
              formatter={(value) => {
                if (typeof value === 'number') {
                  return metric === 'ops' ? value.toLocaleString() : `${value.toFixed(2)} ms`;
                }
                return String(value ?? '');
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px' }} />
            <Line
              type="monotone"
              dataKey="best"
              name="Best"
              stroke="#6b9e8a"
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="average"
              name="Avg"
              stroke="#d97757"
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls={false}
              isAnimationActive={false}
            />
            <Line
              type="monotone"
              dataKey="worst"
              name="Worst"
              stroke="#d16969"
              strokeWidth={2}
              dot={{ r: 3 }}
              connectNulls={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
