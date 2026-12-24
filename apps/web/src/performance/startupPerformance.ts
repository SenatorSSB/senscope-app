export const startupPerformanceMarks = {
  artifactsParsed: "senscope:startup:artifacts-parsed",
  datasetValidated: "senscope:startup:dataset-validated",
  datasetIndexed: "senscope:startup:dataset-indexed",
  readyCommitted: "senscope:startup:ready-committed"
} as const;

export const startupPerformanceMeasures = {
  validation: "senscope:startup:validation-duration",
  indexing: "senscope:startup:indexing-duration",
  postIndexToReady: "senscope:startup:post-index-to-ready-duration"
} as const;

const ownedEntries = [
  ...Object.values(startupPerformanceMarks),
  ...Object.values(startupPerformanceMeasures)
];
let activeAttempt = 0;

function getPerformance(): Performance | undefined {
  return typeof performance === "undefined" ? undefined : performance;
}

export function resetStartupPerformance(): number {
  activeAttempt += 1;
  const current = getPerformance();
  if (current === undefined) return activeAttempt;
  for (const name of ownedEntries) {
    current.clearMarks(name);
    current.clearMeasures(name);
  }
  return activeAttempt;
}

export function getStartupPerformanceAttempt(): number {
  return activeAttempt;
}

export function markStartupPhase(name: string, attempt = activeAttempt): void {
  if (attempt !== activeAttempt) return;
  const current = getPerformance();
  if (current === undefined || current.getEntriesByName(name, "mark").length > 0) return;
  current.mark(name);
}

export function markStartupReadyCommitted(attempt = activeAttempt): void {
  if (attempt !== activeAttempt) return;
  const current = getPerformance();
  if (current === undefined || current.getEntriesByName(startupPerformanceMarks.readyCommitted, "mark").length > 0) return;
  current.mark(startupPerformanceMarks.readyCommitted);
  const measures: Array<[string, string, string]> = [
    [startupPerformanceMeasures.validation, startupPerformanceMarks.artifactsParsed, startupPerformanceMarks.datasetValidated],
    [startupPerformanceMeasures.indexing, startupPerformanceMarks.datasetValidated, startupPerformanceMarks.datasetIndexed],
    [startupPerformanceMeasures.postIndexToReady, startupPerformanceMarks.datasetIndexed, startupPerformanceMarks.readyCommitted]
  ];
  for (const [name, start, end] of measures) {
    if (current.getEntriesByName(start, "mark").length > 0 && current.getEntriesByName(end, "mark").length > 0) {
      current.measure(name, start, end);
    }
  }
}
