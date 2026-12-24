export const READ_RESPONSE_DEADLINES = Object.freeze({
    identity: 10_000,
    'capacity-status': 30_000,
    directory: 30_000,
    config: 30_000,
    record: 30_000,
    'rich-record': 30_000,
    'package-status': 30_000,
} as const);
export type ReadResponseOperation = keyof typeof READ_RESPONSE_DEADLINES;
export const FIXTURE_READ_DEADLINE_MS = 2_000;
