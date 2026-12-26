import { useCallback, useEffect, useRef, useState } from 'react';
import { type AnalysisResult } from '../core/analyzer/analyzer';
import { type BenchmarkDepth } from '../core/analyzer/datasets';
import { type AlgorithmMode } from '../core/presets/presets';
import {
  EngineWorkerClient,
  WorkerCancelledError,
  type CompareResultPayload,
  type TraceResponsePayload,
} from '../worker/workerClient';

export type RunningTask = 'trace' | 'analyze' | 'compare' | null;

export function useEngineWorker() {
  const clientRef = useRef<EngineWorkerClient | null>(null);
  const [runningTask, setRunningTask] = useState<RunningTask>(null);

  const getClient = useCallback((): EngineWorkerClient => {
    if (clientRef.current === null) {
      clientRef.current = new EngineWorkerClient();
    }
    return clientRef.current;
  }, []);

  useEffect(() => {
    return () => {
      clientRef.current?.dispose();
      clientRef.current = null;
    };
  }, []);

  const runTrace = useCallback(
    async (
      source: string,
      array: readonly number[],
      target?: number,
    ): Promise<TraceResponsePayload | null> => {
      setRunningTask('trace');
      try {
        return await getClient().runTrace(source, array, target);
      } catch (err) {
        if (err instanceof WorkerCancelledError) return null;
        throw err;
      } finally {
        setRunningTask((prev) => (prev === 'trace' ? null : prev));
      }
    },
    [getClient],
  );

  const runAnalyze = useCallback(
    async (
      source: string,
      mode: AlgorithmMode | 'auto',
      depth: BenchmarkDepth,
    ): Promise<AnalysisResult | null> => {
      setRunningTask('analyze');
      try {
        return await getClient().runAnalyze(source, mode, depth);
      } catch (err) {
        if (err instanceof WorkerCancelledError) return null;
        throw err;
      } finally {
        setRunningTask((prev) => (prev === 'analyze' ? null : prev));
      }
    },
    [getClient],
  );

  const runCompare = useCallback(
    async (
      sourceA: string,
      modeA: AlgorithmMode | 'auto',
      sourceB: string,
      modeB: AlgorithmMode | 'auto',
      depth: BenchmarkDepth,
    ): Promise<CompareResultPayload | null> => {
      setRunningTask('compare');
      try {
        return await getClient().runCompare(sourceA, modeA, sourceB, modeB, depth);
      } catch (err) {
        if (err instanceof WorkerCancelledError) return null;
        throw err;
      } finally {
        setRunningTask((prev) => (prev === 'compare' ? null : prev));
      }
    },
    [getClient],
  );

  const cancel = useCallback(() => {
    clientRef.current?.cancel();
    setRunningTask(null);
  }, []);

  return {
    runTrace,
    runAnalyze,
    runCompare,
    cancel,
    runningTask,
    isRunning: runningTask !== null,
  };
}
