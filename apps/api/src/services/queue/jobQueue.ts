import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from '../../config/env.js';

type JobHandler = (payload: Record<string, unknown>) => Promise<void>;

class JobQueueService {
  private queue: Queue | null = null;
  private handlers = new Map<string, JobHandler>();

  constructor() {
    if (env.REDIS_URL && env.ENABLE_BULLMQ) {
      try {
        const connection = new Redis(env.REDIS_URL, { maxRetriesPerRequest: null });
        this.queue = new Queue('vyapaarlens-jobs', { connection });
      } catch (err) {
        console.warn('[queue] Redis unavailable, falling back to in-process job runner:', err);
        this.queue = null;
      }
    }
  }

  registerHandler(name: string, handler: JobHandler) {
    this.handlers.set(name, handler);
  }

  async enqueue(name: string, payload: Record<string, unknown>) {
    if (this.queue) {
      const job = await this.queue.add(name, payload, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
      });
      return { mode: 'bullmq_redis', jobId: job.id };
    }

    const handler = this.handlers.get(name);
    if (handler) {
      queueMicrotask(() => {
        handler(payload).catch((err) => console.error(`[queue:fallback:${name}]`, err));
      });
    }
    return { mode: 'in_process_fallback', jobId: `local-${Date.now()}` };
  }
}

export const jobQueue = new JobQueueService();
