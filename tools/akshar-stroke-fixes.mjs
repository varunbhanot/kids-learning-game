// Hand corrections the font skeleton cannot make: the thick upper curve of अ, the dots and
// marks above the line (अं, अः, ङ, ओ, औ) and the tail of ई. Coordinates are in the same
// 0..1 frame the generator gives each akshar; they were read off tools/strokes-sheet.mjs.
const px = (list) => list.map(([x, y]) => [Math.round((x / 450) * 100) / 100, Math.round((y / 450) * 100) / 100]);
const dot = ([x, y]) => [[Math.round((x - 0.015) * 100) / 100, y], [Math.round((x + 0.015) * 100) / 100, y]];

// The अ shape in the frame of अ itself (pixels of a 450 px cell): upper curve, lower bowl, crossbar.
const A_UPPER = px([[95, 122], [130, 100], [175, 88], [215, 100], [232, 135], [215, 170], [165, 190]]);
const A_BOWL = px([[45, 215], [75, 285], [120, 335], [180, 345], [240, 315], [262, 270], [235, 225]]);
const A_BAR = px([[200, 205], [235, 225], [333, 220]]);

const vertical = (s) => (Math.abs(s[0][0] - s.at(-1)[0]) < 0.02 && Math.abs(s[0][1] - s.at(-1)[1]) > 0.2);
const MARKS = {
  'ओ': [px([[258, 75], [290, 68], [325, 90], [345, 125], [362, 165]])],
  'औ': [px([[258, 70], [300, 78], [335, 110], [352, 160]]), px([[262, 122], [300, 128], [335, 145]])],
  'अं': [dot([0.73, 0.16])],
  'अः': [dot([0.81, 0.45]), dot([0.81, 0.66])],
};

// body: the generated strokes without the top line. Returns the corrected body.
export function fixBody(letter, body, generatedA) {
  if (letter in MARKS || letter === 'अ' || letter === 'आ') {
    // map the अ shape onto this letter: anchored on the left tip and the end of the crossbar
    const [a0, b0] = [generatedA.strokes[0][0], generatedA.strokes[1].at(-1)];
    const [a, b] = [body[0][0], body[1].at(-1)];
    const s = (b[0] - a[0]) / (b0[0] - a0[0]);
    const map = (st) => st.map(([x, y]) => [Math.round((a[0] + s * (x - a0[0])) * 100) / 100, Math.round((a[1] + s * (y - a0[1])) * 100) / 100]);
    return [map(A_UPPER), map(A_BOWL), map(A_BAR), ...body.filter(vertical), ...(MARKS[letter] ?? [])];
  }
  if (letter === 'ङ') return [...body, dot([0.8, 0.5])];
  if (letter === 'ई') return [...body.filter((s) => s[0][1] < 0.7), px([[195, 315], [210, 330], [235, 360], [260, 390]])];
  return body;
}
