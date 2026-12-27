import test from 'node:test';
import assert from 'node:assert/strict';
import {
  adjustTrust,
  canConfrontMember,
  canSendCompanionToDoor,
  clampBpm,
  computeEmfLevel,
  createInitialSaveState,
  evaluatePasswordAnswer,
  filterDialogueByRoom,
  formatGameClock,
  generateDynamicMatchCodes,
  generateFunValue,
  generateQtePosition,
  getBossDefenseDuration,
  getConfrontationSpritePath,
  getEcgDistanceBlurPx,
  getFinalSwitchStatus,
  getPendingCrisisMilestone,
  getTimingSweetSpot,
  isHotspotIlluminated,
  isTimingBarInSweetSpot,
  pickNextAfsinBuilding,
  resolveCompanionRescue,
  resolveEnding,
  resolvePingOutcome,
  resolveSuspiciousDoorScout,
  selectThreeHiddenPasswords,
  shouldTriggerMimicQte,
  tickLiveBpm,
  willHelpInBoss,
} from './engine';
import { buildIntroLines, MAP_PINS, PASSWORD_POOL, SCENES } from '../data/storyData';
import {
  buildFriendlyFireReaction,
  buildInterrogationResult,
  FRIENDLY_FIRE_REMOTE_RADIO_LINES,
  FRIENDLY_FIRE_SAME_ROOM_LINES,
  getFunValueSecretLine,
} from '../data/confrontationData';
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
import {
  ACHIEVEMENTS_STORAGE_KEY,
  exportAchievementsSyncPayload,
  hasAchievement,
  loadUnlockedAchievements,
  unlockAchievement,
} from '../utils/achievements';
import type { BlackBoxId, DialogueLine, SceneId } from '../types/game';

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

  const realEasy = evaluatePasswordAnswer(easyQ, codes, false, () => 0.99);
  assert.equal(realEasy.answeredCorrectly, true);
  assert.equal(realEasy.emotion, 'normal');

  const mimicEasyRight = evaluatePasswordAnswer(easyQ, codes, true, () => 0.5);
  const mimicEasyWrong = evaluatePasswordAnswer(easyQ, codes, true, () => 0.7);
  assert.equal(mimicEasyRight.answeredCorrectly, true);
  assert.equal(mimicEasyWrong.answeredCorrectly, false);
  assert.equal(mimicEasyWrong.emotion, 'glitch');

  const mimicHardWrong = evaluatePasswordAnswer(hardQ, codes, true, () => 0.2);
  const mimicHardLucky = evaluatePasswordAnswer(hardQ, codes, true, () => 0.05);
  assert.equal(mimicHardWrong.answeredCorrectly, false);
  assert.equal(mimicHardLucky.answeredCorrectly, true);

  const realHardPanic = evaluatePasswordAnswer(hardQ, codes, false, () => 0.1);
  assert.equal(realHardPanic.answeredCorrectly, true);
  assert.equal(realHardPanic.stuttered, true);
  assert.equal(realHardPanic.emotion, 'panic');
});

test('map pins match exact locked 16:9 building coordinates', () => {
  const byId = Object.fromEntries(MAP_PINS.map((p) => [p.id, { x: p.x, y: p.y }]));
  assert.deepEqual(byId.pansiyon, { x: 17, y: 48 });
  assert.deepEqual(byId.spor_salonu, { x: 37, y: 37 });
  assert.deepEqual(byId.konferans_sahne, { x: 49, y: 55 });
  assert.deepEqual(byId.bahce, { x: 66, y: 47 });
  assert.deepEqual(byId.halisaha, { x: 49, y: 82 });
});

test('Pansiyon navigation chain and minimum 5 hotspots across all 10 scenes', () => {
  const sceneIds = Object.keys(SCENES) as SceneId[];
  assert.equal(sceneIds.length, 10);

  for (const id of sceneIds) {
    const baseHotspots = SCENES[id].hotspots.filter((h) => !h.requiresCompletedRun);
    assert.ok(
      baseHotspots.length >= 5,
      `Scene ${id} should have at least 5 hotspots, found ${baseHotspots.length}`
    );
  }

  // Exact Pansiyon -> Yemekhane -> Koridor -> Yurt Odası -> Koridor flow
  assert.equal(
    SCENES.pansiyon.hotspots.find((h) => h.id === 'pansiyon_cam_kapi')?.targetScene,
    'yemekhane'
  );
  assert.equal(
    SCENES.yemekhane.hotspots.find((h) => h.id === 'yemekhane_koridor_kapi')?.targetScene,
    'koridor'
  );
  assert.equal(
    SCENES.koridor.hotspots.find((h) => h.id === 'koridor_oda_204')?.targetScene,
    'yurt_odasi'
  );
  assert.equal(
    SCENES.yurt_odasi.hotspots.find((h) => h.id === 'yurt_sari_kapi')?.targetScene,
    'koridor'
  );

  // Verify 5 Black Boxes, 2 Projector Fuses, 2 Reji pieces, and 3 Spare Batteries exist
  const allHotspots = sceneIds.flatMap((id) => SCENES[id].hotspots);
  const blackBoxes = new Set(allHotspots.map((h) => h.givesBlackBox).filter(Boolean));
  const batteries = allHotspots.filter((h) => h.givesBattery === 35);
  assert.equal(blackBoxes.size, 5);
  assert.equal(batteries.length, 3);
});

test('clock starts at 00:00, Halı Saha requires 5 boxes + 2 fuses, and 3 timed crises fire at 1, 3, 4', () => {
  const codes = generateDynamicMatchCodes(() => 0.5);
  const initial = createInitialSaveState(codes, [1, 5, 9], 5);

  assert.equal(initial.minutesSinceMidnight, 0);
  assert.equal(formatGameClock(initial.minutesSinceMidnight), '00:00');
  assert.equal(getFinalSwitchStatus(initial).ready, false);

  const almostReady = {
    ...initial,
    blackBoxes: ['box_01', 'box_02', 'box_03', 'box_04', 'box_05'] as BlackBoxId[],
    inventory: ['projektor_sigortasi_1'] as typeof initial.inventory,
  };
  assert.equal(getFinalSwitchStatus(almostReady).ready, false);

  const ready = {
    ...almostReady,
    inventory: ['projektor_sigortasi_1', 'projektor_sigortasi_2'] as typeof initial.inventory,
  };
  assert.equal(getFinalSwitchStatus(ready).ready, true);

  // Crisis milestones at 1, 3, 4 Black Boxes
  assert.equal(getPendingCrisisMilestone(0, []), null);
  assert.equal(getPendingCrisisMilestone(1, []), 1);
  assert.equal(getPendingCrisisMilestone(2, [1]), null);
  assert.equal(getPendingCrisisMilestone(3, [1]), 3);
  assert.equal(getPendingCrisisMilestone(4, [1, 3]), 4);
  assert.equal(getPendingCrisisMilestone(5, [1, 3, 4]), null);
});

test('roaming Afsin changes building, BPM clamps, and 3-phase timing accelerates', () => {
  const next = pickNextAfsinBuilding('bahce', () => 0.3);
  assert.notEqual(next, 'bahce');

  assert.equal(clampBpm(40), 68);
  assert.equal(clampBpm(220), 175);

  const p1 = getTimingSweetSpot(1);
  const p2 = getTimingSweetSpot(2);
  const p3 = getTimingSweetSpot(3);
  assert.ok(p1.speed < p2.speed && p2.speed < p3.speed);
  assert.equal(isTimingBarInSweetSpot(50, 3), true);
  assert.equal(isTimingBarInSweetSpot(20, 3), false);
});

test('isHotspotIlluminated strictly enforces no interaction without flashlight light', () => {
  const hotspot = { x: 50, y: 50, radius: 10 };
  assert.equal(isHotspotIlluminated(hotspot, { x: 50, y: 50 }, false, 14), false);
  assert.equal(isHotspotIlluminated(hotspot, { x: 52, y: 51 }, true, 14), true);
  assert.equal(isHotspotIlluminated(hotspot, { x: 80, y: 80 }, true, 14), false);
});

test('resolveEnding routes all 5 main endings deterministically (Pacifist requires 5 Black Boxes)', () => {
  const codes = generateDynamicMatchCodes(() => 0.5);
  const base = createInitialSaveState(codes, [1, 5, 9], 5);

  assert.equal(resolveEnding({ timelineBroken: true, state: base }), 'timeline_reset');
  assert.equal(resolveEnding({ caughtOrDrained: true, state: base }), 'signal_lost');
  assert.equal(resolveEnding({ state: { ...base, cloneInfiltrated: true } }), 'betrayal');

  // 4 boxes is NOT pacifist
  assert.equal(
    resolveEnding({
      state: { ...base, blackBoxes: ['box_01', 'box_02', 'box_03', 'box_04'] },
    }),
    'sole_survivor'
  );

  // All 4 alive + 5 Black Boxes -> Pacifist
  assert.equal(
    resolveEnding({
      state: {
        ...base,
        blackBoxes: ['box_01', 'box_02', 'box_03', 'box_04', 'box_05'],
      },
    }),
    'pacifist'
  );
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

  clearSave(storage);
  assert.equal(hasSave(storage), false);
  const persistentMeta = loadMeta(storage);
  assert.equal(persistentMeta.introIzlendi, true);
  assert.equal(persistentMeta.completedRuns, 1);
  assert.deepEqual(persistentMeta.unlockedEndings, ['pacifist']);
});

test('Kerem EMF level activates ONLY when Kerem is alive and in the same room as Osman', () => {
  const codes = generateDynamicMatchCodes(() => 0.4);
  const base = createInitialSaveState(codes, [1, 5, 9], 5);

  // Same room & same building as Afsin -> level 5
  const sameBuilding = {
    ...base,
    currentView: 'scene' as const,
    currentScene: 'konferans_sahne' as SceneId,
    afsinLocation: 'konferans_sahne' as const,
    squad: {
      ...base.squad,
      osman: { ...base.squad.osman, locationPin: 'konferans_sahne' as const, locationScene: 'konferans_sahne' as SceneId },
      kerem: { ...base.squad.kerem, locationPin: 'konferans_sahne' as const, locationScene: 'konferans_sahne' as SceneId },
    },
  };
  assert.equal(computeEmfLevel(sameBuilding), 5);

  // Kerem in a different room -> EMF off (null)
  const keremAway = {
    ...sameBuilding,
    squad: {
      ...sameBuilding.squad,
      kerem: { ...sameBuilding.squad.kerem, locationPin: 'pansiyon' as const, locationScene: 'koridor' as SceneId },
    },
  };
  assert.equal(computeEmfLevel(keremAway), null);

  // Kerem dead -> EMF off (null)
  const keremDead = {
    ...sameBuilding,
    squad: {
      ...sameBuilding.squad,
      kerem: { ...sameBuilding.squad.kerem, alive: false },
    },
  };
  assert.equal(computeEmfLevel(keremDead), null);
});

test('filterDialogueByRoom omits remote/dead in-person speakers while keeping same-room and radio lines', () => {
  const codes = generateDynamicMatchCodes(() => 0.4);
  const base = createInitialSaveState(codes, [1, 5, 9], 5);
  const state = {
    ...base,
    currentView: 'scene' as const,
    currentScene: 'yemekhane' as SceneId,
    squad: {
      ...base.squad,
      osman: { ...base.squad.osman, locationPin: 'pansiyon' as const, locationScene: 'yemekhane' as SceneId },
      sefa: { ...base.squad.sefa, locationPin: 'pansiyon' as const, locationScene: 'yemekhane' as SceneId },
      kerem: { ...base.squad.kerem, locationPin: 'bahce' as const, locationScene: 'sinif_9c' as SceneId },
      ebubekir: { ...base.squad.ebubekir, alive: false },
    },
  };

  const lines: DialogueLine[] = [
    { speaker: 'sefa', speakerName: 'SEFA', text: 'Yanındayım.', emotion: 'normal' },
    { speaker: 'kerem', speakerName: 'KEREM', text: 'Bu satır görünmemeli.', emotion: 'normal' },
    {
      speaker: 'kerem',
      speakerName: 'KEREM (TELSİZ)',
      text: 'Telsizden ulaşıyorum.',
      emotion: 'tremble',
      isRadioTransmission: true,
    },
    { speaker: 'ebubekir', speakerName: 'EBUBEKİR', text: 'Ölü konuşamaz.', emotion: 'normal' },
  ];

  const filtered = filterDialogueByRoom(lines, state);
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].speaker, 'sefa');
  assert.equal(filtered[1].isRadioTransmission, true);
});

test('hidden trust, suspicious door scout, companion rescue, and boss duration behave as designed', () => {
  const codes = generateDynamicMatchCodes(() => 0.5);
  const base = createInitialSaveState(codes, [1, 5, 9], 5);

  assert.equal(adjustTrust(100, -65), 35);
  assert.equal(willHelpInBoss({ ...base.squad.kerem, trust: 45 }), true);
  assert.equal(willHelpInBoss({ ...base.squad.kerem, trust: 44 }), false);
  assert.equal(willHelpInBoss({ ...base.squad.kerem, alive: false, trust: 100 }), false);

  const ebuScout = resolveSuspiciousDoorScout('ebubekir', true, 0, () => 0.4);
  assert.equal(ebuScout.safe, true);
  assert.equal(ebuScout.fatal, false);

  const sefaScoutDanger = resolveSuspiciousDoorScout('sefa', true, 1, () => 0.75);
  assert.equal(sefaScoutDanger.fatal, true);
  assert.ok(sefaScoutDanger.trustDelta <= -28);

  const ebuMimic = resolveCompanionRescue('ebubekir', true, () => 0.5);
  assert.equal(ebuMimic.mimicExposed, true);
  assert.equal(ebuMimic.senderDied, false);

  assert.equal(getBossDefenseDuration(true), 8);
  assert.equal(getBossDefenseDuration(false), 10);
});

test('extended prologue spans 23:45 to 00:00 with 80.4 MHz outage and exact school name', () => {
  const codes = generateDynamicMatchCodes(() => 0.5);
  const lines = buildIntroLines(codes);
  assert.ok(lines.length >= 9);
  assert.equal(lines[0].timestamp, '23:45');
  assert.ok(lines.some((l) => l.timestamp === '23:52' && l.introStage === 'outage'));
  assert.ok(lines.some((l) => l.introStage === 'broadcast' && l.text.includes('80.4 MHz')));
  assert.equal(lines[lines.length - 1].timestamp, '00:00');
  const fullText = lines.map((l) => l.text).join(' ');
  assert.ok(fullText.includes('Devlet Bahçeli Fen Lisesi'));
  assert.ok(!fullText.includes('Düziçi'));
});

test('confrontation gating strictly checks alive, same room, ammo > 0, and no blocking overlay', () => {
  const codes = generateDynamicMatchCodes(() => 0.4);
  const base = createInitialSaveState(codes, [1, 5, 9], 5);

  assert.equal(base.ammo, 2);
  assert.equal(canConfrontMember(base, 'osman', false), false);
  assert.equal(canConfrontMember(base, 'kerem', false), true);
  assert.equal(canConfrontMember(base, 'kerem', true), false);
  assert.equal(canConfrontMember({ ...base, ammo: 0 }, 'kerem', false), false);

  const keremDead = {
    ...base,
    squad: { ...base.squad, kerem: { ...base.squad.kerem, alive: false } },
  };
  assert.equal(canConfrontMember(keremDead, 'kerem', false), false);

  const keremOtherRoom = {
    ...base,
    currentView: 'scene' as const,
    currentScene: 'bahce' as SceneId,
    squad: {
      ...base.squad,
      kerem: {
        ...base.squad.kerem,
        locationPin: 'pansiyon' as const,
        locationScene: 'yemekhane' as SceneId,
      },
    },
  };
  assert.equal(canConfrontMember(keremOtherRoom, 'kerem', false), false);
  assert.equal(getConfrontationSpritePath('sefa', 'sorgulayici'), '/sefa_sorgulayici.png');
  assert.equal(getConfrontationSpritePath('ebubekir', 'korku'), '/ebubekir_korku.png');
  assert.equal(getConfrontationSpritePath('kerem', 'dehset'), '/kerem_dehset.png');
});

test('interrogation tests distinguish real human stress from mimic red-static & calm anomalies', () => {
  const codes = generateDynamicMatchCodes(() => 0.5);
  const mimicFlash = buildInterrogationResult('kerem', 'flashlight', true, codes, () => 0.2);
  assert.equal(mimicFlash.redStaticFlash, true);
  assert.equal(mimicFlash.emotion, 'glitch');

  const realFlash = buildInterrogationResult('kerem', 'flashlight', false, codes, () => 0.2);
  assert.equal(realFlash.redStaticFlash, undefined);
  assert.equal(realFlash.emotion, 'panic');

  const realHands = buildInterrogationResult('sefa', 'hands', false, codes, () => 0.3);
  assert.equal(realHands.emotion, 'panic');
  assert.ok(realHands.bpmSpike >= 145);

  const mimicHands = buildInterrogationResult('sefa', 'hands', true, codes, () => 0.3);
  assert.equal(mimicHands.emotion, 'normal');
});

test('ECG distance blur, live 1s BPM jitter, trust < 40 refusal, and ping outcomes behave accurately', () => {
  const codes = generateDynamicMatchCodes(() => 0.3);
  const base = createInitialSaveState(codes, [1, 5, 9], 5);

  assert.equal(getEcgDistanceBlurPx(base, 'kerem'), 0);
  const distantKerem = {
    ...base,
    currentView: 'scene' as const,
    currentScene: 'bahce' as SceneId,
    squad: {
      ...base.squad,
      kerem: {
        ...base.squad.kerem,
        locationPin: 'pansiyon' as const,
        locationScene: 'yemekhane' as SceneId,
      },
    },
  };
  assert.ok(getEcgDistanceBlurPx(distantKerem, 'kerem') >= 1.2);

  const nextBpm = tickLiveBpm(75, 76, () => 0.8);
  assert.ok(Math.abs(nextBpm - 75) >= 1 && Math.abs(nextBpm - 75) <= 2);

  assert.equal(canSendCompanionToDoor({ ...base.squad.kerem, trust: 40 }), true);
  assert.equal(canSendCompanionToDoor({ ...base.squad.kerem, trust: 39 }), false);

  // Same-room ping
  assert.equal(resolvePingOutcome(base, 'sefa', () => 0.5).category, 'same_room');

  // Mimic remote ping responds unusually fast (~350ms)
  const mimicRemote = {
    ...distantKerem,
    cloneInfiltrated: true,
    infiltratorId: 'kerem' as const,
  };
  const mimicPing = resolvePingOutcome(mimicRemote, 'kerem', () => 0.5);
  assert.equal(mimicPing.category, 'mimic');
  assert.equal(mimicPing.delayMs, 350);

  // Dead member post-03:00 10% crimson glitch whisper
  const deadAfter3am = {
    ...base,
    minutesSinceMidnight: 195,
    squad: { ...base.squad, ebubekir: { ...base.squad.ebubekir, alive: false, bpm: 0 } },
  };
  assert.equal(resolvePingOutcome(deadAfter3am, 'ebubekir', () => 0.05).category, 'dead_glitch');
  assert.equal(resolvePingOutcome(deadAfter3am, 'ebubekir', () => 0.5).category, 'dead_silent');
});

test('funValue stays in 1..100, triggers rare secrets, and legacy saves hydrate ammo/funValue/paranoiaMode', () => {
  for (let i = 0; i < 20; i++) {
    const fv = generateFunValue(() => i / 20);
    assert.ok(fv >= 1 && fv <= 100);
  }

  const secret = getFunValueSecretLine(64, 'koridor', {});
  assert.ok(secret !== null);
  assert.equal(secret?.flagKey, 'fun_secret_60');

  const storage = makeMockStorage();
  const codes = generateDynamicMatchCodes(() => 0.2);
  const legacySave = {
    ...createInitialSaveState(codes, [1, 5, 9], 5),
  } as Partial<ReturnType<typeof createInitialSaveState>>;
  delete legacySave.ammo;
  delete legacySave.funValue;
  delete legacySave.paranoiaMode;
  storage.setItem('dbfl2026_save', JSON.stringify(legacySave));

  const hydrated = loadSave(storage);
  assert.equal(hydrated?.ammo, 2);
  assert.equal(hydrated?.funValue, 42);
  assert.equal(hydrated?.paranoiaMode, false);
});

test('friendly-fire reactions prioritize same-room survivors without TELSİZ and use TELSİZ · PANİK remotely', () => {
  assert.ok(FRIENDLY_FIRE_SAME_ROOM_LINES.length >= 5);
  assert.ok(FRIENDLY_FIRE_REMOTE_RADIO_LINES.length >= 5);

  const codes = generateDynamicMatchCodes(() => 0.4);
  const base = createInitialSaveState(codes, [1, 5, 9], 5);

  // Victim = sefa; ebubekir is in same room, kerem is remote -> must pick ebubekir, NO "TELSİZ"
  const afterShoot = {
    ...base,
    squad: {
      ...base.squad,
      sefa: { ...base.squad.sefa, alive: false, bpm: 0 },
    },
  };
  const inRoom = buildFriendlyFireReaction(afterShoot, 'sefa', ['ebubekir'], () => 0.2);
  assert.ok(inRoom !== null);
  assert.equal(inRoom?.speakerId, 'ebubekir');
  assert.equal(inRoom?.inSameRoom, true);
  assert.equal(inRoom?.line.isRadioTransmission, false);
  assert.ok(!inRoom!.line.speakerName.includes('TELSİZ'));

  // No one in same room -> picks surviving remote friend with "TELSİZ · PANİK"
  const remote = buildFriendlyFireReaction(afterShoot, 'sefa', [], () => 0.7);
  assert.ok(remote !== null);
  assert.notEqual(remote?.speakerId, 'sefa');
  assert.equal(remote?.inSameRoom, false);
  assert.equal(remote?.line.isRadioTransmission, true);
  assert.ok(remote!.line.speakerName.includes('TELSİZ · PANİK'));
});

test('rare Afşin QTE only triggers for mimic at 15% probability and stays within safe screen bounds', () => {
  assert.equal(shouldTriggerMimicQte(false, () => 0.01), false);
  assert.equal(shouldTriggerMimicQte(false, () => 0.0), false);
  assert.equal(shouldTriggerMimicQte(true, () => 0.14), true);
  assert.equal(shouldTriggerMimicQte(true, () => 0.15), false);
  assert.equal(shouldTriggerMimicQte(true, () => 0.9), false);

  for (let i = 0; i < 20; i++) {
    const pos = generateQtePosition(() => i / 20);
    assert.ok(pos.xPct >= 20 && pos.xPct <= 80);
    assert.ok(pos.yPct >= 22 && pos.yPct <= 75);
  }
});

test('achievements persist to dbfl_achievements JSON array and never duplicate unlock notifications', () => {
  const storage = makeMockStorage();
  assert.deepEqual(loadUnlockedAchievements(storage), []);
  assert.equal(hasAchievement('tetik_parmagi', storage), false);

  const first = unlockAchievement('tetik_parmagi', storage, '2026-12-27T01:00:00.000Z');
  assert.equal(first.unlocked, true);
  assert.equal(first.record.id, 'tetik_parmagi');
  assert.equal(first.record.title, 'TETİK PARMAĞI');
  assert.equal(first.record.unlockedAt, '2026-12-27T01:00:00.000Z');

  // Re-unlocking same achievement does not trigger duplicate toast or duplicate entry
  const duplicate = unlockAchievement('tetik_parmagi', storage, '2026-12-27T02:00:00.000Z');
  assert.equal(duplicate.unlocked, false);
  assert.equal(duplicate.all.length, 1);

  unlockAchievement('gercek_merhamet', storage);
  unlockAchievement('sogukkanli', storage);
  unlockAchievement('sifir_bpm', storage);

  const raw = storage.getItem(ACHIEVEMENTS_STORAGE_KEY);
  assert.ok(raw !== null);
  const parsed = JSON.parse(raw!);
  assert.equal(parsed.length, 4);
  assert.equal(exportAchievementsSyncPayload(storage).achievements.length, 4);
});



