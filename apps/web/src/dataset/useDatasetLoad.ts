import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { IndexedDataset } from "@senscope/dataset";
import type { DatasetArtifactUrlDescriptor, DatasetLoader } from "./loadDataset";
import {
  markStartupReadyCommitted,
  getStartupPerformanceAttempt,
  resetStartupPerformance
} from "../performance/startupPerformance";

export type DatasetLoadState =
  | {
      status: "loading";
      attempt: number;
    }
  | {
      status: "loaded";
      attempt: number;
      dataset: IndexedDataset;
    }
  | {
      status: "error";
      attempt: number;
      error: Error;
    };

export type DatasetShellProps = {
  active?: boolean;
  datasetDescriptor?: DatasetArtifactUrlDescriptor;
  loadDataset?: DatasetLoader;
};

export function useDatasetLoad(
  loadDataset: DatasetLoader,
  datasetDescriptor: DatasetArtifactUrlDescriptor,
  measureUrlLoader: boolean
): {
  loadState: DatasetLoadState;
  retry: () => void;
} {
  const [attempt, setAttempt] = useState(0);
  const [loadState, setLoadState] = useState<DatasetLoadState>({
    status: "loading",
    attempt: 0
  });
  const performanceAttempt = useRef<number>(0);

  useEffect(() => {
    let cancelled = false;

    if (measureUrlLoader) performanceAttempt.current = resetStartupPerformance();

    setLoadState({
      status: "loading",
      attempt
    });

    loadDataset(datasetDescriptor)
      .then((dataset) => {
        if (!cancelled) {
          setLoadState({
            status: "loaded",
            attempt,
            dataset
          });
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setLoadState({
            status: "error",
            attempt,
            error: error instanceof Error ? error : new Error(String(error))
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [attempt, datasetDescriptor, loadDataset, measureUrlLoader]);

  useLayoutEffect(() => {
    if (measureUrlLoader && loadState.status === "loaded") {
      markStartupReadyCommitted(performanceAttempt.current || getStartupPerformanceAttempt());
    }
  }, [loadState.status, loadState.status === "loaded" ? loadState.attempt : null, measureUrlLoader]);

  const retry = useCallback(() => {
    setAttempt((currentAttempt) => currentAttempt + 1);
  }, []);

  return {
    loadState,
    retry
  };
}
