const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = ['keyboard-data', 'hands']
  .map(f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8')).join('\n');
const { handPose, coachText, KEYBOARD_ROWS, charFromKeyLabel } = vm.runInNewContext(
  `${src}\n({ handPose, coachText, KEYBOARD_ROWS, charFromKeyLabel });`, {},
);

// An idealised keyboard: 40px key pitch, staggered rows.
const keys = new Map();
KEYBOARD_ROWS.forEach((row, r) => row.forEach((label, i) => {
  keys.set(charFromKeyLabel(label), label === 'Space' ? { x: 220, y: 120 } : { x: 20 + i * 40 + r * 10, y: r * 40 });
}));
const tipsOf = pose => Object.entries(pose).flatMap(([side, hand]) =>
  Object.entries(hand.fingers).map(([role, f]) => ({ name: `${side} ${role}`, ...f })));

test('at rest every finger sits over its home key', () => {
  const pose = handPose(keys, []);
  assert.strictEqual(pose.left.fingers.index.tip.x, keys.get('f').x);
  assert.strictEqual(pose.right.fingers.pinky.tip.x, keys.get(';').x);
  assert.deepStrictEqual(tipsOf(pose).filter(f => f.char), []);
});

test('only the responsible finger travels onto the target key', () => {
  const pose = handPose(keys, ['r']);
  const active = tipsOf(pose).filter(f => f.char);
  assert.deepStrictEqual(active.map(f => f.name), ['left index']);
  assert.deepStrictEqual({ ...active[0].tip }, keys.get('r'));
  assert.strictEqual(pose.right.fingers.index.tip.x, keys.get('j').x);
});

test('space is pressed by the right thumb', () => {
  const active = tipsOf(handPose(keys, [' '])).filter(f => f.char);
  assert.deepStrictEqual(active.map(f => f.name), ['right thumb']);
  assert.strictEqual(active[0].tip.y, keys.get(' ').y);
});

test('the coach names the key and the finger', () => {
  assert.strictEqual(coachText('f'), 'Press F with your left index finger');
  assert.strictEqual(coachText(' '), 'Press Space with your right thumb');
  assert.strictEqual(coachText('\n'), 'Press Enter with your right pinky finger');
  assert.strictEqual(coachText('!'), 'Type !');
});
