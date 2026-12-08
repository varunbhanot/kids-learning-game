// The look staged in the soft-look preview and approved: round "bubble" buttons, Mithu's purple outline,
// stickers cut out with a white edge. Values are the preview's names: button_shape bubble|pebble|tile,
// ink_outline on|off, sticker_look cutout|plain. Only the stylesheet and the sticker texture read them.
export const LOOK = { button_shape: 'bubble', ink_outline: 'on', sticker_look: 'cutout' };

if (typeof document !== 'undefined') {
  const root = document.documentElement;
  root.dataset.shape = LOOK.button_shape;
  root.dataset.ink = LOOK.ink_outline;
  root.dataset.sticker = LOOK.sticker_look;
}
