const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// A stand-in DOM element that remembers what was appended to it.
function element(tag) {
  const target = {
    tag, children: [], className: '', style: { setProperty() {} },
    appendChild(child) { this.children.push(child); },
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, setAttribute() {}, querySelector: () => null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0 }),
    getContext: () => ({}),
  };
  return target;
}

function loadApp() {
  const files = ['lessons-data', 'keyboard-data', 'hands', 'icons-data', 'game', 'app'];
  const src = files.map(f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8')).join('\n');
  const byId = new Map();
  const document = {
    getElementById(id) {
      if (!byId.has(id)) byId.set(id, element('div'));
      return byId.get(id);
    },
    createElement: element,
    createElementNS: (_, tag) => element(tag),
    createDocumentFragment: () => element('fragment'),
    querySelector: () => element('div'),
    querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {},
  };
  const app = vm.runInNewContext(`${src}\n({ state, renderLevelSelect, renderPromptChars, LEVELS });`, {
    document,
    window: { addEventListener() {}, matchMedia: () => ({ matches: false }) },
    localStorage: { getItem: () => null, setItem() {} },
  });
  return { ...app, byId };
}

test('only the next unplayed level is marked as next', () => {
  const app = loadApp();
  app.state.progress.unlockedIndex = 1;
  app.state.progress.bestScores = { [app.LEVELS[0].id]: { wpm: 10, accuracy: 90 } };
  app.renderLevelSelect();
  const next = app.byId.get('level-grid').children.map(c => c.className.split(' ').includes('next'));
  assert.deepStrictEqual(next.slice(0, 3), [false, true, false]);
  assert.strictEqual(next.filter(Boolean).length, 1);
});

test('the prompt can wrap after a space, so words stay whole', () => {
  const app = loadApp();
  app.renderPromptChars('ab c', 0);
  const [fragment] = app.byId.get('prompt-text').children;
  assert.deepStrictEqual(fragment.children.map(c => c.tag), ['span', 'span', 'span', 'wbr', 'span']);
});
