import { beforeEach, describe, expect, it, vi } from 'vitest';

const { mockRedisInstance } = vi.hoisted(() => ({
  mockRedisInstance: {
    status: 'ready',
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    incr: vi.fn(),
    connect: vi.fn().mockResolvedValue(undefined),
    on: vi.fn(),
  },
}));

vi.mock('ioredis', () => ({
  Redis: vi.fn(function RedisMock() {
    return mockRedisInstance;
  }),
}));

vi.mock('../env.js', () => ({
  env: {
    REDIS_URL: 'rediss://default:secret@example.upstash.io:6379',
  },
}));

import { getRequestTelemetry, runWithRequestContext } from '../request-context.js';
import { CacheService } from '../redis.js';

describe('Redis CacheService & Telemetry Integration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRedisInstance.status = 'ready';
  });

  it('should track HIT and return parsed JSON when key exists in Redis', async () => {
    mockRedisInstance.get.mockResolvedValueOnce(JSON.stringify({ title: 'Haoxing' }));

    await runWithRequestContext('127.0.0.1', async () => {
      const value = await CacheService.get<{ title: string }>('cms:content:main');
      expect(value).toEqual({ title: 'Haoxing' });

      const telemetry = getRequestTelemetry();
      expect(telemetry?.cacheStatus).toBe('HIT');
      expect(telemetry?.dbQueries).toBe(0);
    });
  });

  it('should track MISS when key is absent and safely ignore Redis errors', async () => {
    mockRedisInstance.get.mockResolvedValueOnce(null);

    await runWithRequestContext('127.0.0.1', async () => {
      const missing = await CacheService.get('cms:content:main');
      expect(missing).toBeNull();
      expect(getRequestTelemetry()?.cacheStatus).toBe('MISS');
    });

    mockRedisInstance.get.mockRejectedValueOnce(new Error('Redis timeout'));
    await runWithRequestContext('127.0.0.1', async () => {
      const failed = await CacheService.get('cms:content:main');
      expect(failed).toBeNull();
      expect(getRequestTelemetry()?.cacheStatus).toBe('MISS');
    });
  });

  it('should read/bump namespace versions and write/delete keys safely', async () => {
    mockRedisInstance.get.mockResolvedValueOnce('4');
    expect(await CacheService.getVersion('programs')).toBe(4);

    mockRedisInstance.get.mockResolvedValueOnce(null);
    expect(await CacheService.getVersion('classes')).toBe(1);

    await CacheService.bumpVersion('programs');
    expect(mockRedisInstance.incr).toHaveBeenCalledWith('ver:programs');

    await CacheService.set('cms:content:main', { ok: true }, 120);
    expect(mockRedisInstance.set).toHaveBeenCalledWith(
      'cms:content:main',
      JSON.stringify({ ok: true }),
      'EX',
      120
    );

    await CacheService.del('cms:content:main');
    expect(mockRedisInstance.del).toHaveBeenCalledWith('cms:content:main');

    mockRedisInstance.status = 'end';
    expect(await CacheService.get('cms:content:main')).toBeNull();
    expect(await CacheService.getVersion('programs')).toBe(1);
  });
});
