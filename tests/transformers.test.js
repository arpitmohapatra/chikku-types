const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const src = ['lessons-data', 'transformers']
  .map(f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8')).join('\n');
const { LEVELS, BOTS, rewardFor, earnedStage, robotSvg, vehicleSvg } = vm.runInNewContext(
  `${src}\n({ LEVELS, BOTS, rewardFor, earnedStage, robotSvg, vehicleSvg });`, {});
const rewards = LEVELS.map((_, i) => rewardFor(i));

test('every level gives a transformation never seen before', () => {
  const art = rewards.map(r => robotSvg(r.bot, r.stage));
  assert.strictEqual(new Set(art).size, LEVELS.length);
});

test('a new transformer arrives after each review, and only then', () => {
  LEVELS.slice(0, -1).forEach((level, i) => {
    assert.strictEqual(rewards[i + 1].bot - rewards[i].bot, level.isReview ? 1 : 0, level.title);
    assert.strictEqual(rewards[i].newBot, level.isReview ? rewards[i].bot + 1 : null, level.title);
  });
  assert.strictEqual(BOTS.length, rewards[rewards.length - 1].bot + 1);
  assert.strictEqual(new Set(BOTS.map((_, i) => vehicleSvg(i))).size, BOTS.length);
});

test('a review or the final level completes the robot', () => {
  LEVELS.forEach((level, i) => {
    if (level.isReview || level.isFinal) assert.strictEqual(rewards[i].stage, 5, level.title);
  });
});

test('saved progress decides what the hangar shows', () => {
  // six levels done: first robot complete, second has one form, the rest are unknown
  assert.deepStrictEqual(Array.from(BOTS, (_, b) => earnedStage(b, 6)), [5, 1, null, null]);
  assert.deepStrictEqual(Array.from(BOTS, (_, b) => earnedStage(b, 5)), [5, 0, null, null]);
  assert.deepStrictEqual(Array.from(BOTS, (_, b) => earnedStage(b, 0)), [0, null, null, null]);
  assert.deepStrictEqual(Array.from(BOTS, (_, b) => earnedStage(b, LEVELS.length)), [5, 5, 5, 5]);
});
