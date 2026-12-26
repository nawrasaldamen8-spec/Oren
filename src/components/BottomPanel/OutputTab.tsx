import { formatValue } from '../../core/interpreter/runtime';
import { type ExecutionError, type OrenValue } from '../../core/interpreter/types';

interface OutputTabProps {
  readonly prints: readonly string[];
  readonly returnValue: OrenValue;
  readonly hasRun: boolean;
  readonly error: ExecutionError | undefined;
  readonly onClear: () => void;
  readonly onJumpToLine: (line: number) => void;
}

export function OutputTab({
  prints,
  returnValue,
  hasRun,
  error,
  onClear,
  onJumpToLine,
}: OutputTabProps) {
  const isEmpty = !hasRun && prints.length === 0 && error === undefined;
  if (isEmpty) {
    return <div className="empty-state">No output.</div>;
  }

  return (
    <div className="output-wrap">
      <button type="button" className="btn-link output-clear" onClick={onClear}>
        Clear
      </button>

      {prints.map((line, index) => (
        <div key={index} className="output-line">
          {line}
        </div>
      ))}

      {hasRun && error === undefined && returnValue !== null && (
        <div className="output-return">Return: {formatValue(returnValue)}</div>
      )}

      {hasRun && error === undefined && prints.length === 0 && returnValue === null && (
        <div className="empty-state" style={{ height: 'auto', padding: '8px 0' }}>
          Done. No output.
        </div>
      )}

      {error !== undefined && (
        <button
          type="button"
          className="output-error-btn"
          onClick={() => onJumpToLine(error.line)}
          title="Jump to line"
        >
          {error.message}
        </button>
      )}
    </div>
  );
}
