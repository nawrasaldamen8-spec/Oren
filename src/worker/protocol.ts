import { type AnalysisResult } from '../core/analyzer/analyzer';
import { type BenchmarkDepth } from '../core/analyzer/datasets';
import { type RunResult } from '../core/interpreter/types';
import { type AlgorithmMode } from '../core/presets/presets';

export interface RunTraceRequest {
  readonly type: 'run-trace';
  readonly requestId: number;
  readonly source: string;
  readonly array: readonly number[];
  readonly target?: number;
}

export interface RunAnalyzeRequest {
  readonly type: 'run-analyze';
  readonly requestId: number;
  readonly source: string;
  readonly mode: AlgorithmMode | 'auto';
  readonly depth: BenchmarkDepth;
}

export interface RunCompareRequest {
  readonly type: 'run-compare';
  readonly requestId: number;
  readonly sourceA: string;
  readonly modeA: AlgorithmMode | 'auto';
  readonly sourceB: string;
  readonly modeB: AlgorithmMode | 'auto';
  readonly depth: BenchmarkDepth;
}

export type WorkerRequest = RunTraceRequest | RunAnalyzeRequest | RunCompareRequest;

export interface CompareMismatch {
  readonly modeA: AlgorithmMode;
  readonly modeB: AlgorithmMode;
}

export interface CompareResultPayload {
  readonly resultA: AnalysisResult | null;
  readonly resultB: AnalysisResult | null;
  readonly mismatch?: CompareMismatch;
}

export interface TraceResultResponse {
  readonly type: 'trace-result';
  readonly requestId: number;
  readonly result: RunResult;
  readonly detectedTarget: boolean;
  readonly realDurationMs: number | null;
}

export interface AnalyzeResultResponse {
  readonly type: 'analyze-result';
  readonly requestId: number;
  readonly result: AnalysisResult;
}

export interface CompareResultResponse {
  readonly type: 'compare-result';
  readonly requestId: number;
  readonly payload: CompareResultPayload;
}

export type WorkerResponse =
  | TraceResultResponse
  | AnalyzeResultResponse
  | CompareResultResponse;
