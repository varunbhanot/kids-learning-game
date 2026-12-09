// Reads the frame headers of an MP3 so a test can say what rate a shipped clip really has, without trusting a file name.
const BITRATES = {
  1: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  2: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const RATES = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };

// { frames, minKbps, maxKbps, seconds } over every Layer III frame; throws when there is none.
export function mp3Rate(buf) {
  let i = 0;
  if (buf.length > 10 && buf.toString('latin1', 0, 3) === 'ID3') i = 10 + ((buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]);
  let frames = 0, min = Infinity, max = 0, seconds = 0;
  while (i + 4 <= buf.length) {
    const h = buf.readUInt32BE(i);
    const version = (h >> 19) & 3; // 3 MPEG-1, 2 MPEG-2, 0 MPEG-2.5
    const layer = (h >> 17) & 3; // 1 is Layer III
    const bi = (h >> 12) & 15;
    const si = (h >> 10) & 3;
    if (h >>> 21 !== 0x7ff || version === 1 || layer !== 1 || bi === 0 || bi === 15 || si === 3) { i += 1; continue; }
    const kbps = BITRATES[version === 3 ? 1 : 2][bi];
    const rate = RATES[version][si];
    const samples = version === 3 ? 1152 : 576;
    const length = Math.floor(((version === 3 ? 144 : 72) * kbps * 1000) / rate) + ((h >> 9) & 1);
    frames += 1; min = Math.min(min, kbps); max = Math.max(max, kbps); seconds += samples / rate;
    i += length;
  }
  if (!frames) throw new Error('no MP3 frames');
  return { frames, minKbps: min, maxKbps: max, seconds };
}
