import "dotenv/config";
import { Queue } from "bullmq";
import IORedis from "ioredis";

export const connection = new IORedis(process.env.REDIS_URL!, { maxRetriesPerRequest: null });

export const ingestQueue = new Queue("ingest", {
  connection,
  defaultJobOptions: {
    attempts: 3,                                  // NFR: retry up to 3x
    backoff: { type: "exponential", delay: 2000 },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});