const {
  createInitialState,
  visibleText,
  applyReplaceOperation,
  createReplaceOperation,
  serializeState,
  deserializeState,
} = require('../src/services/textCrdt');

describe('text CRDT', () => {
  test('bootstraps and serializes a document without losing text', () => {
    const state = createInitialState('hello');
    expect(visibleText(state)).toBe('hello');

    const restored = deserializeState(serializeState(state));
    expect(visibleText(restored)).toBe('hello');
  });

  test('merges concurrent inserts deterministically', () => {
    const left = createInitialState('A');
    const right = createInitialState('A');

    const leftEdit = createReplaceOperation(left, 'AB', 'client-b', 0).operation;
    const rightEdit = createReplaceOperation(right, 'AC', 'client-a', 0).operation;

    applyReplaceOperation(left, leftEdit);
    applyReplaceOperation(right, rightEdit);

    applyReplaceOperation(left, rightEdit);
    applyReplaceOperation(right, leftEdit);

    expect(visibleText(left)).toBe(visibleText(right));
    expect(visibleText(left)).toContain('A');
    expect(visibleText(left)).toContain('B');
    expect(visibleText(left)).toContain('C');
  });

  test('deletes are tombstones and do not invalidate later inserts', () => {
    const state = createInitialState('abc');
    const edit = createReplaceOperation(state, 'ac', 'client-a', 0).operation;
    applyReplaceOperation(state, edit);

    expect(visibleText(state)).toBe('ac');

    const insert = createReplaceOperation(state, 'aXc', 'client-a', 1).operation;
    applyReplaceOperation(state, insert);
    expect(visibleText(state)).toBe('aXc');
  });

  test('generated concurrent replacements converge regardless of delivery order', () => {
    let seed = 0x12345678;
    const nextRandom = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };
    const makeText = (prefix) => `${prefix}${Math.floor(nextRandom() * 1000)}${nextRandom() > 0.5 ? 'x' : 'y'}`;

    for (let iteration = 0; iteration < 100; iteration += 1) {
      const base = createInitialState(`base-${iteration}`);
      const left = deserializeState(serializeState(base));
      const right = deserializeState(serializeState(base));
      const leftEdit = createReplaceOperation(left, makeText('left-'), `left-${iteration}`, 0).operation;
      const rightEdit = createReplaceOperation(right, makeText('right-'), `right-${iteration}`, 0).operation;

      applyReplaceOperation(left, leftEdit);
      applyReplaceOperation(right, rightEdit);
      applyReplaceOperation(left, rightEdit);
      applyReplaceOperation(right, leftEdit);
      expect(visibleText(left)).toBe(visibleText(right));
    }
  });

  test('ignores malformed and stale operations without mutating valid text', () => {
    const state = createInitialState('stable');
    const before = serializeState(state);

    expect(applyReplaceOperation(state, null)).toBe(false);
    expect(applyReplaceOperation(state, { type: 'replace', insert: [{ id: 'bad', char: 'too long' }] })).toBe(false);
    expect(applyReplaceOperation(state, { type: 'replace', deleteIds: ['missing-node'] })).toBe(false);
    expect(serializeState(state)).toBe(before);
    expect(visibleText(state)).toBe('stable');
  });

  test('preserves deterministic order when concurrent inserts arrive out of order', () => {
    const left = createInitialState('A');
    const right = deserializeState(serializeState(left));
    const first = createReplaceOperation(left, 'AB', 'client-z', 0).operation;
    const second = createReplaceOperation(right, 'AC', 'client-a', 0).operation;

    applyReplaceOperation(left, first);
    applyReplaceOperation(right, second);
    applyReplaceOperation(left, second);
    applyReplaceOperation(right, first);
    const expected = visibleText(left);
    expect(visibleText(right)).toBe(expected);

    applyReplaceOperation(left, first);
    applyReplaceOperation(right, second);
    expect(visibleText(left)).toBe(expected);
    expect(visibleText(right)).toBe(expected);
  });
});
