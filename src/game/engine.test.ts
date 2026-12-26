import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialSaveState,
  evaluatePasswordAnswer,
  formatGameClock,
  generateDynamicMatchCodes,
  isHotspotIlluminated,
  isTimingBarInSweetSpot,
  resolveEnding,
  selectThreeHiddenPasswords,
} from './engine';
import { PASSWORD_POOL } from '../data/storyData';
import {
  clearSave,
  hasSave,
  loadMeta,
  loadSave,
  markIntroWatched,
  recordEndingUnlocked,
  writeSave,
  type KeyValueStorage,
} from '../utils/storage';

function makeMockStorage(): KeyValueStorage {
  const store = new Map<string, string>();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };
}

test('generateDynamicMatchCodes creates valid dynamic match parameters and reversed word', () => {
  const codes = generateDynamicMatchCodes(() => 0.42);
  assert.match(codes.takimKodu, /^DB-\d{2}$/);
  assert.match(codes.frekans, /^\d{2}\.\d MHz$/);
  assert.match(codes.kesintiSaati, /^00:\d{2}$/);
  assert.match(codes.protokolKodu, /^[KDFBM]\d-\d{3}$/);
  assert.match(codes.secretFreqCode, /^\d{4}$/);
  assert.equal(
    codes.tersKelimeTers,
    Array.from(codes.tersKelime).reverse().join('')
  );
});

test('selectThreeHiddenPasswords always selects exactly 1 easy, 1 medium, and 1 hard question', () => {
  for (let seed = 0; seed < 15; seed++) {
    let s = seed + 1;
    const rng = () => {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
    const offered = selectThreeHiddenPasswords(rng);
    assert.equal(offered.length, 3);
    const difficulties = offered.map((q) => q.difficulty).sort();
    assert.deepEqual(difficulties, ['easy', 'hard', 'medium']);
  }
});

test('evaluatePasswordAnswer honors hidden difficulty probabilities and panic stutter', () => {
  const codes = generateDynamicMatchCodes(() => 0.25);
  const easyQ = PASSWORD_POOL.find((q) => q.difficulty === 'easy')!;
  const hardQ = PASSWORD_POOL.find((q) => q.difficulty === 'hard')!;

  // Easy: real friend always answers calmly and accurately
  const realEasy = evaluatePasswordAnswer(easyQ, codes, false, () => 0.99);
  assert.equal(realEasy.answeredCorrectly, true);
  assert.equal(realEasy.emotion, 'normal');

  // Easy: mimic knows at roll < 0.65, fails at roll >= 0.65
  const mimicEasyRight = evaluatePasswordAnswer(easyQ, codes, true, () => 0.5);
  const mimicEasyWrong = evaluatePasswordAnswer(easyQ, codes, true, () => 0.7);
  assert.equal(mimicEasyRight.answeredCorrectly, true);
  assert.equal(mimicEasyWrong.answeredCorrectly, false);
  assert.equal(mimicEasyWrong.emotion, 'glitch');

  // Hard: mimic fails at roll >= 0.10, knows at roll < 0.10
  const mimicHardWrong = evaluatePasswordAnswer(hardQ, codes, true, () => 0.2);
  const mimicHardLucky = evaluatePasswordAnswer(hardQ, codes, true, () => 0.05);
  assert.equal(mimicHardWrong.answeredCorrectly, false);
  assert.equal(mimicHardLucky.answeredCorrectly, true);

  // Hard: real friend panics & stutters when roll < 0.25
  const realHardPanic = evaluatePasswordAnswer(hardQ, codes, false, () => 0.1);
  assert.equal(realHardPanic.answeredCorrectly, true);
  assert.equal(realHardPanic.stuttered, true);
  assert.equal(realHardPanic.emotion, 'panic');
});

test('isHotspotIlluminated strictly enforces no interaction without flashlight light', () => {
  const hotspot = { x: 50, y: 50, radius: 10 };
  assert.equal(isHotspotIlluminated(hotspot, { x: 50, y: 50 }, false, 14), false);
  assert.equal(isHotspotIlluminated(hotspot, { x: 52, y: 51 }, true, 14), true);
  assert.equal(isHotspotIlluminated(hotspot, { x: 80, y: 80 }, true, 14), false);
});

test('formatGameClock formats midnight to 06:00 accurately', () => {
  assert.equal(formatGameClock(0), '00:00');
  assert.equal(formatGameClock(17), '00:17');
  assert.equal(formatGameClock(355), '05:55');
  assert.equal(formatGameClock(360), '06:00');
});

test('resolveEnding routes all 5 main endings deterministically', () => {
  const codes = generateDynamicMatchCodes(() => 0.5);
  const base = createInitialSaveState(codes, [1, 5, 9], 5);

  // 5. Timeline Reset
  assert.equal(resolveEnding({ timelineBroken: true, state: base }), 'timeline_reset');

  // 4. Signal Lost (battery 0 or caught)
  assert.equal(resolveEnding({ caughtOrDrained: true, state: base }), 'signal_lost');
  assert.equal(
    resolveEnding({ state: { ...base, battery: 0 } }),
    'signal_lost'
  );

  // 3. Betrayal / Clone Infiltrated
  assert.equal(
    resolveEnding({ state: { ...base, cloneInfiltrated: true } }),
    'betrayal'
  );

  // 1. Pacifist Full Rescue (4 alive + 3 Black Boxes)
  assert.equal(
    resolveEnding({
      state: { ...base, blackBoxes: ['box_01', 'box_02', 'box_03'] },
    }),
    'pacifist'
  );

  // 2. Sole Survivor (teammates lost)
  const soloState = {
    ...base,
    blackBoxes: ['box_01', 'box_02', 'box_03'] as ('box_01' | 'box_02' | 'box_03')[],
    squad: {
      ...base.squad,
      kerem: { ...base.squad.kerem, alive: false },
      ebubekir: { ...base.squad.ebubekir, alive: false },
      sefa: { ...base.squad.sefa, alive: false },
    },
  };
  assert.equal(resolveEnding({ state: soloState }), 'sole_survivor');
});

test('isTimingBarInSweetSpot validates center flash window', () => {
  assert.equal(isTimingBarInSweetSpot(50), true);
  assert.equal(isTimingBarInSweetSpot(38), true);
  assert.equal(isTimingBarInSweetSpot(62), true);
  assert.equal(isTimingBarInSweetSpot(15), false);
  assert.equal(isTimingBarInSweetSpot(88), false);
});

test('storage auto-save and permanent meta memory survive save clear', () => {
  const storage = makeMockStorage();
  const codes = generateDynamicMatchCodes(() => 0.3);
  const save = createInitialSaveState(codes, [1, 6, 10], 6);

  assert.equal(hasSave(storage), false);
  writeSave(save, storage);
  assert.equal(hasSave(storage), true);
  assert.equal(loadSave(storage)?.selectedPasswordId, 6);

  markIntroWatched(storage);
  const metaAfterEnd = recordEndingUnlocked('pacifist', storage);
  assert.equal(metaAfterEnd.introIzlendi, true);
  assert.equal(metaAfterEnd.completedRuns, 1);
  assert.deepEqual(metaAfterEnd.unlockedEndings, ['pacifist']);

  // Clearing run save must NEVER wipe meta
  clearSave(storage);
  assert.equal(hasSave(storage), false);
  const persistentMeta = loadMeta(storage);
  assert.equal(persistentMeta.introIzlendi, true);
  assert.equal(persistentMeta.completedRuns, 1);
  assert.deepEqual(persistentMeta.unlockedEndings, ['pacifist']);
});
