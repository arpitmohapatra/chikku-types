// Angular, robot-style icons, used by app.js for icons it swaps at runtime (mute state, level lock,
// final-level badge). index.html draws its own static icons in the same style.
const icon = (paths) => `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter">${paths}</svg>`;

const ICONS = {
  volumeOn: icon('<path d="M3 9h4l5-5v16l-5-5H3z"/><path d="m16 9 2 3-2 3"/><path d="m19 6 3 6-3 6"/>'),
  volumeOff: icon('<path d="M3 9h4l5-5v16l-5-5H3z"/><path d="m16 9 6 6"/><path d="m22 9-6 6"/>'),
  lock: icon('<path d="M5 11h14v7l-3 3H8l-3-3z"/><path d="M8 11V6l2-2h4l2 2v5"/><path d="M12 15v2"/>'),
  bot: icon('<path d="M5 7 3 2l6 3h6l6-3-2 5v9l-4 5H9l-4-5z"/><path d="m8 11 3 1"/><path d="m16 11-3 1"/><path d="M10 17h4"/>'),
};
