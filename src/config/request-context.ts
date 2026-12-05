import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

export type CacheTelemetryStatus = 'HIT' | 'MISS' | 'BYPASS';

export interface RequestTelemetryStore {
  reqId: string;
  startedAtMs: number;
  ip: string;
  actor: string;
  cacheStatus: CacheTelemetryStatus;
  redisMs: number;
  dbQueries: number;
  dbMs: number;
}

const requestTelemetryStorage = new AsyncLocalStorage<RequestTelemetryStore>();

export function runWithRequestContext<T>(ip: string, fn: () => T): T {
  const store: RequestTelemetryStore = {
    reqId: randomUUID(),
    startedAtMs: performance.now(),
    ip,
    actor: 'public',
    cacheStatus: 'BYPASS',
    redisMs: 0,
    dbQueries: 0,
    dbMs: 0,
  };

  return requestTelemetryStorage.run(store, fn);
}

export function getRequestTelemetry(): RequestTelemetryStore | undefined {
  return requestTelemetryStorage.getStore();
}

export function setRequestActor(actor: string): void {
  const store = requestTelemetryStorage.getStore();
  if (store) {
    store.actor = actor;
  }
}

export function markCacheHit(durationMs: number): void {
  const store = requestTelemetryStorage.getStore();
  if (!store) return;
  store.redisMs = Math.round((store.redisMs + durationMs) * 100) / 100;
  if (store.cacheStatus !== 'MISS') {
    store.cacheStatus = 'HIT';
  }
}

export function markCacheMiss(durationMs: number): void {
  const store = requestTelemetryStorage.getStore();
  if (!store) return;
  store.redisMs = Math.round((store.redisMs + durationMs) * 100) / 100;
  store.cacheStatus = 'MISS';
}

export function recordRedisDuration(durationMs: number): void {
  const store = requestTelemetryStorage.getStore();
  if (!store) return;
  store.redisMs = Math.round((store.redisMs + durationMs) * 100) / 100;
}

export function recordDbQuery(durationMs: number): void {
  const store = requestTelemetryStorage.getStore();
  if (!store) return;
  store.dbQueries += 1;
  store.dbMs = Math.round((store.dbMs + durationMs) * 100) / 100;
}
