const { performance } = require('node:perf_hooks');
const {
  createInitialState,
  visibleText,
  applyReplaceOperation,
  createReplaceOperation,
  serializeState,
  deserializeState,
} = require('../src/services/textCrdt');

const OPERATIONS = Math.max(1, Number(process.env.PERF_CRDT_OPERATIONS || 2000));
const MIN_OPS_PER_SECOND = Math.max(1, Number(process.env.PERF_CRDT_MIN_OPS_PER_SECOND || 500));

const left = createInitialState('');
const right = deserializeState(serializeState(left));
let counter = 0;
const started = performance.now();

for (let index = 0; index < OPERATIONS; index += 1) {
  const current = visibleText(left);
  const { operation, nextCounter } = createReplaceOperation(left, `${current}${String.fromCharCode(97 + (index % 26))}`, 'bench', counter);
  counter = nextCounter;
  if (!applyReplaceOperation(left, operation) || !applyReplaceOperation(right, operation)) {
    throw new Error(`CRDT operation ${index} was not applied on both replicas.`);
  }
}

const elapsedMs = performance.now() - started;
const operationsPerSecond = OPERATIONS / (elapsedMs / 1000);
const summary = {
  operations: OPERATIONS,
  elapsedMs: Number(elapsedMs.toFixed(2)),
  operationsPerSecond: Number(operationsPerSecond.toFixed(2)),
  textLength: visibleText(left).length,
  converged: visibleText(left) === visibleText(right),
};
console.log(JSON.stringify(summary));

if (!summary.converged || summary.operationsPerSecond < MIN_OPS_PER_SECOND) {
  throw new Error(`CRDT throughput budget failed: ${JSON.stringify(summary)}`);
}
