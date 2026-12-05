import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  getRequestTelemetry,
  markCacheHit,
  markCacheMiss,
  recordDbQuery,
  runWithRequestContext,
  setRequestActor,
} from '../../config/request-context.js';
import { buildTelemetryLogEntry, requestTelemetryMiddleware } from '../telemetry.middleware.js';

describe('Request Context & Telemetry Middleware', () => {
  it('should accumulate cache status, actor, and DB query metrics inside AsyncLocalStorage', () => {
    runWithRequestContext('203.0.113.10', () => {
      setRequestActor('admin:admin-1');
      markCacheHit(2.5);
      let store = getRequestTelemetry();
      expect(store?.actor).toBe('admin:admin-1');
      expect(store?.cacheStatus).toBe('HIT');
      expect(store?.redisMs).toBe(2.5);

      markCacheMiss(1.2);
      recordDbQuery(14.3);
      store = getRequestTelemetry();
      expect(store?.cacheStatus).toBe('MISS');
      expect(store?.dbQueries).toBe(1);
      expect(store?.dbMs).toBe(14.3);

      if (!store) {
        throw new Error('Telemetry store missing');
      }

      const logEntry = buildTelemetryLogEntry(
        store,
        { method: 'GET', originalUrl: '/api/v1/programs', url: '/api/v1/programs' },
        200
      );
      expect(logEntry.actor).toBe('admin:admin-1');
      expect(logEntry.cache).toBe('MISS');
      expect(logEntry.dbQueries).toBe(1);
      expect(logEntry.status).toBe(200);
    });
  });

  it('should attach X-Request-Id, X-Cache, and X-DB-Queries headers on HTTP responses', async () => {
    const testApp = express();
    testApp.use(requestTelemetryMiddleware);

    testApp.get('/hit', (_req, res) => {
      markCacheHit(1.5);
      res.status(200).json({ ok: true });
    });

    testApp.get('/miss', (_req, res) => {
      markCacheMiss(1.1);
      recordDbQuery(9.4);
      res.status(200).json({ ok: true });
    });

    const hitRes = await request(testApp).get('/hit');
    expect(hitRes.status).toBe(200);
    expect(hitRes.headers['x-request-id']).toBeTruthy();
    expect(hitRes.headers['x-cache']).toBe('HIT');
    expect(hitRes.headers['x-db-queries']).toBe('0');

    const missRes = await request(testApp).get('/miss');
    expect(missRes.status).toBe(200);
    expect(missRes.headers['x-cache']).toBe('MISS');
    expect(missRes.headers['x-db-queries']).toBe('1');
  });
});
