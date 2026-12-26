import { type AnalysisResult } from '../core/analyzer/analyzer';
import { type BenchmarkDepth } from '../core/analyzer/datasets';
import { type RunResult } from '../core/interpreter/types';
import { type AlgorithmMode } from '../core/presets/presets';
import { type CompareResultPayload, type WorkerRequest, type WorkerResponse } from './protocol';

export type { CompareResultPayload };

export class WorkerCancelledError extends Error {
  constructor() {
    super('Execution cancelled');
    this.name = 'WorkerCancelledError';
  }
}

export interface TraceResponsePayload {
  readonly result: RunResult;
  readonly detectedTarget: boolean;
  readonly realDurationMs: number | null;
}

interface PendingRequest {
  readonly requestId: number;
  readonly expectedType: WorkerResponse['type'];
  readonly onMessage: (response: WorkerResponse) => void;
  readonly reject: (reason: unknown) => void;
}

export class EngineWorkerClient {
  private worker: Worker | null = null;
  private nextRequestId = 1;
  private pending: PendingRequest | null = null;

  private ensureWorker(): Worker {
    if (this.worker !== null) return this.worker;
    const worker = new Worker(new URL('./engine.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const data = event.data;
      const active = this.pending;
      if (active === null || data.requestId !== active.requestId) return;
      this.pending = null;
      if (data.type !== active.expectedType) {
        active.reject(new Error(`Unexpected worker response '${data.type}' (expected '${active.expectedType}')`));
        return;
      }
      active.onMessage(data);
    };
    worker.onerror = (event: ErrorEvent) => {
      const active = this.pending;
      if (active === null) return;
      this.pending = null;
      active.reject(new Error(event.message || 'Worker execution failed'));
    };
    this.worker = worker;
    return worker;
  }

  private dispatch<T>(
    expectedType: WorkerResponse['type'],
    buildRequest: (requestId: number) => WorkerRequest,
    extract: (response: WorkerResponse) => T,
  ): Promise<T> {
    if (this.pending !== null) {
      this.cancel();
    }
    const requestId = this.nextRequestId;
    this.nextRequestId += 1;
    const worker = this.ensureWorker();

    return new Promise<T>((resolve, reject) => {
      this.pending = {
        requestId,
        expectedType,
        onMessage: (response) => {
          resolve(extract(response));
        },
        reject,
      };
      worker.postMessage(buildRequest(requestId));
    });
  }

  runTrace(source: string, array: readonly number[], target?: number): Promise<TraceResponsePayload> {
    return this.dispatch(
      'trace-result',
      (requestId) =>
        target === undefined
          ? { type: 'run-trace', requestId, source, array }
          : { type: 'run-trace', requestId, source, array, target },
      (response) => {
        if (response.type !== 'trace-result') {
          throw new Error('Mismatched trace response');
        }
        return {
          result: response.result,
          detectedTarget: response.detectedTarget,
          realDurationMs: response.realDurationMs,
        };
      },
    );
  }

  runAnalyze(
    source: string,
    mode: AlgorithmMode | 'auto',
    depth: BenchmarkDepth,
  ): Promise<AnalysisResult> {
    return this.dispatch(
      'analyze-result',
      (requestId) => ({ type: 'run-analyze', requestId, source, mode, depth }),
      (response) => {
        if (response.type !== 'analyze-result') {
          throw new Error('Mismatched analyze response');
        }
        return response.result;
      },
    );
  }

  runCompare(
    sourceA: string,
    modeA: AlgorithmMode | 'auto',
    sourceB: string,
    modeB: AlgorithmMode | 'auto',
    depth: BenchmarkDepth,
  ): Promise<CompareResultPayload> {
    return this.dispatch(
      'compare-result',
      (requestId) => ({
        type: 'run-compare',
        requestId,
        sourceA,
        modeA,
        sourceB,
        modeB,
        depth,
      }),
      (response) => {
        if (response.type !== 'compare-result') {
          throw new Error('Mismatched compare response');
        }
        return response.payload;
      },
    );
  }

  cancel(): void {
    const active = this.pending;
    this.pending = null;
    if (this.worker !== null) {
      this.worker.terminate();
      this.worker = null;
    }
    if (active !== null) {
      active.reject(new WorkerCancelledError());
    }
  }

  dispose(): void {
    this.cancel();
  }
}
