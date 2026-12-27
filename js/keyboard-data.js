// Virtual keyboard layout + touch-typing finger chart used for the lesson intro and the live in-game key hint.
const KEYBOARD_ROWS = [
  ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
  ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", 'Enter'],
  ['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/'],
  ['Space'],
];

const KEY_DISPLAY = { Space: 'space', Enter: 'enter ↵', "'": "'" };

const FINGER_LABELS = {
  q: 'left pinky', a: 'left pinky', z: 'left pinky',
  w: 'left ring', s: 'left ring', x: 'left ring',
  e: 'left middle', d: 'left middle', c: 'left middle',
  r: 'left index', f: 'left index', v: 'left index', t: 'left index', g: 'left index', b: 'left index',
  y: 'right index', h: 'right index', n: 'right index', u: 'right index', j: 'right index', m: 'right index',
  i: 'right middle', k: 'right middle', ',': 'right middle',
  o: 'right ring', l: 'right ring', '.': 'right ring',
  p: 'right pinky', ';': 'right pinky', '/': 'right pinky', "'": 'right pinky',
  ' ': 'right thumb', '\n': 'right pinky',
};

// Maps a lesson's display key label ('J', 'Space', 'Enter') to the actual character used
// for matching/highlighting. Returns null for meta labels (Review, All Keys, Timed Test, ...).
function charFromKeyLabel(label) {
  if (label === 'Space') return ' ';
  if (label === 'Enter') return '\n';
  if (label.length === 1) return label.toLowerCase();
  return null;
}
