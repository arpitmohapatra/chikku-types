// Drawn hands that sit over the on-screen keyboard. handPose() is pure geometry; createHands()
// renders a pose as SVG and glides between poses. Needs keyboard-data.js loaded first.
const HAND_HOME = {
  left: { pinky: 'a', ring: 's', middle: 'd', index: 'f' },
  right: { index: 'j', middle: 'k', ring: 'l', pinky: ';' },
};
// Lengths and widths are in key pitches (distance between neighbouring home keys).
const FINGER_SHAPE = {
  pinky: { length: 1.25, width: 0.62 },
  ring: { length: 1.65, width: 0.7 },
  middle: { length: 1.85, width: 0.72 },
  index: { length: 1.65, width: 0.74 },
  thumb: { width: 0.86 },
};
const SVG_NS = 'http://www.w3.org/2000/svg';

function coachText(char) {
  const finger = FINGER_LABELS[char];
  if (!finger) return `Type ${char}`;
  const key = char === ' ' ? 'Space' : char === '\n' ? 'Enter' : char.toUpperCase();
  return `Press ${key} with your ${finger}${finger.endsWith('thumb') ? '' : ' finger'}`;
}

// keys: Map of character -> {x, y} key centre. chars: the keys to point at (one per finger).
function handPose(keys, chars) {
  const pitch = Math.abs(keys.get('f').x - keys.get('a').x) / 3;
  const space = keys.get(' ');
  const targets = new Map(); // 'left index' -> char
  chars.forEach(c => {
    const name = FINGER_LABELS[c];
    if (name && keys.has(c) && !targets.has(name)) targets.set(name, c);
  });

  const pose = {};
  Object.entries(HAND_HOME).forEach(([side, home]) => {
    const inward = side === 'left' ? 1 : -1;
    const centerX = (keys.get(home.pinky).x + keys.get(home.index).x) / 2;
    const homeY = keys.get(home.index).y;

    // The whole hand follows a reaching finger part of the way, as a real hand does.
    let shiftX = 0;
    let shiftY = 0;
    Object.entries(home).forEach(([role, homeChar]) => {
      const char = targets.get(`${side} ${role}`);
      if (!char) return;
      shiftX = (keys.get(char).x - keys.get(homeChar).x) * 0.35;
      shiftY = (keys.get(char).y - keys.get(homeChar).y) * 0.5;
    });
    const at = (dx, dy) => ({ x: centerX + inward * dx * pitch + shiftX, y: homeY + dy * pitch + shiftY });

    const fingers = {};
    Object.entries(home).forEach(([role, homeChar]) => {
      const char = targets.get(`${side} ${role}`) || null;
      const rest = keys.get(homeChar);
      const tip = char ? keys.get(char) : { x: rest.x + shiftX, y: rest.y + shiftY * 0.5 };
      const base = {
        x: centerX + (rest.x - centerX) * 0.82 + shiftX,
        y: homeY + FINGER_SHAPE[role].length * pitch + shiftY,
      };
      fingers[role] = { base, tip: { x: tip.x, y: tip.y }, width: FINGER_SHAPE[role].width * pitch, char };
    });

    const thumbChar = targets.get(`${side} thumb`) || null;
    fingers.thumb = {
      base: at(1, 3),
      tip: { x: centerX + inward * pitch * 2.3 + shiftX, y: thumbChar ? space.y : space.y + pitch * 0.25 },
      width: FINGER_SHAPE.thumb.width * pitch,
      char: thumbChar,
    };

    const palm = [
      fingers.pinky.base, fingers.ring.base, fingers.middle.base, fingers.index.base,
      at(1.35, 2.75), at(0.75, 3.55), at(-0.95, 3.55), at(-1.5, 2.3),
    ];
    pose[side] = { fingers, palm, pitch };
  });
  return pose;
}

function createHands(container, keyMap) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'keyboard-hands');
  svg.setAttribute('aria-hidden', 'true');
  container.appendChild(svg);
  const node = (tag, className, parent) => {
    const el = document.createElementNS(SVG_NS, tag);
    el.setAttribute('class', className);
    parent.appendChild(el);
    return el;
  };

  // Each hand is drawn twice, outline then skin, so fingers and palm merge into one shape.
  const hands = {};
  Object.keys(HAND_HOME).forEach(side => {
    const group = node('g', 'hand', svg);
    const layers = ['hand-outline', 'hand-skin'].map(className => {
      const layer = node('g', className, group);
      const fingers = {};
      Object.keys(FINGER_SHAPE).forEach(role => { fingers[role] = node('line', 'hand-finger', layer); });
      return { fingers, palm: node('path', 'hand-palm', layer), extra: className === 'hand-outline' ? 3 : 0 };
    });
    const pointers = {};
    Object.keys(FINGER_SHAPE).forEach(role => {
      const pointer = node('g', `finger-pointer finger-${role}`, svg);
      const press = node('g', 'finger-press', pointer);
      pointers[role] = {
        root: pointer,
        line: node('line', 'finger-reach', press),
        ripple: node('circle', 'finger-ripple', press),
        dot: node('circle', 'finger-dot', press),
        label: node('text', 'finger-letter', press),
      };
    });
    hands[side] = { group, layers, pointers };
  });

  const set = (el, attrs) => Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
  const line = (el, a, b, width) => set(el, { x1: a.x, y1: a.y, x2: b.x, y2: b.y, 'stroke-width': width });

  function draw(pose) {
    Object.entries(hands).forEach(([side, hand]) => {
      const { fingers, palm, pitch } = pose[side];
      hand.group.classList.toggle('busy', Object.values(fingers).some(f => f.char));
      const outline = `M${palm.map(p => `${p.x} ${p.y}`).join('L')}Z`;
      hand.layers.forEach(layer => {
        set(layer.palm, { d: outline, 'stroke-width': pitch * 0.55 + layer.extra });
        Object.entries(fingers).forEach(([role, f]) => line(layer.fingers[role], f.base, f.tip, f.width + layer.extra));
      });
      Object.entries(fingers).forEach(([role, f]) => {
        const p = hand.pointers[role];
        p.root.classList.toggle('active', Boolean(f.char));
        const from = { x: (f.base.x + f.tip.x) / 2, y: (f.base.y + f.tip.y) / 2 };
        line(p.line, from, f.tip, f.width * 0.8);
        const radius = Math.max(8, pitch * 0.34);
        set(p.dot, { cx: f.tip.x, cy: f.tip.y, r: radius });
        set(p.ripple, { cx: f.tip.x, cy: f.tip.y, r: radius });
        set(p.label, { x: f.tip.x, y: f.tip.y, 'font-size': radius * 1.3 });
        p.label.textContent = f.char === ' ' ? '␣' : f.char === '\n' ? '⏎' : f.char || '';
      });
    });
  }

  let shown = null;
  let frame = 0;
  const mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  function between(from, to, t) {
    const pose = {};
    Object.keys(to).forEach(side => {
      const fingers = {};
      Object.entries(to[side].fingers).forEach(([role, f]) => {
        const old = from[side].fingers[role];
        fingers[role] = { ...f, base: mix(old.base, f.base, t), tip: mix(old.tip, f.tip, t) };
      });
      pose[side] = { ...to[side], fingers, palm: to[side].palm.map((p, i) => mix(from[side].palm[i], p, t)) };
    });
    return pose;
  }

  function show(chars, animate = true) {
    const box = container.getBoundingClientRect();
    const centres = new Map();
    keyMap.forEach((el, char) => {
      const r = el.getBoundingClientRect();
      centres.set(char, { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 });
    });
    if (!centres.has('f') || !keyMap.get('f').getBoundingClientRect().width) return; // not laid out yet

    const target = handPose(centres, chars);
    const from = shown;
    cancelAnimationFrame(frame);
    if (!from || !animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      shown = target;
      draw(target);
      return;
    }
    const start = performance.now();
    const step = now => {
      const t = Math.min(1, Math.max(0, (now - start) / 160));
      shown = between(from, target, 1 - (1 - t) ** 3);
      draw(shown);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }

  return { show };
}
