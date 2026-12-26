import { type AnalysisResult } from '../../core/analyzer/analyzer';
import { BigOComparisonChart } from './BigOComparisonChart';
import { GrowthChart } from './GrowthChart';
import './Charts.css';

interface ChartsTabProps {
  readonly result: AnalysisResult | null;
}

export function ChartsTab({ result }: ChartsTabProps) {
  if (result === null || result.error !== undefined || result.rows.length === 0) {
    return <div className="empty-state">Run Analyze to plot charts.</div>;
  }

  return (
    <div className="charts-tab scroller">
      <GrowthChart result={result} />
      <BigOComparisonChart result={result} />
    </div>
  );
}
