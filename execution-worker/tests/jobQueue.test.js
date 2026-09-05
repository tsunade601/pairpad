const test = require('node:test');
const assert = require('node:assert/strict');
const { JobQueue, QueueLimitError, QueueClosedError } = require('../src/jobQueue');

const deferred = () => {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
};

test('limits active jobs and drains queued work', async () => {
  const queue = new JobQueue({ maxConcurrent: 1, maxQueued: 2 });
  const first = deferred();
  const second = queue.enqueue(() => first.promise.then(() => 'second'));
  const third = queue.enqueue(() => 'third');

  assert.equal(queue.activeCount, 1);
  assert.equal(queue.pendingCount, 1);
  first.resolve();

  assert.equal(await second, 'second');
  assert.equal(await third, 'third');
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(queue.activeCount, 0);
  assert.equal(queue.pendingCount, 0);
});

test('rejects work beyond the queue limit without starting it', async () => {
  const queue = new JobQueue({ maxConcurrent: 1, maxQueued: 1 });
  const first = deferred();
  const firstJob = queue.enqueue(() => first.promise);
  const secondJob = queue.enqueue(() => 'queued');
  await assert.rejects(queue.enqueue(() => 'rejected'), (error) => {
    assert.ok(error instanceof QueueLimitError);
    assert.equal(error.code, 'EXECUTION_QUEUE_FULL');
    return true;
  });

  first.resolve('first');
  assert.equal(await firstJob, 'first');
  assert.equal(await secondJob, 'queued');
});

test('propagates task failures and continues draining', async () => {
  const queue = new JobQueue({ maxConcurrent: 1, maxQueued: 1 });
  const failure = queue.enqueue(async () => { throw new Error('sandbox failed'); });
  const success = queue.enqueue(() => 'recovered');

  await assert.rejects(failure, /sandbox failed/);
  assert.equal(await success, 'recovered');
});

test('drains active work and rejects new work during shutdown', async () => {
  const queue = new JobQueue({ maxConcurrent: 1, maxQueued: 1 });
  const active = deferred();
  const activeJob = queue.enqueue(() => active.promise);
  const queuedJob = queue.enqueue(() => 'queued');
  const closing = queue.close();

  await assert.rejects(queuedJob, (error) => {
    assert.ok(error instanceof QueueClosedError);
    assert.equal(error.code, 'EXECUTION_WORKER_SHUTTING_DOWN');
    return true;
  });
  await assert.rejects(queue.enqueue(() => 'late'), (error) => error instanceof QueueClosedError);

  active.resolve('finished');
  assert.equal(await activeJob, 'finished');
  await closing;
  assert.equal(queue.activeCount, 0);
});
