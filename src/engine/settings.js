import { NUMBER_CAPS, DEFAULT_CAP } from './numeracy.js';

const KEY = 'mithu.settings.v1';
export const PLAY_MINUTE_CHOICES = [0, 1, 5, 10, 15, 20, 30];
export const DEFAULTS = { name: '', playMinutes: 15, order: 'jolly', language: 'en', numberCap: DEFAULT_CAP, focus: '', focusSince: 0, missions: true };

function storage() {
  try {
    const s = globalThis.localStorage;
    s.getItem('mithu.probe');
    return s;
  } catch {
    return null;
  }
}

export function loadSettings(s = storage()) {
  try {
    const data = JSON.parse(s?.getItem(KEY));
    const out = { ...DEFAULTS };
    if (data && typeof data === 'object') {
      if (typeof data.name === 'string') out.name = data.name.slice(0, 30);
      if (PLAY_MINUTE_CHOICES.includes(data.playMinutes)) out.playMinutes = data.playMinutes;
      if (data.order === 'jolly' || data.order === 'abc') out.order = data.order;
      if (NUMBER_CAPS.includes(data.numberCap)) out.numberCap = data.numberCap;
      if (data.language === 'en' || data.language === 'hi') out.language = data.language;
      if (typeof data.focus === 'string') out.focus = data.focus.slice(0, 20);
      if (Number.isInteger(data.focusSince)) out.focusSince = data.focusSince;
      if (typeof data.missions === 'boolean') out.missions = data.missions;
    }
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(settings, s = storage()) {
  try {
    s?.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* saving is best effort */
  }
}
