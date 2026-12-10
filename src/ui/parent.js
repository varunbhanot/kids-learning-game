import { PLAY_MINUTE_CHOICES } from '../engine/settings.js';
import { NUMBER_CAPS } from '../engine/numeracy.js';
import { ABC_ORDER } from '../data/phonics.js';
import { AKSHAR_ORDER } from '../data/akshar.js';
import { focusSpot } from '../engine/spots.js';
import { voiceStatus } from '../audio/voice.js';
import { saveClip, deleteClip, listClipKeys, getClip } from '../audio/clips.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function newGate(rng = Math.random) {
  const a = 12 + Math.floor(rng() * 8);
  const b = 6 + Math.floor(rng() * 4);
  return { question: `What is ${a} + ${b}?`, answer: a + b };
}

export function missingVoiceHelp(status) {
  const lines = [];
  if (!status.available) lines.push('This browser cannot speak. Try Safari or Chrome.');
  else {
    if (!status.en) lines.push('No on-device English voice was found (online voices are never used). On a Mac or iPad: Settings, Accessibility, Spoken Content, System Voice, Manage Voices, then add an English (India) voice.');
    if (!status.hi) lines.push("No on-device Hindi voice was found. Mithu's own Hindi lines still play, but a name or a line without a clip needs one. Add Hindi (India) in the same place, for example Lekha.");
  }
  return lines;
}

export async function recordClip(key, maxMs = 3000) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const stopped = new Promise((r) => { rec.onstop = r; });
  rec.start();
  setTimeout(() => rec.state !== 'inactive' && rec.stop(), maxMs);
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  await saveClip(key, new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
}

// The grown-up corner: a gate, then settings, recorder, what she has met and reset.
export function openParent(root, ctx) {
  const gate = newGate();
  root.classList.remove('hidden');
  const close = async () => { await ctx.onClose(); root.classList.add('hidden'); root.innerHTML = ''; };

  function showGate(msg = '') {
    root.innerHTML = `<div class="panel" role="dialog" aria-label="Grown-ups corner">
      <h2>For grown-ups</h2>
      <p>To open this corner, answer: <b data-testid="gate-question">${gate.question}</b></p>
      <input id="gate-answer" inputmode="numeric" autocomplete="off" aria-label="Answer">
      <p class="note" data-testid="gate-msg">${esc(msg)}</p>
      <button class="small primary" id="gate-go">Open</button> <button class="small" id="gate-cancel">Cancel</button></div>`;
    const input = root.querySelector('#gate-answer');
    const go = () => (Number(input.value.trim()) === gate.answer ? showPanel() : showGate('Not quite. Please try again.'));
    root.querySelector('#gate-go').onclick = go;
    input.onkeydown = (e) => e.key === 'Enter' && go();
    root.querySelector('#gate-cancel').onclick = close;
    input.focus();
  }

  async function showPanel(note = '') {
    const s = ctx.settings;
    // A focus older than a week no longer steers Mithu, so it shows as unset and choosing it again starts a fresh week.
    const live = focusSpot(s, ctx.today())?.id ?? '';
    const status = voiceStatus();
    const help = missingVoiceHelp(status);
    const keys = new Set(await listClipKeys());
    const clipRow = (l) => `<div class="clip" data-letter="${l}"><b>${l}</b>
        <button class="small" data-act="rec">Record</button>
        ${keys.has(l) ? '<button class="small" data-act="play">Play</button><button class="small" data-act="del">Delete</button>' : '<span class="note">none</span>'}</div>`;
    const know = (spot) => `<div data-testid="know-${esc(spot.title)}"><h4>${esc(spot.title)}</h4>${spot.view.played
      ? `<p class="note"><b>Known:</b> ${esc(spot.view.known || 'none yet')}<br><b>Learning:</b> ${esc(spot.view.learning || 'nothing yet')}<br><b>Next up:</b> ${esc(spot.view.next || 'nothing more yet')}<br><b>Often mixed up:</b> ${esc(spot.view.mixed || 'nothing yet')}</p>`
      : `<p class="note">Not played yet. Next up: ${esc(spot.view.next || 'nothing more yet')}</p>`}</div>`;
    const map = ctx.learningMap();
    const home = ctx.home();
    const minutes = (m) => (m === 1 ? '1 minute' : `${m} minutes`);
    const goalRow = (r) => {
      const where = r.spots.length
        ? `<b>Played in:</b> ${r.spots.map((sp) => `${esc(sp.name)} (${minutes(sp.minutes)} in the last 7 days)`).join(', ')}`
        : r.leftToYou ? '<b>Left to you:</b> a screen cannot judge this fairly.' : 'No play spot for this yet.';
      const v = r.view;
      const knows = v?.played
        ? `<br><b>Known:</b> ${esc(v.known || 'none yet')}<br><b>Learning:</b> ${esc(v.learning || 'nothing yet')}<br><b>Next up:</b> ${esc(v.next || 'nothing more yet')}<br><b>Often mixed up:</b> ${esc(v.mixed || 'nothing yet')}`
        : r.spots.length ? '<br>Not played yet.' : '';
      const eg = r.example ? `<br><b>At home (Balvatika 3, ${esc(r.example.competency)}):</b> she ${esc(r.example.words)}.` : '';
      return `<div data-testid="goal-${esc(r.code)}"><h4>${esc(r.code)} · ${esc(r.words)}</h4><p class="note">${where}${knows}${eg}</p></div>`;
    };
    root.innerHTML = `<div class="panel" role="dialog" aria-label="Grown-ups corner" data-testid="parent-panel">
      <h2>Grown-ups corner</h2>
      <p class="note" data-testid="parent-note">${esc(note)}</p>
      <label for="p-name">Her name (Mithu says it; it stays on this device)</label>
      <input id="p-name" value="${esc(s.name)}" maxlength="30">
      <label for="p-minutes">Play length</label>
      <select id="p-minutes">${PLAY_MINUTE_CHOICES.map((m) => `<option value="${m}" ${m === s.playMinutes ? 'selected' : ''}>${m === 0 ? 'Off (never wind down)' : m + (m === 1 ? ' minute' : ' minutes')}</option>`).join('')}</select>
      <label for="p-order">Phonics order</label>
      <select id="p-order"><option value="jolly" ${s.order === 'jolly' ? 'selected' : ''}>Jolly Phonics (s a t i p n first)</option><option value="abc" ${s.order === 'abc' ? 'selected' : ''}>A to Z</option></select>
      <label for="p-lang">Mithu speaks</label>
      <select id="p-lang"><option value="en" ${s.language === 'en' ? 'selected' : ''}>English</option><option value="hi" ${s.language === 'hi' ? 'selected' : ''}>Hindi (हिन्दी)</option></select>
      <label for="p-cap">Counting Farm numbers up to</label>
      <select id="p-cap">${NUMBER_CAPS.map((n) => `<option value="${n}" ${n === s.numberCap ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <p class="note">Numbers past 20 join only after the earlier ones feel easy to her.</p>
      <h3>Voices</h3>
      <p class="note">English: ${status.en ? esc(status.en.name + ' (' + status.en.lang + ')') : 'none'}. Hindi: ${status.hi ? esc(status.hi.name + ' (' + status.hi.lang + ')') : 'none'}.</p>
      ${help.map((h) => `<p class="warn" data-testid="voice-help">${esc(h)}</p>`).join('')}
      <h3>Record the sounds</h3>
      <p class="note">Mithu's voice cannot say a pure sound like "sss". Until you record one, Mithu says "s, as in sun". Tap Record, say the sound once (up to 3 seconds). Recordings stay on this device.</p>
      <div class="clips">${ABC_ORDER.map(clipRow).join('')}</div>
      <h3>Record the Hindi letters</h3>
      <p class="note">Say each akshar once, as its name (up to 3 seconds). Mithu plays your recording in Akshar Pond; until then her own Hindi voice says it.</p>
      <div class="clips" lang="hi">${AKSHAR_ORDER.map(clipRow).join('')}</div>
      <h3>What she knows</h3>
      <p class="note">An item is known once she gets it right on several different days (the day she learns it, the next day, 3 days on and a week on). Only you see this.</p>
      ${ctx.overview().map(know).join('')}
      <h3>Learning map</h3>
      <p class="note">What she has learned, by the goals of India's national curriculum for ages 3 to 8 (NCF-FS 2022, NCERT's Balvatika 3 level). Where a screen cannot judge fairly, the goal is yours, with an example of what it looks like at home.</p>
      <div data-testid="learning-map">${map.rows.map(goalRow).join('')}${map.note ? `<p class="warn" data-testid="colour-note">${esc(map.note)}</p>` : ''}</div>
      <h3>Try at home</h3>
      <p class="note" data-testid="home-idea">${esc(home.idea)}</p>
      <label for="p-missions">Goodnight mission</label>
      <select id="p-missions"><option value="on" ${s.missions ? 'selected' : ''}>On: Mithu says one small mission at sunset</option><option value="off" ${s.missions ? '' : 'selected'}>Off</option></select>
      ${s.missions ? `<p class="note" data-testid="home-mission">Tonight's mission: ${esc(home.mission)} Nothing checks it.</p>` : ''}
      <label for="p-focus">This week Mithu suggests</label>
      <select id="p-focus"><option value="" ${live ? '' : 'selected'}>The spot with the most skills due</option>${home.spots.map((sp) => `<option value="${esc(sp.id)}" ${live === sp.id ? 'selected' : ''}>${esc(sp.name)}</option>`).join('')}</select>
      <p class="note">She still chooses where to play. A set focus lasts a week.</p>
      <p class="note">Stickers: ${ctx.progress.stickers.length}</p>
      <div class="row"><button class="small" id="p-wake">Wake the island</button>
      <button class="small" id="p-reset">Reset her progress</button></div>
      <p><button class="small primary" id="p-save">Save and close</button></p></div>`;
    const q = (sel) => root.querySelector(sel);
    q('#p-save').onclick = () => {
      const next = { name: q('#p-name').value.trim(), playMinutes: Number(q('#p-minutes').value), order: q('#p-order').value, language: q('#p-lang').value, numberCap: Number(q('#p-cap').value), missions: q('#p-missions').value === 'on' };
      // Only a changed pick starts a week: saving with the live one shown leaves focus and its start day alone, and
      // an expired focus left showing as unset stays as it is rather than being cleared into a fresh suggestion.
      if (q('#p-focus').value !== live) Object.assign(next, { focus: q('#p-focus').value, focusSince: ctx.today() });
      ctx.setSettings(next);
      close();
    };
    q('#p-wake').onclick = () => { ctx.wake(); showPanel('The island is awake again.'); };
    let armed = false;
    q('#p-reset').onclick = () => {
      if (!armed) { armed = true; q('#p-reset').textContent = 'Tap again to erase everything she has met'; return; }
      ctx.reset();
      showPanel('Progress and stickers were erased.');
    };
    root.querySelectorAll('.clip').forEach((row) => {
      const letter = row.dataset.letter;
      row.onclick = async (e) => {
        const act = e.target.dataset?.act;
        if (!act) return;
        if (act === 'rec') {
          e.target.textContent = 'Recording…';
          try { await recordClip(letter); showPanel(`Saved the sound for ${letter}.`); }
          catch { showPanel('The microphone is not available. Allow it in the browser settings and try again.'); }
        } else if (act === 'play') {
          const blob = await getClip(letter);
          if (blob) { const a = new Audio(URL.createObjectURL(blob)); a.play().catch(() => {}); }
        } else if (act === 'del') { await deleteClip(letter); showPanel(`Deleted the sound for ${letter}.`); }
      };
    });
  }
  showGate();
}
