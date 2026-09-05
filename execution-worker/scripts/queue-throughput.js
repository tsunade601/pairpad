const { performance } = require('node:perf_hooks');
const { JobQueue } = require('../src/jobQueue');

const JOBS = Math.max(1, Number(process.env.PERF_QUEUE_JOBS || 5000));
const CONCURRENCY = Math.max(1, Number(process.env.PERF_QUEUE_CONCURRENCY || 8));
const MIN_JOBS_PER_SECOND = Math.max(1, Number(process.env.PERF_QUEUE_MIN_JOBS_PER_SECOND || 5000));

(async () => {
  const queue = new JobQueue({ maxConcurrent: CONCURRENCY, maxQueued: JOBS });
  const started = performance.now();
  const results = await Promise.all(Array.from({ length: JOBS }, (_, index) => queue.enqueue(() => index)));
  const elapsedMs = performance.now() - started;
  const jobsPerSecond = JOBS / (elapsedMs / 1000);
  const summary = {
    jobs: JOBS,
    concurrency: CONCURRENCY,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    jobsPerSecond: Number(jobsPerSecond.toFixed(2)),
    completed: results.length,
    queueIdle: queue.activeCount === 0 && queue.pendingCount === 0,
  };
  console.log(JSON.stringify(summary));

  if (summary.completed !== JOBS || !summary.queueIdle || summary.jobsPerSecond < MIN_JOBS_PER_SECOND) {
    throw new Error(`Execution queue throughput budget failed: ${JSON.stringify(summary)}`);
  }
})();
