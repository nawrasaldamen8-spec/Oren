export type OrenArray = OrenValue[];
export type OrenValue = number | boolean | OrenArray | null;

export interface OpCounts {
  readonly comparisons: number;
  readonly swaps: number;
  readonly arrayWrites: number;
  readonly arrayReads: number;
  readonly totalOps: number;
}

export interface MutableOpCounts {
  comparisons: number;
  swaps: number;
  arrayWrites: number;
  arrayReads: number;
  totalOps: number;
}

export type TraceStepKind =
  | 'line'
  | 'compare'
  | 'swap'
  | 'write'
  | 'read'
  | 'var-change'
  | 'call'
  | 'return'
  | 'print'
  | 'done';

export interface VariableSnapshot {
  readonly name: string;
  readonly value: string;
  readonly scope: 'global' | 'local';
}

export interface TraceStep {
  readonly kind: TraceStepKind;
  readonly line: number;
  readonly array: readonly OrenValue[];
  readonly indices: readonly number[];
  readonly variables: readonly VariableSnapshot[];
  readonly callStack: readonly string[];
  readonly message: string;
}

export interface SafetyLimits {
  readonly maxTraceSteps: number;
  readonly maxBenchmarkOps: number;
  readonly maxRecursionDepth: number;
  readonly maxArrayAllocation: number;
}

export const SAFETY_LIMITS: SafetyLimits = {
  maxTraceSteps: 40_000,
  maxBenchmarkOps: 2_000_000,
  maxRecursionDepth: 500,
  maxArrayAllocation: 50_000,
};

export type ExecutionErrorCode = 'syntax' | 'runtime' | 'step-limit' | 'recursion-limit';

export class OrenRuntimeError extends Error {
  readonly line: number;
  readonly code: ExecutionErrorCode;

  constructor(message: string, line: number, code: ExecutionErrorCode = 'runtime') {
    super(`Line ${line}: ${message}`);
    this.name = 'OrenRuntimeError';
    this.line = line;
    this.code = code;
  }
}

export interface ExecutionError {
  readonly message: string;
  readonly line: number;
  readonly column?: number;
  readonly code?: ExecutionErrorCode;
}

export interface RunOptions {
  readonly array: readonly number[];
  readonly target?: number;
  readonly mode: 'trace' | 'benchmark';
  readonly limits?: Partial<SafetyLimits>;
}

export interface RunResult {
  readonly array: readonly OrenValue[];
  readonly returnValue: OrenValue;
  readonly prints: readonly string[];
  readonly ops: OpCounts;
  readonly durationMs: number;
  readonly steps?: readonly TraceStep[];
  readonly capped: boolean;
  readonly error?: ExecutionError;
}

export function isArrayEvent(step: TraceStep): boolean {
  return step.kind === 'compare' || step.kind === 'swap' || step.kind === 'write';
}
