import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import {
  getRequestTelemetry,
  RequestTelemetryStore,
  runWithRequestContext,
} from '../config/request-context.js';

export interface TelemetryLogEntry {
  ts: string;
  reqId: string;
  ip: string;
  actor: string;
  method: string;
  path: string;
  status: number;
  cache: string;
  redisMs: number;
  dbQueries: number;
  dbMs: number;
  totalMs: number;
}

export function buildTelemetryLogEntry(
  telemetry: RequestTelemetryStore,
  req: Pick<Request, 'method' | 'originalUrl' | 'url'>,
  statusCode: number
): TelemetryLogEntry {
  const totalMs = Math.round((performance.now() - telemetry.startedAtMs) * 100) / 100;

  return {
    ts: new Date().toISOString(),
    reqId: telemetry.reqId,
    ip: telemetry.ip,
    actor: telemetry.actor,
    method: req.method,
    path: req.originalUrl || req.url,
    status: statusCode,
    cache: telemetry.cacheStatus,
    redisMs: telemetry.redisMs,
    dbQueries: telemetry.dbQueries,
    dbMs: telemetry.dbMs,
    totalMs,
  };
}

export const requestTelemetryMiddleware = (
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';

  runWithRequestContext(clientIp, () => {
    const store = getRequestTelemetry();
    if (store) {
      res.setHeader('X-Request-Id', store.reqId);
    }

    const originalWriteHead = res.writeHead.bind(res);
    res.writeHead = ((...args: Parameters<typeof res.writeHead>) => {
      const current = getRequestTelemetry();
      if (current && !res.headersSent) {
        res.setHeader('X-Cache', current.cacheStatus);
        res.setHeader('X-DB-Queries', String(current.dbQueries));
      }
      return originalWriteHead(...args);
    }) as typeof res.writeHead;

    res.on('finish', () => {
      const current = getRequestTelemetry();
      if (!current || env.NODE_ENV === 'test') {
        return;
      }

      const logEntry = buildTelemetryLogEntry(current, req, res.statusCode);
      console.log(`[TELEMETRY] ${JSON.stringify(logEntry)}`);
    });

    next();
  });
};
