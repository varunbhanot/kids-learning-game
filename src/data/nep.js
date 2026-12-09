// The 13 curricular goals of the National Curriculum Framework for the Foundational Stage (NCF-FS 2022) and the
// competency codes under them, as NCERT's "Learning Outcomes at the Foundational Stage" lists them. Every item the
// game tracks carries one tag { goal, competency }; the grown-up corner's learning map groups what she has learned
// by goal. The child never sees any of this.
//
// Source of the example lines: that document's Balvatika 3 (UKG) column, paraphrased in plain words. A goal that
// a tap cannot judge fairly (kindness, calming down, fitness, helping, curiosity) is left to the grown-up and
// shows its example in the learning map instead of a score.

const goal = (code, words, domain, tracked, example) => ({ code, words, domain, tracked, example });

export const NEP_GOALS = [
  goal('CG-1', 'Healthy, safe habits', 'Physical', true, { competency: 'C-1.1', words: 'tries new food when offered' }),
  goal('CG-2', 'Sharp senses', 'Physical', true, null),
  goal('CG-3', 'Fit, flexible body', 'Physical', false, { competency: 'C-3.1', words: 'catches a large ball with two hands' }),
  goal('CG-4', 'Feelings', 'Socio-emotional', true, { competency: 'C-4.2', words: 'shows how she feels in words, gestures or drawings' }),
  goal('CG-5', 'Helping, seva', 'Socio-emotional', false, { competency: 'C-5.1', words: 'cleans own plate or tiffin after eating' }),
  goal('CG-6', 'Care for nature', 'Socio-emotional', true, { competency: 'C-6.1', words: 'shows joy in engaging with plants and animals nearby' }),
  goal('CG-7', 'Observing, reasoning', 'Cognitive', true, null),
  goal('CG-8', 'Maths', 'Cognitive', true, null),
  goal('CG-9', 'Talking, two languages', 'Language', true, { competency: 'C-9.1', words: 'listens to a short song or poem with attention and acts it out' }),
  goal('CG-10', 'Reading Hindi', 'Language', true, null),
  goal('CG-11', 'Reading English', 'Language', true, null),
  goal('CG-12', 'Art and music', 'Aesthetic', true, { competency: 'C-12.2', words: 'tells fast, medium and slow tempo while playing with voice, body or instruments' }),
  goal('CG-13', 'Attention, curiosity', 'Learning habits', false, { competency: 'C-13.3', words: 'shows curiosity and wonder exploring things from nature nearby' }),
];

export const goalByCode = (code) => NEP_GOALS.find((g) => g.code === code) ?? null;

// Every competency code found in that document. A tag's competency must be one of these and sit under its goal
// (C-8.3 under CG-8), so a mistyped tag fails a test instead of reaching the map.
export const COMPETENCY_CODES = [
  'C-1.1', 'C-1.2', 'C-1.3', 'C-1.5', 'C-2.1', 'C-2.4', 'C-2.5', 'C-2.6', 'C-3.1', 'C-3.2', 'C-3.3', 'C-3.4',
  'C-4.1', 'C-4.2', 'C-4.3', 'C-4.4', 'C-4.5', 'C-4.6', 'C-4.7', 'C-5.1', 'C-6.1', 'C-7.1', 'C-7.2', 'C-7.3',
  'C-8.1', 'C-8.2', 'C-8.3', 'C-8.4', 'C-8.5', 'C-8.6', 'C-8.7', 'C-8.8', 'C-8.9', 'C-8.10', 'C-8.11', 'C-8.12', 'C-8.13',
  'C-9.1', 'C-9.2', 'C-9.3', 'C-9.4', 'C-9.5', 'C-9.6', 'C-9.7',
  'C-10.1', 'C-10.2', 'C-10.3', 'C-10.4', 'C-10.5', 'C-10.6', 'C-10.7', 'C-10.8', 'C-10.9',
  'C-11.1', 'C-11.2', 'C-12.1', 'C-12.2', 'C-12.3', 'C-12.4', 'C-12.5', 'C-13.1', 'C-13.2', 'C-13.3', 'C-13.4',
];

export function tagIsValid(tag) {
  if (!tag || !goalByCode(tag.goal) || !COMPETENCY_CODES.includes(tag.competency)) return false;
  return tag.competency.startsWith(`C-${tag.goal.slice(3)}.`);
}

const tag = (goalCode, competency) => ({ goal: goalCode, competency });
const ENGLISH = tag('CG-11', 'C-11.1');
const HINDI_LETTER = tag('CG-10', 'C-10.1');
const HINDI_WORD = tag('CG-10', 'C-10.3');

// The tag of each subject (a list of items the engine tracks). Every item of a subject carries its tag; a spot
// added later registers its subjects' tags on its entry in engine/spots.js, which `tagOf` also reads.
export const SUBJECT_NEP = {
  phonics: ENGLISH, blend: ENGLISH,
  'rung:read': ENGLISH, 'rung:digraph': ENGLISH, 'rung:dwords': ENGLISH, 'rung:tricky': ENGLISH, 'rung:gphrase': ENGLISH,
  akshar: HINDI_LETTER, join: HINDI_WORD, matra: HINDI_WORD,
  'rung:words2': HINDI_WORD, 'rung:words3': HINDI_WORD, 'rung:matrashort': HINDI_WORD, 'rung:matralong': HINDI_WORD, 'rung:hphrase': HINDI_WORD,
  'farm:feed': tag('CG-8', 'C-8.3'), 'farm:numeral': tag('CG-8', 'C-8.5'), 'farm:compare': tag('CG-8', 'C-8.5'),
  'farm:add': tag('CG-8', 'C-8.6'), 'farm:take': tag('CG-8', 'C-8.6'), 'farm:pattern': tag('CG-8', 'C-8.2'), 'farm:shape': tag('CG-8', 'C-8.8'),
  'farm:neighbours': tag('CG-8', 'C-8.4'), 'farm:same': tag('CG-8', 'C-8.5'), 'farm:length': tag('CG-8', 'C-8.9'), 'farm:picture': tag('CG-8', 'C-8.8'),
  'farm:addten': tag('CG-8', 'C-8.6'), 'farm:tens': tag('CG-8', 'C-8.5'), 'farm:skip': tag('CG-8', 'C-8.3'),
};
