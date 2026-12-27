const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// The app's files are plain browser scripts (no exports), so evaluate them in a sandbox.
function loadEngine(clock) {
  const src = fs.readFileSync(path.join(__dirname, '../js/game.js'), 'utf8');
  return vm.runInNewContext(`${src}\nTypingEngine;`, { performance: { now: () => clock.now } });
}

test('WPM is not inflated on the first keystroke', () => {
  const clock = { now: 1000 };
  const engine = new (loadEngine(clock))('jjj', {});
  engine.handleChar('j');
  assert.strictEqual(engine.getStats().wpm, 12); // 1 char over a 1s floor
});

test('WPM uses real elapsed time after the first second', () => {
  const clock = { now: 1000 };
  const engine = new (loadEngine(clock))('jjjjjjjjjj', {});
  for (let i = 0; i < 9; i++) engine.handleChar('j');
  clock.now += 6000;
  engine.handleChar('j');
  assert.strictEqual(engine.getStats().wpm, 20);
});
