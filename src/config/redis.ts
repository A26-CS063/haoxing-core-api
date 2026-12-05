import { Redis } from 'ioredis';
import { env } from './env.js';
import { markCacheHit, markCacheMiss, recordRedisDuration } from './request-context.js';

const REDIS_CONNECT_TIMEOUT_MS = 2000;

const globalForRedis = globalThis as unknown as {
  redisClient?: Redis | null;
  isRedisConnected?: boolean;
};

let redisClient: Redis | null = globalForRedis.redisClient ?? null;
let isRedisConnected = globalForRedis.isRedisConnected ?? false;

function initRedisClient(): void {
  if (redisClient || !env.REDIS_URL) {
    if (!env.REDIS_URL && globalForRedis.redisClient === undefined) {
      console.log('[WARN] REDIS_URL not provided, running in memory-fallback mode');
      globalForRedis.redisClient = null;
      globalForRedis.isRedisConnected = false;
    }
    return;
  }

  try {
    redisClient = new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: REDIS_CONNECT_TIMEOUT_MS,
      retryStrategy(times) {
        if (times > 3) {
          return null;
        }
        return 1000;
      },
      lazyConnect: true,
    });

    redisClient.on('ready', () => {
      isRedisConnected = true;
      globalForRedis.isRedisConnected = true;
    });

    redisClient.on('close', () => {
      isRedisConnected = false;
      globalForRedis.isRedisConnected = false;
    });

    redisClient.on('error', () => {
      isRedisConnected = false;
      globalForRedis.isRedisConnected = false;
    });

    redisClient
      .connect()
      .then(() => {
        isRedisConnected = true;
        globalForRedis.isRedisConnected = true;
        console.log('[INFO] Upstash Redis connected successfully');
      })
      .catch((err) => {
        isRedisConnected = false;
        globalForRedis.isRedisConnected = false;
        console.log(
          '[WARN] Redis connection failed, running in memory-fallback mode:',
          err instanceof Error ? err.message : 'Unknown error'
        );
      });

    globalForRedis.redisClient = redisClient;
  } catch {
    redisClient = null;
    isRedisConnected = false;
    globalForRedis.redisClient = null;
    globalForRedis.isRedisConnected = false;
    console.log('[WARN] Failed to initialize Redis client, continuing without Redis');
  }
}

initRedisClient();

async function ensureRedisReady(): Promise<Redis | null> {
  if (!redisClient) {
    return null;
  }

  if (redisClient.status === 'ready') {
    isRedisConnected = true;
    return redisClient;
  }

  if (redisClient.status === 'wait' || redisClient.status === 'connecting') {
    try {
      if (redisClient.status === 'wait') {
        await Promise.race([
          redisClient.connect(),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error('Redis connect timeout')), REDIS_CONNECT_TIMEOUT_MS)
          ),
        ]);
      }
      if ((redisClient.status as string) === 'ready') {
        isRedisConnected = true;
        return redisClient;
      }
    } catch {
      isRedisConnected = false;
      return null;
    }
  }

  return isRedisConnected ? redisClient : null;
}

export class CacheService {
  static async get<T>(key: string): Promise<T | null> {
    const startedAt = performance.now();
    const client = await ensureRedisReady();
    if (!client) {
      markCacheMiss(performance.now() - startedAt);
      return null;
    }

    try {
      const data = await client.get(key);
      const elapsed = performance.now() - startedAt;
      if (data) {
        markCacheHit(elapsed);
        return JSON.parse(data) as T;
      }
      markCacheMiss(elapsed);
      return null;
    } catch {
      markCacheMiss(performance.now() - startedAt);
      return null;
    }
  }

  static async set(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
    const startedAt = performance.now();
    const client = await ensureRedisReady();
    if (!client) return;

    try {
      await client.set(key, JSON.stringify(value), 'EX', ttlSeconds);
      recordRedisDuration(performance.now() - startedAt);
    } catch {
      // Ignore cache write error to preserve availability
    }
  }

  static async del(key: string): Promise<void> {
    const startedAt = performance.now();
    const client = await ensureRedisReady();
    if (!client) return;

    try {
      await client.del(key);
      recordRedisDuration(performance.now() - startedAt);
    } catch {
      // Ignore cache delete error to preserve availability
    }
  }

  static async getVersion(namespace: string): Promise<number> {
    const startedAt = performance.now();
    const client = await ensureRedisReady();
    if (!client) return 1;

    try {
      const raw = await client.get(`ver:${namespace}`);
      recordRedisDuration(performance.now() - startedAt);
      const parsed = raw ? Number.parseInt(raw, 10) : 1;
      return Number.isFinite(parsed) && parsed > 0 ? parsed : 1;
    } catch {
      return 1;
    }
  }

  static async bumpVersion(namespace: string): Promise<void> {
    const startedAt = performance.now();
    const client = await ensureRedisReady();
    if (!client) return;

    try {
      await client.incr(`ver:${namespace}`);
      recordRedisDuration(performance.now() - startedAt);
    } catch {
      // Ignore version bump error to preserve availability
    }
  }
}

export { redisClient, isRedisConnected };
