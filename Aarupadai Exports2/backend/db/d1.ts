export type D1RunResult = {
  meta?: { changes?: number };
};

export type D1Statement = {
  bind: (...values: unknown[]) => D1Statement;
  all: <T>() => Promise<{ results: T[] }>;
  first: <T>() => Promise<T | null>;
  run: () => Promise<D1RunResult>;
};

export type D1Database = {
  prepare: (query: string) => D1Statement;
  batch: (statements: D1Statement[]) => Promise<unknown[]>;
};

export type D1Environment = {
  STITCHING_JOB_ORDERS_DB?: D1Database;
};

export function getStitchingDb(env: unknown): D1Database | undefined {
  const requestDatabase = (env as D1Environment | undefined)?.STITCHING_JOB_ORDERS_DB;
  const workerDatabase = (globalThis as typeof globalThis & { __env__?: D1Environment }).__env__
    ?.STITCHING_JOB_ORDERS_DB;
  return requestDatabase ?? workerDatabase;
}
