const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// A do-nothing stand-in for any DOM object, enough for app.js to boot outside a browser.
function stub() {
  const store = {};
  return new Proxy(function () {}, {
    get(_, key) {
      if (key === Symbol.toPrimitive) return () => 0;
      if (!(key in store)) store[key] = stub();
      return store[key];
    },
    set(_, key, value) { store[key] = value; return true; },
    apply: () => stub(),
    construct: () => stub(),
  });
}

function loadApp() {
  const files = ['lessons-data', 'keyboard-data', 'hands', 'transformers', 'icons-data', 'game', 'app'];
  const src = files.map(f => fs.readFileSync(path.join(__dirname, `../js/${f}.js`), 'utf8')).join('\n');
  return vm.runInNewContext(`${src}\n({ state, onKeyDown });`, {
    document: stub(), window: stub(), localStorage: { getItem: () => null, setItem() {} },
  });
}

function press(key, modifiers = {}) {
  const app = loadApp();
  const typed = [];
  let prevented = false;
  app.state.engine = { handleChar: c => typed.push(c) };
  app.onKeyDown({ key, ...modifiers, preventDefault: () => { prevented = true; } });
  return { typed, prevented };
}

for (const modifier of ['metaKey', 'ctrlKey', 'altKey']) {
  test(`${modifier} shortcuts reach the browser and are not typed`, () => {
    assert.deepStrictEqual(press('r', { [modifier]: true }), { typed: [], prevented: false });
  });
}

test('plain and shifted characters are typed', () => {
  assert.deepStrictEqual(press('a'), { typed: ['a'], prevented: true });
  assert.deepStrictEqual(press('!', { shiftKey: true }), { typed: ['!'], prevented: true });
});

test('Enter is typed as a newline', () => {
  assert.deepStrictEqual(press('Enter'), { typed: ['\n'], prevented: true });
});
