class QueueLimitError extends Error {
  constructor(message = 'Execution queue is full.') {
    super(message);
    this.name = 'QueueLimitError';
    this.code = 'EXECUTION_QUEUE_FULL';
  }
}

class QueueClosedError extends Error {
  constructor(message = 'Execution worker is shutting down.') {
    super(message);
    this.name = 'QueueClosedError';
    this.code = 'EXECUTION_WORKER_SHUTTING_DOWN';
  }
}

class JobQueue {
  constructor({ maxConcurrent = 2, maxQueued = 8 } = {}) {
    this.maxConcurrent = Math.max(1, Number(maxConcurrent) || 1);
    this.maxQueued = Math.max(0, Number(maxQueued) || 0);
    this.active = 0;
    this.pending = [];
    this.closing = false;
    this.idleWaiters = [];
  }

  get pendingCount() {
    return this.pending.length;
  }

  get activeCount() {
    return this.active;
  }

  enqueue(task) {
    if (typeof task !== 'function') return Promise.reject(new TypeError('Queue task must be a function.'));
    if (this.closing) return Promise.reject(new QueueClosedError());
    if (this.active >= this.maxConcurrent && this.pending.length >= this.maxQueued) {
      return Promise.reject(new QueueLimitError());
    }

    return new Promise((resolve, reject) => {
      this.pending.push({ task, resolve, reject });
      this.#drain();
    });
  }

  #drain() {
    while (this.active < this.maxConcurrent && this.pending.length) {
      const job = this.pending.shift();
      this.active += 1;
      Promise.resolve()
        .then(job.task)
        .then(job.resolve, job.reject)
        .finally(() => {
          this.active -= 1;
          this.#drain();
          this.#resolveIdle();
        });
    }
  }

  close() {
    this.closing = true;
    const error = new QueueClosedError();
    while (this.pending.length) this.pending.shift().reject(error);
    if (this.active === 0) return Promise.resolve();
    return new Promise((resolve) => this.idleWaiters.push(resolve));
  }

  #resolveIdle() {
    if (this.active !== 0 || this.pending.length !== 0) return;
    const waiters = this.idleWaiters.splice(0);
    waiters.forEach((resolve) => resolve());
  }
}

module.exports = { JobQueue, QueueLimitError, QueueClosedError };
