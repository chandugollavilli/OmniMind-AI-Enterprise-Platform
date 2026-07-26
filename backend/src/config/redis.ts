import { logger } from '../utils/logger';

class RedisManager {
  private static instance: RedisManager;
  private isConnected = false;
  private inMemoryCache: Map<string, { value: string; expiresAt: number }> = new Map();

  private constructor() {
    this.init();
  }

  public static getInstance(): RedisManager {
    if (!RedisManager.instance) {
      RedisManager.instance = new RedisManager();
    }
    return RedisManager.instance;
  }

  private init() {
    logger.info('🔴 Redis Client initialized (Active In-Memory High Performance Caching & Locks)');
  }

  public async get(key: string): Promise<string | null> {
    const cached = this.inMemoryCache.get(key);
    if (!cached) return null;
    if (Date.now() > cached.expiresAt) {
      this.inMemoryCache.delete(key);
      return null;
    }
    return cached.value;
  }

  public async set(key: string, value: string, ttlSeconds = 300): Promise<void> {
    this.inMemoryCache.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  }

  public async del(key: string): Promise<void> {
    this.inMemoryCache.delete(key);
  }

  public async acquireLock(lockName: string, ttlMs = 10000): Promise<boolean> {
    const lockKey = `lock:${lockName}`;
    if (this.inMemoryCache.has(lockKey)) {
      return false;
    }
    this.inMemoryCache.set(lockKey, { value: 'locked', expiresAt: Date.now() + ttlMs });
    return true;
  }

  public async releaseLock(lockName: string): Promise<void> {
    const lockKey = `lock:${lockName}`;
    await this.del(lockKey);
  }
}

export const redisManager = RedisManager.getInstance();
