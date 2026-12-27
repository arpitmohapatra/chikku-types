// The rewards: original robots, drawn as SVG strings. Every level gives the current robot a new
// form; every review brings in the next robot. Loaded after lessons-data.js. No DOM here.
const BOTS = [
  { name: 'Voltix', kind: 'racer', main: '#ffc61a', dark: '#2b2b33', trim: '#e5322d', glow: '#5fe8ff' },
  { name: 'Haulix', kind: 'truck', main: '#e23b32', dark: '#23304f', trim: '#c9d3e3', glow: '#ffd54a' },
  { name: 'Aerix', kind: 'jet', main: '#2f8cff', dark: '#1d2540', trim: '#f2f6ff', glow: '#ff6ad5' },
  { name: 'Terrox', kind: 'tank', main: '#3fae5a', dark: '#2a3326', trim: '#ff9b2f', glow: '#c6ff4a' },
];

const FORMS = ['Vehicle mode', 'Robot mode', 'Shield armour', 'Jet wings', 'Energy sword', 'Mega form'];
const FULL_STAGE = FORMS.length - 1;

// What finishing a level gives: which robot, which form, and the robot that joins next (if any).
function rewardFor(levelIndex) {
  const before = LEVELS.slice(0, levelIndex);
  const bot = before.filter(l => l.isReview).length;
  const start = before.map(l => !!l.isReview).lastIndexOf(true) + 1;
  const level = LEVELS[levelIndex];
  const completes = level.isReview || level.isFinal;
  return {
    bot,
    stage: completes ? FULL_STAGE : levelIndex - start + 1,
    newBot: level.isReview ? bot + 1 : null,
  };
}

// The best form of a robot so far: null if it has not joined yet, 0 while it is still a vehicle.
function earnedStage(bot, levelsDone) {
  if (bot > LEVELS.slice(0, levelsDone).filter(l => l.isReview).length) return null;
  return LEVELS.slice(0, levelsDone).reduce((best, _, i) => {
    const reward = rewardFor(i);
    return reward.bot === bot ? Math.max(best, reward.stage) : best;
  }, 0);
}

const shape = (points, fill) => `<polygon points="${points}" fill="${fill}" stroke="#10131c" stroke-width="2.5"/>`;

// Top view, facing right.
function vehicleSvg(botIndex) {
  const { kind, main, dark, trim, glow } = BOTS[botIndex];
  const wheels = xs => xs.map(x => shape(`${x},8 ${x + 30},8 ${x + 30},22 ${x},22`, '#17181d')
    + shape(`${x},78 ${x + 30},78 ${x + 30},92 ${x},92`, '#17181d')).join('');
  const body = {
    racer: wheels([34, 136]) + shape('12,26 30,15 140,15 190,34 194,50 190,66 140,85 30,85 12,74', main)
      + shape('16,40 188,40 188,46 16,46', dark) + shape('16,54 188,54 188,60 16,60', dark)
      + shape('108,27 138,34 138,66 108,73', glow) + shape('62,28 104,28 104,72 62,72', main)
      + shape('14,20 26,20 26,80 14,80', trim),
    truck: wheels([20, 58, 148]) + shape('10,18 116,18 116,82 10,82', trim) + shape('22,30 104,30 104,70 22,70', dark)
      + shape('114,42 126,42 126,58 114,58', dark) + shape('122,16 176,16 192,30 192,70 176,84 122,84', main)
      + shape('160,24 178,30 178,70 160,76', glow) + shape('128,28 150,28 150,72 128,72', trim),
    jet: shape('70,42 96,2 118,2 122,42', main) + shape('70,58 96,98 118,98 122,58', main)
      + shape('10,22 34,22 50,44 24,44', trim) + shape('10,78 34,78 50,56 24,56', trim)
      + shape('8,40 130,36 172,42 196,50 172,58 130,64 8,60', main) + shape('128,42 160,45 172,50 160,55 128,58', glow)
      + shape('2,44 12,44 12,56 2,56', dark),
    tank: shape('16,8 176,8 188,18 176,30 16,30 8,19', dark) + shape('16,70 176,70 188,81 176,92 16,92 8,81', dark)
      + shape('22,24 166,24 182,50 166,76 22,76', main) + shape('118,45 196,45 196,55 118,55', trim)
      + shape('60,32 112,32 126,50 112,68 60,68 48,50', main) + shape('76,42 96,42 96,58 76,58', glow),
  }[kind];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 100" stroke-linejoin="miter">${body}</svg>`;
}

// Front view. Each part flies in from its own direction (see .part in style.css); the part that is
// new at this stage gets .part-new.
function robotSvg(botIndex, stage) {
  const { kind, main, dark, trim, glow } = BOTS[botIndex];
  let order = 0;
  const part = (level, dx, dy, spin, art) => {
    if (stage < level) return '';
    const fresh = level === stage && level > 1 ? ' part-new' : '';
    return `<g class="part${fresh}" style="--dx:${dx}px;--dy:${dy}px;--spin:${spin}deg;--order:${order++}">${art}</g>`;
  };
  const wheel = (x, y) => shape(`${x},${y + 6} ${x + 6},${y} ${x + 14},${y} ${x + 20},${y + 6} ${x + 20},${y + 22} ${x + 14},${y + 28} ${x + 6},${y + 28} ${x},${y + 22}`, '#17181d');
  const head = {
    racer: shape('84,40 80,20 92,34', main) + shape('116,40 120,20 108,34', main),
    truck: shape('78,30 84,30 84,58 78,58', trim) + shape('116,30 122,30 122,58 116,58', trim),
    jet: shape('94,36 100,14 106,36', trim),
    tank: shape('82,44 82,32 118,32 118,44', dark),
  }[kind];
  const shoulder = {
    racer: [wheel(30, 70), wheel(150, 70)],
    truck: [shape('42,30 50,30 50,80 42,80', trim), shape('150,30 158,30 158,80 150,80', trim)],
    jet: [shape('48,76 30,50 62,70', trim), shape('152,76 170,50 138,70', trim)],
    tank: [shape('26,60 66,60 66,72 26,72', dark), shape('134,60 174,60 174,72 134,72', dark)],
  }[kind];

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220" stroke-linejoin="miter">`
    + part(5, 0, 0, 90, `<polygon points="100,4 128,52 186,40 160,100 196,140 140,150 150,210 100,180 50,210 60,150 4,140 40,100 14,40 72,52" fill="${glow}" opacity="0.28"/>`)
    + part(3, -110, -30, -90, shape('68,80 6,34 18,78 10,84 30,104 22,112 70,122', trim))
    + part(3, 110, -30, 90, shape('132,80 194,34 182,78 190,84 170,104 178,112 130,122', trim))
    + part(1, -60, 100, -120, shape('72,138 96,138 92,196 70,196', main) + shape('62,194 94,194 96,212 56,212', dark) + wheel(66, 150))
    + part(1, 60, 100, 120, shape('104,138 128,138 130,196 108,196', main) + shape('106,194 138,194 144,212 104,212', dark) + wheel(114, 150))
    + part(1, 0, 90, 180, shape('74,122 126,122 130,142 70,142', dark))
    + part(1, -120, 20, 200, shape('52,82 72,80 70,124 54,126', dark) + shape('44,118 68,118 66,152 46,150', main) + shape('46,150 64,150 60,164 48,164', trim))
    + part(1, 120, 20, -200, shape('128,80 148,82 146,126 130,124', dark) + shape('132,118 156,118 154,150 134,152', main) + shape('136,150 154,150 152,164 140,164', trim))
    + part(1, 0, -100, -160, shape('64,72 136,72 128,124 72,124', main) + shape('72,80 96,80 94,100 76,100', glow)
      + shape('104,80 128,80 124,100 106,100', glow) + shape('80,106 120,106 116,120 84,120', trim))
    + part(1, 0, -130, 360, head + shape('84,40 92,32 108,32 116,40 114,66 106,74 94,74 86,66', dark)
      + shape('88,46 98,49 97,55 89,53', glow) + shape('112,46 102,49 103,55 111,53', glow) + shape('92,62 108,62 104,70 96,70', trim))
    + part(2, -90, -80, -180, shape('40,66 72,66 72,90 56,98 40,88', main) + shoulder[0])
    + part(2, 90, -80, 180, shape('160,66 128,66 128,90 144,98 160,88', main) + shoulder[1])
    + part(4, 80, -140, 270, shape('162,142 168,40 176,22 182,42 174,142', glow) + shape('156,140 184,140 184,148 156,148', trim) + shape('166,148 174,148 174,168 166,168', dark))
    + part(5, 0, -90, 0, shape('86,34 74,6 92,22 100,2 108,22 126,6 114,34', trim)
      + shape('100,84 110,94 100,104 90,94', '#fff'))
    + `</svg>`;
}

const svgUrl = svg => `data:image/svg+xml,${encodeURIComponent(svg)}`;
