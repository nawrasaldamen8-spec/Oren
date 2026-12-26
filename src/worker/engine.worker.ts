/// <reference lib="webworker" />

import {
  analyzeProgram,
  analyzeSource,
  makeEmptyResult,
  type AnalysisResult,
} from '../core/analyzer/analyzer';
import { type BenchmarkDepth } from '../core/analyzer/datasets';
import { runProgram } from '../core/interpreter/interpreter';
import { findTargetReference, type Program } from '../core/language/ast';
import { OrenSyntaxError } from '../core/language/lexer';
import { parse } from '../core/language/parser';
import { type AlgorithmMode } from '../core/presets/presets';
import { type WorkerRequest, type WorkerResponse } from './protocol';

const workerScope: DedicatedWorkerGlobalScope = self;

type ParseOutcome =
  | { readonly ok: true; readonly program: Program; readonly resolvedMode: AlgorithmMode }
  | { readonly ok: false; readonly errorResult: AnalysisResult };

function tryParseSource(
  source: string,
  mode: AlgorithmMode | 'auto',
  depth: BenchmarkDepth,
): ParseOutcome {
  try {
    const program = parse(source);
    const resolvedMode: AlgorithmMode =
      mode === 'auto'
        ? findTargetReference(program)
          ? 'search-sorted'
          : 'sort'
        : mode;
    return { ok: true, program, resolvedMode };
  } catch (err) {
    if (err instanceof OrenSyntaxError) {
      const fallbackMode: AlgorithmMode = mode === 'auto' ? 'sort' : mode;
      return {
        ok: false,
        errorResult: makeEmptyResult(fallbackMode, depth, {
          message: err.message,
          line: err.line,
          column: err.column,
          code: 'syntax',
        }),
      };
    }
    throw err;
  }
}

workerScope.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const req = event.data;

  if (req.type === 'run-analyze') {
    const result = analyzeSource(req.source, {
      mode: req.mode,
      depth: req.depth,
    });
    const response: WorkerResponse = {
      type: 'analyze-result',
      requestId: req.requestId,
      result,
    };
    workerScope.postMessage(response);
    return;
  }

  if (req.type === 'run-compare') {
    const parsedA = tryParseSource(req.sourceA, req.modeA, req.depth);
    const parsedB = tryParseSource(req.sourceB, req.modeB, req.depth);

    if (!parsedA.ok || !parsedB.ok) {
      const response: WorkerResponse = {
        type: 'compare-result',
        requestId: req.requestId,
        payload: {
          resultA: parsedA.ok ? null : parsedA.errorResult,
          resultB: parsedB.ok ? null : parsedB.errorResult,
        },
      };
      workerScope.postMessage(response);
      return;
    }

    if ((parsedA.resolvedMode === 'sort') !== (parsedB.resolvedMode === 'sort')) {
      const response: WorkerResponse = {
        type: 'compare-result',
        requestId: req.requestId,
        payload: {
          resultA: null,
          resultB: null,
          mismatch: {
            modeA: parsedA.resolvedMode,
            modeB: parsedB.resolvedMode,
          },
        },
      };
      workerScope.postMessage(response);
      return;
    }

    const resultA = analyzeProgram(parsedA.program, {
      mode: parsedA.resolvedMode,
      depth: req.depth,
    });
    const resultB = analyzeProgram(parsedB.program, {
      mode: parsedB.resolvedMode,
      depth: req.depth,
    });
    const response: WorkerResponse = {
      type: 'compare-result',
      requestId: req.requestId,
      payload: { resultA, resultB },
    };
    workerScope.postMessage(response);
    return;
  }

  try {
    const program = parse(req.source);
    const detectedTarget = findTargetReference(program);
    const result = runProgram(program, {
      array: req.array,
      target: req.target,
      mode: 'trace',
    });
    let realDurationMs: number | null = null;
    if (result.error === undefined && !result.capped) {
      const bench = runProgram(program, {
        array: req.array,
        target: req.target,
        mode: 'benchmark',
      });
      if (bench.error === undefined && !bench.capped) {
        realDurationMs = bench.durationMs;
      }
    }
    const response: WorkerResponse = {
      type: 'trace-result',
      requestId: req.requestId,
      result,
      detectedTarget,
      realDurationMs,
    };
    workerScope.postMessage(response);
  } catch (err) {
    if (err instanceof OrenSyntaxError) {
      const response: WorkerResponse = {
        type: 'trace-result',
        requestId: req.requestId,
        detectedTarget: false,
        realDurationMs: null,
        result: {
          array: [...req.array],
          returnValue: null,
          prints: [],
          ops: { comparisons: 0, swaps: 0, arrayWrites: 0, arrayReads: 0, totalOps: 0 },
          durationMs: 0,
          steps: [],
          capped: false,
          error: { message: err.message, line: err.line, column: err.column, code: 'syntax' },
        },
      };
      workerScope.postMessage(response);
      return;
    }
    throw err;
  }
};
