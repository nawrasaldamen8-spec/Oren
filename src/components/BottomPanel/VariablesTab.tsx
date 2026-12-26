import { type TraceStep } from '../../core/interpreter/types';

interface VariablesTabProps {
  readonly step: TraceStep | null;
}

export function VariablesTab({ step }: VariablesTabProps) {
  if (step === null) {
    return <div className="empty-state">No active trace.</div>;
  }

  const stackDepth = step.callStack.length;
  const topFrame = stackDepth > 0 ? step.callStack[stackDepth - 1] : null;

  return (
    <div>
      <div className="vars-header tabular-nums">
        <span>Stack: {stackDepth}</span>
        {topFrame !== null && <span className="vars-frame" title={topFrame}>{topFrame}</span>}
      </div>

      <table className="flat-table">
        <thead>
          <tr>
            <th style={{ width: '26%' }}>Name</th>
            <th>Value</th>
            <th style={{ width: '20%' }}>Scope</th>
          </tr>
        </thead>
        <tbody>
          {step.variables.map((v) => (
            <tr key={`${v.scope}-${v.name}`}>
              <td className="code-cell">{v.name}</td>
              <td className="code-cell tabular-nums" title={v.value}>{v.value}</td>
              <td className="scope-cell">{v.scope}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
