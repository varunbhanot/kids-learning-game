import { PLAY_MINUTE_CHOICES } from '../engine/settings.js';
import { NUMBER_CAPS } from '../engine/numeracy.js';
import { ABC_ORDER } from '../data/phonics.js';
import { AKSHAR_ORDER } from '../data/akshar.js';
import { voiceStatus } from '../audio/voice.js';
import { saveClip, deleteClip, listClipKeys, getClip } from '../audio/clips.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const FARM_NAMES = { feed: 'counting', numeral: 'numerals', compare: 'more or less', add: 'adding', take: 'taking away', pattern: 'patterns', shape: 'shapes' };
function farmSummary(progress) {
  const parts = Object.entries(FARM_NAMES).flatMap(([kind, name]) => {
    const sub = progress.subjects[`farm:${kind}`];
    if (!sub) return [];
    const steady = sub.introduced.filter((id) => sub.items[id].step === 2).length;
    return [`${name} ${steady} of ${sub.introduced.length} steady`];
  });
  return parts.length ? parts.join(', ') : 'not played yet';
}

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
    if (!status.hi) lines.push('No on-device Hindi voice was found. Add Hindi (India) in the same place, for example Lekha. Until then Mithu speaks English even when Hindi is chosen.');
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
    const status = voiceStatus();
    const help = missingVoiceHelp(status);
    const keys = new Set(await listClipKeys());
    const clipRow = (l) => `<div class="clip" data-letter="${l}"><b>${l}</b>
        <button class="small" data-act="rec">Record</button>
        ${keys.has(l) ? '<button class="small" data-act="play">Play</button><button class="small" data-act="del">Delete</button>' : '<span class="note">none</span>'}</div>`;
    const sub = ctx.progress.subjects.phonics;
    const met = sub ? sub.introduced.join(' ') : 'none yet';
    const steady = sub ? sub.introduced.filter((id) => sub.items[id].step === 2).join(' ') || 'none yet' : 'none yet';
    const ak = ctx.progress.subjects.akshar;
    const akMet = ak ? ak.introduced.join(' ') : 'none yet';
    const akSteady = ak ? ak.introduced.filter((id) => ak.items[id].step === 2).join(' ') || 'none yet' : 'none yet';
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
      <p class="note">Device voices cannot say a pure sound like "sss". Until you record one, Mithu says "s, as in sun". Tap Record, say the sound once (up to 3 seconds). Recordings stay on this device.</p>
      <div class="clips">${ABC_ORDER.map(clipRow).join('')}</div>
      <h3>Record the Hindi letters</h3>
      <p class="note">Say each akshar once, as its name (up to 3 seconds). Mithu plays your recording in Akshar Pond; until then the device's Hindi voice, or English with roman names, says it.</p>
      <div class="clips" lang="hi">${AKSHAR_ORDER.map(clipRow).join('')}</div>
      <h3>What she has met</h3>
      <p class="note">Sounds met: ${esc(met)}<br>Sounds steady: ${esc(steady)}<br>Aksharas met: ${esc(akMet)}<br>Aksharas steady: ${esc(akSteady)}<br>Counting Farm: ${esc(farmSummary(ctx.progress))}<br>Stickers: ${ctx.progress.stickers.length}</p>
      <div class="row"><button class="small" id="p-wake">Wake the island</button>
      <button class="small" id="p-reset">Reset her progress</button></div>
      <p><button class="small primary" id="p-save">Save and close</button></p></div>`;
    const q = (sel) => root.querySelector(sel);
    q('#p-save').onclick = () => {
      ctx.setSettings({ name: q('#p-name').value.trim(), playMinutes: Number(q('#p-minutes').value), order: q('#p-order').value, language: q('#p-lang').value, numberCap: Number(q('#p-cap').value) });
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
