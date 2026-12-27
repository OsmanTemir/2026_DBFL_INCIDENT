import { INITIAL_SQUAD, PASSWORD_POOL, ROAMABLE_BUILDINGS } from '../data/storyData';
import type {
  DialogueLine,
  DynamicMatchCodes,
  EmotionMode,
  EndingId,
  Hotspot,
  MapPinId,
  PasswordQuestion,
  RadioCrisisState,
  SaveState,
  SceneId,
  SquadMemberId,
} from '../types/game';

export type Rng = () => number;

const REVERSIBLE_WORDS = ['SİNYAL', 'KAMPÜS', 'FENER', 'PANSİYON', 'GÖLGE', 'PROJE'];
const ABSURD_WORDS = [
  'Mavi Tost',
  'Çiğ Spagetti',
  'Kırık Zil',
  'Tuzlu Tebeşir',
  'Sıcak Silgi',
  'Mor Telsiz',
];

function pickOne<T>(items: T[], rng: Rng): T {
  const idx = Math.floor(rng() * items.length);
  return items[Math.min(items.length - 1, Math.max(0, idx))];
}

function reverseTurkishWord(word: string): string {
  return Array.from(word).reverse().join('');
}

export function generateDynamicMatchCodes(rng: Rng = Math.random): DynamicMatchCodes {
  const teamNum = 10 + Math.floor(rng() * 89);
  const freqInt = 78 + Math.floor(rng() * 14);
  const freqDec = Math.floor(rng() * 9) + 1;
  const blackoutMin = 11 + Math.floor(rng() * 18);
  const tersKelime = pickOne(REVERSIBLE_WORDS, rng);
  const sacmaKelime = pickOne(ABSURD_WORDS, rng);
  const protoLetter = pickOne(['K', 'D', 'F', 'B', 'M'], rng);
  const protoDigit = 1 + Math.floor(rng() * 9);
  const protoTail = 100 + Math.floor(rng() * 899);
  const secretFreqCode = String(1000 + Math.floor(rng() * 9000));

  return {
    takimKodu: `DB-${teamNum}`,
    frekans: `${freqInt}.${freqDec} MHz`,
    kesintiSaati: `00:${String(blackoutMin).padStart(2, '0')}`,
    tersKelime,
    tersKelimeTers: reverseTurkishWord(tersKelime),
    sacmaKelime,
    protokolKodu: `${protoLetter}${protoDigit}-${protoTail}`,
    secretFreqCode,
  };
}

/**
 * 12'li havuzdan gizlice tam 1 Kolay + 1 Orta + 1 Zor seçer ve karıştırır.
 */
export function selectThreeHiddenPasswords(rng: Rng = Math.random): PasswordQuestion[] {
  const easy = PASSWORD_POOL.filter((q) => q.difficulty === 'easy');
  const medium = PASSWORD_POOL.filter((q) => q.difficulty === 'medium');
  const hard = PASSWORD_POOL.filter((q) => q.difficulty === 'hard');

  const chosen: PasswordQuestion[] = [
    pickOne(easy, rng),
    pickOne(medium, rng),
    pickOne(hard, rng),
  ];

  for (let i = chosen.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = chosen[i];
    chosen[i] = chosen[j];
    chosen[j] = tmp;
  }

  return chosen;
}

export interface PasswordReplyResult {
  text: string;
  emotion: EmotionMode;
  answeredCorrectly: boolean;
  stuttered: boolean;
}

export function evaluatePasswordAnswer(
  question: PasswordQuestion,
  codes: DynamicMatchCodes,
  isMimic: boolean,
  rng: Rng = Math.random
): PasswordReplyResult {
  const expected = question.getExpectedAnswer(codes);
  const roll = rng();

  if (isMimic) {
    const mimicAccuracy =
      question.difficulty === 'easy'
        ? 0.65
        : question.difficulty === 'medium'
          ? 0.35
          : 0.1;

    if (roll < mimicAccuracy) {
      return {
        text: `${expected}... Tabii ki ${expected}. Şimdi hemen beni içeri al Osman.`,
        emotion: 'tremble',
        answeredCorrectly: true,
        stuttered: false,
      };
    }

    const wrong = pickOne(question.wrongMimicAnswers, rng);
    return {
      text: wrong,
      emotion: 'glitch',
      answeredCorrectly: false,
      stuttered: false,
    };
  }

  if (question.difficulty === 'easy') {
    return {
      text: `${expected}. Sakin ol Osman, gerçekten benim!`,
      emotion: 'normal',
      answeredCorrectly: true,
      stuttered: false,
    };
  }

  if (question.difficulty === 'medium') {
    if (roll < 0.9) {
      return {
        text: `${expected}! Telsiz cızırtılı ama doğru söyledim, lütfen gel!`,
        emotion: 'normal',
        answeredCorrectly: true,
        stuttered: false,
      };
    }
    return {
      text: 'Karanlıkta aklımdan uçtu... bekle, az önce koridorda bir şey gördüm, kafam karıştı!',
      emotion: 'tremble',
      answeredCorrectly: false,
      stuttered: true,
    };
  }

  if (roll < 0.25) {
    const stutterText = question.stutterFormatter
      ? question.stutterFormatter(expected)
      : `${expected.slice(0, 2)}... bekle... ${expected}!`;
    return {
      text: stutterText,
      emotion: 'panic',
      answeredCorrectly: true,
      stuttered: true,
    };
  }

  return {
    text: `${expected}! Zor sordun ama unutmadım, kapıyı aç!`,
    emotion: 'tremble',
    answeredCorrectly: true,
    stuttered: false,
  };
}

export function isHotspotIlluminated(
  hotspot: Pick<Hotspot, 'x' | 'y' | 'radius'>,
  lightPos: { x: number; y: number },
  flashlightOn: boolean,
  beamRadiusPct = 15
): boolean {
  if (!flashlightOn) return false;
  const dx = hotspot.x - lightPos.x;
  const dy = hotspot.y - lightPos.y;
  const dist = Math.hypot(dx, dy);
  return dist <= Math.max(hotspot.radius, beamRadiusPct);
}

export function formatGameClock(minutesSinceMidnight: number): string {
  const clamped = Math.max(0, Math.min(360, Math.floor(minutesSinceMidnight)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function deriveChapter(blackBoxCount: number, minutesSinceMidnight: number): 1 | 2 | 3 | 4 {
  if (blackBoxCount >= 4 || minutesSinceMidnight >= 180) return 4;
  if (blackBoxCount >= 2 || minutesSinceMidnight >= 90) return 3;
  if (blackBoxCount >= 1 || minutesSinceMidnight >= 30) return 2;
  return 1;
}

/** Dinamik Gezen Afşin: bir önceki binadan farklı yeni bir bina seçer */
export function pickNextAfsinBuilding(
  current: MapPinId,
  rng: Rng = Math.random
): MapPinId {
  const candidates = ROAMABLE_BUILDINGS.filter((b) => b !== current);
  return pickOne(candidates, rng);
}

/** Nabız sınırlandırıcı (68..175 BPM) */
export function clampBpm(bpm: number): number {
  return Math.max(68, Math.min(175, Math.round(bpm)));
}

/** 5 Kara Kutu + 2 Projektör Sigortası final gereksinim kontrolü */
export function getFinalSwitchStatus(state: SaveState): {
  ready: boolean;
  boxCount: number;
  fuseCount: number;
  rejiCount: number;
} {
  const boxCount = state.blackBoxes.length;
  const fuseCount =
    (state.inventory.includes('projektor_sigortasi_1') ? 1 : 0) +
    (state.inventory.includes('projektor_sigortasi_2') ? 1 : 0);
  const rejiCount =
    (state.inventory.includes('reji_parca_1') ? 1 : 0) +
    (state.inventory.includes('reji_parca_2') ? 1 : 0);

  return {
    ready: boxCount >= 5 && fuseCount >= 2,
    boxCount,
    fuseCount,
    rejiCount,
  };
}

/** 1., 3. ve 4. Kara Kutu sonrası tetiklenecek 12 saniyelik kriz kontrolü */
export function getPendingCrisisMilestone(
  blackBoxCount: number,
  triggeredMilestones: number[]
): number | null {
  const milestones = [1, 3, 4];
  for (const m of milestones) {
    if (blackBoxCount >= m && !triggeredMilestones.includes(m)) {
      return m;
    }
  }
  return null;
}

export function createRadioCrisis(
  crisisIndex: number,
  callerId: SquadMemberId,
  isMimic: boolean,
  state: SaveState
): RadioCrisisState {
  const caller = state.squad[callerId];
  const actualGpsLocation = caller.locationLabel;
  const actualGpsPin = caller.locationPin;
  const actualGpsScene = caller.locationScene;

  if (isMimic) {
    const allFakeOptions: Array<{ label: string; pin: MapPinId; scene: SceneId }> = [
      { label: 'Yurt Odası (Oda 204)', pin: 'pansiyon', scene: 'yurt_odasi' },
      { label: 'Pansiyon Yemekhanesi', pin: 'pansiyon', scene: 'yemekhane' },
      { label: 'Konferans Sahnesi', pin: 'konferans_sahne', scene: 'konferans_sahne' },
      { label: '9/C Sınıfı', pin: 'bahce', scene: 'sinif_9c' },
    ];
    const fakeOptions = allFakeOptions.filter(
      (opt) => opt.label !== actualGpsLocation && opt.pin !== state.squad.osman.locationPin
    );

    const chosenFake = fakeOptions[0] ?? {
      label: 'Pansiyon Yemekhanesi',
      pin: 'pansiyon' as MapPinId,
      scene: 'yemekhane' as SceneId,
    };

    return {
      crisisIndex,
      callerId,
      isMimic: true,
      claimedLocation: chosenFake.label,
      claimedPin: chosenFake.pin,
      claimedScene: chosenFake.scene,
      actualGpsLocation,
      actualGpsPin,
      actualGpsScene,
      gpsChecked: false,
      passwordAsked: false,
      passwordReplyText: null,
      passwordReplyEmotion: 'tremble',
      openingMessage: `Osman... beni duyuyor musun? ${chosenFake.label} kapısı kilitlendi, elektrik panosu yandı! Afşin yaklaşıyor, hemen buraya gel!`,
      openingEmotion: 'tremble',
      durationSec: 12,
    };
  }

  return {
    crisisIndex,
    callerId,
    isMimic: false,
    claimedLocation: actualGpsLocation,
    claimedPin: actualGpsPin,
    claimedScene: actualGpsScene,
    actualGpsLocation,
    actualGpsPin,
    actualGpsScene,
    gpsChecked: false,
    passwordAsked: false,
    passwordReplyText: null,
    passwordReplyEmotion: 'normal',
    openingMessage: `Osman! ${actualGpsLocation} kapısı üzerime kilitlendi, kablolar kopuk! Afşin koridorda yaklaşıyor, 50 saniyeden az vaktim var, hemen buraya koş!`,
    openingEmotion: state.squad.osman.bpm >= 120 ? 'panic' : 'tremble',
    durationSec: 12,
  };
}

/** Aynı odada bulunan canlı ekip arkadaşları */
export function isMemberInSameRoom(state: SaveState, id: SquadMemberId): boolean {
  const member = state.squad[id];
  if (!member || !member.alive) return false;
  if (id === 'osman') return true;
  if (state.currentView === 'map') {
    return member.locationPin === state.squad.osman.locationPin;
  }
  return member.locationScene === state.currentScene;
}

export function getCompanionsInRoom(state: SaveState): SquadMemberId[] {
  return (['kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).filter((id) =>
    isMemberInSameRoom(state, id)
  );
}

/** Gizli güven puanını 0..100 arasında günceller */
export function adjustTrust(current: number, delta: number): number {
  return Math.max(0, Math.min(100, Math.round(current + delta)));
}

/** Final Boss arenasında yardıma gelme eşiği (canlı + güven >= 45 + klon değil) */
export function willHelpInBoss(member: SaveState['squad'][SquadMemberId]): boolean {
  return member.alive && !member.isMimicRevealed && member.trust >= 45;
}

const ADJACENT_PINS: Record<MapPinId, MapPinId[]> = {
  pansiyon: ['konferans_sahne', 'spor_salonu'],
  spor_salonu: ['pansiyon', 'konferans_sahne'],
  konferans_sahne: ['pansiyon', 'bahce', 'halisaha'],
  bahce: ['konferans_sahne', 'halisaha'],
  halisaha: ['konferans_sahne', 'bahce'],
};

/**
 * Kerem (Telsiz & EMF Operatörü) canlı ve Osman'la aynı odadaysa 1..5 arası EMF seviyesi döner.
 * Kerem ayrıysa veya ölürse null döner (EMF çubuğu kapanır).
 */
export function computeEmfLevel(state: SaveState): number | null {
  if (!isMemberInSameRoom(state, 'kerem')) return null;
  const osmanPin = state.squad.osman.locationPin;
  if (state.afsinLocation === osmanPin) {
    return 5;
  }
  if (ADJACENT_PINS[osmanPin]?.includes(state.afsinLocation)) {
    return state.squad.osman.bpm >= 120 ? 4 : 3;
  }
  return state.squad.osman.bpm >= 130 ? 2 : 1;
}

/**
 * Konuma göre konuşma filtresi:
 * Oyuncu eşya aldığında veya nesne incelediğinde SADECE aynı odada bulunan arkadaşlar
 * normal diyalog kurar. Başka binadaki arkadaş yanındaymış gibi tepki vermez.
 */
export function filterDialogueByRoom(
  lines: import('../types/game').DialogueLine[],
  state: SaveState
): import('../types/game').DialogueLine[] {
  const filtered: import('../types/game').DialogueLine[] = [];

  for (const line of lines) {
    if (
      line.speaker === 'kerem' ||
      line.speaker === 'ebubekir' ||
      line.speaker === 'sefa'
    ) {
      const member = state.squad[line.speaker];
      if (!member.alive) continue;
      if (line.isRadioTransmission) {
        filtered.push(line);
        continue;
      }
      if (isMemberInSameRoom(state, line.speaker)) {
        filtered.push(line);
      }
      // Başka binadaki/odadaki arkadaş yanındaymış gibi tepki vermez -> atla
      continue;
    }
    filtered.push(line);
  }

  if (filtered.length > 0) return filtered;

  // Eğer tüm satırlar odada olmayan arkadaşlara aitse, Osman kendi gözlemini bildirir
  const first = lines[0];
  if (!first) return [];
  return [
    {
      speaker: 'osman',
      speakerName: 'OSMAN',
      portrait: '/profil_osman.jpg',
      text: first.text,
      emotion: first.emotion,
    },
  ];
}

export interface DoorScoutOutcome {
  safe: boolean;
  injured: boolean;
  fatal: boolean;
  trustDelta: number;
  bpmDelta: number;
  reportLine: string;
}

/** Şüpheli kapıya yanındaki birini önden yollama sonucu */
export function resolveSuspiciousDoorScout(
  memberId: SquadMemberId,
  afsinPresent: boolean,
  previousDangerCount = 0,
  rng: Rng = Math.random
): DoorScoutOutcome {
  const roll = rng();

  if (memberId === 'ebubekir') {
    const trustDelta = previousDangerCount >= 1 ? -8 : -2;
    if (!afsinPresent || roll < 0.88) {
      return {
        safe: true,
        injured: false,
        fatal: false,
        trustDelta,
        bpmDelta: afsinPresent ? 18 : 6,
        reportLine: afsinPresent
          ? 'Ebubekir kapıyı omzuyla yokladı! Karanlıkta bir gölge savruldu ama refleksiyle geri çekilip kapıyı tuttu — geçebiliriz!'
          : 'Ebubekir önden girip köşeleri kontrol etti. "Temiz Osman, sadece rüzgar cızırtısı. Gir."',
      };
    }
    return {
      safe: false,
      injured: true,
      fatal: false,
      trustDelta: -10,
      bpmDelta: 30,
      reportLine:
        'Ebubekir içeri adım atar atmaz kapı sertçe çarptı! Omzunu sıyırdı ama ayakta: "İçerideymiş... geri çekilmedim ama dikkatli ol!"',
    };
  }

  // Kerem veya Sefa öne sürüldüğünde güven belirgin düşer ve tehlike yüksektir
  const trustDelta = -18 - previousDangerCount * 10;
  if (!afsinPresent && roll < 0.72) {
    return {
      safe: true,
      injured: false,
      fatal: false,
      trustDelta,
      bpmDelta: 16,
      reportLine:
        memberId === 'kerem'
          ? 'Kerem tereddütle içeri baktı. "Temiz... ama neden hep beni öne sürüyorsun Osman?"'
          : 'Sefa kapıyı titreyen elle araladı. "Kimse yok... bir dahakine kendin baksan iyi olur."',
    };
  }

  if (afsinPresent && (roll >= 0.45 || previousDangerCount >= 1)) {
    const fatal = previousDangerCount >= 1 && roll >= 0.6;
    return {
      safe: false,
      injured: true,
      fatal,
      trustDelta: trustDelta - 10,
      bpmDelta: 42,
      reportLine: fatal
        ? 'Kapı aralandığı an karanlıktan uzun bir kol uzandı! İçeri çekildi ve kapı yüzümüze kapandı...'
        : 'İçerideki karanlık aniden üstüne atıldı! Güçlükle geri sıçradı, nefesi kesilmiş durumda ve sana güveni sarsıldı!',
    };
  }

  return {
    safe: true,
    injured: true,
    fatal: false,
    trustDelta,
    bpmDelta: 24,
    reportLine:
      'Kapı gıcırdayarak açıldığında soğuk bir darbe hissetti ve sendeledi. "Burası hiç tekin değil Osman!"',
  };
}

export interface CompanionRescueOutcome {
  rescued: boolean;
  senderDied: boolean;
  callerDied: boolean;
  mimicExposed: boolean;
  infiltrated: boolean;
  trustDelta: number;
}

/** Yardıma yanındaki başka bir arkadaşı gönderme sonucu */
export function resolveCompanionRescue(
  senderId: SquadMemberId,
  isMimic: boolean,
  rng: Rng = Math.random
): CompanionRescueOutcome {
  const roll = rng();

  if (isMimic) {
    if (senderId === 'ebubekir') {
      return {
        rescued: false,
        senderDied: false,
        callerDied: false,
        mimicExposed: true,
        infiltrated: false,
        trustDelta: 8,
      };
    }
    if (roll < 0.55) {
      return {
        rescued: false,
        senderDied: true,
        callerDied: false,
        mimicExposed: true,
        infiltrated: false,
        trustDelta: -15,
      };
    }
    return {
      rescued: false,
      senderDied: false,
      callerDied: false,
      mimicExposed: false,
      infiltrated: true,
      trustDelta: -10,
    };
  }

  if (senderId === 'ebubekir') {
    if (roll < 0.88) {
      return {
        rescued: true,
        senderDied: false,
        callerDied: false,
        mimicExposed: false,
        infiltrated: false,
        trustDelta: 12,
      };
    }
    return {
      rescued: false,
      senderDied: false,
      callerDied: true,
      mimicExposed: false,
      infiltrated: false,
      trustDelta: -10,
    };
  }

  if (roll < 0.52) {
    return {
      rescued: true,
      senderDied: false,
      callerDied: false,
      mimicExposed: false,
      infiltrated: false,
      trustDelta: 6,
    };
  }

  return {
    rescued: false,
    senderDied: false,
    callerDied: true,
    mimicExposed: false,
    infiltrated: false,
    trustDelta: -14,
  };
}

/** Sefa sağ ve güveni yüksekse Boss savunma turu 8 sn, aksi halde 10 sn sürer */
export function getBossDefenseDuration(sefaAssists: boolean): number {
  return sefaAssists ? 8 : 10;
}

/** 1..100 arası Undertale tarzı gizli funValue üretir */
export function generateFunValue(rng: Rng = Math.random): number {
  return 1 + Math.floor(rng() * 100);
}

/** Klon Yüzleşmesi ([YÜZLEŞ]) açılma koşulu: hayatta, aynı odada, mermi > 0 ve çakışan overlay yok */
export function canConfrontMember(
  state: SaveState,
  memberId: SquadMemberId,
  isBlockedByOverlay: boolean
): boolean {
  if (memberId === 'osman') return false;
  if (isBlockedByOverlay) return false;
  if (state.ammo <= 0) return false;
  const member = state.squad[memberId];
  if (!member || !member.alive) return false;
  return isMemberInSameRoom(state, memberId);
}

/** Şüpheli kapıda önden yollama güven kontrolü (Güven < 40 ise reddeder) */
export function canSendCompanionToDoor(
  member: SaveState['squad'][SquadMemberId]
): boolean {
  return member.alive && member.trust >= 40;
}

/**
 * Mesafe Bulanıklığı (EKG Sinyal Bozulması):
 * - Aynı odada: 0px (cam gibi net)
 * - Aynı bina / komşu bina: 1.3px
 * - Uzak bina: 2.1px
 */
export function getEcgDistanceBlurPx(
  state: SaveState,
  memberId: SquadMemberId
): number {
  if (memberId === 'osman') return 0;
  const member = state.squad[memberId];
  if (!member || !member.alive) return 0;
  if (isMemberInSameRoom(state, memberId)) return 0;

  const osmanPin = state.squad.osman.locationPin;
  if (member.locationPin === osmanPin) return 1.25;
  if (ADJACENT_PINS[osmanPin]?.includes(member.locationPin)) return 1.5;
  return 2.1;
}

/** Saniyelik canlı nabız dalgalanması (±1 veya ±2 BPM) */
export function tickLiveBpm(
  currentBpm: number,
  targetBaseline: number,
  rng: Rng = Math.random
): number {
  const stepMagnitude = rng() < 0.65 ? 1 : 2;
  let direction = rng() < 0.5 ? -1 : 1;
  if (currentBpm - targetBaseline >= 5) direction = -1;
  if (targetBaseline - currentBpm >= 5) direction = 1;
  return clampBpm(currentBpm + direction * stepMagnitude);
}

export interface PingResolution {
  delayMs: number;
  category:
    | 'same_room'
    | 'safe'
    | 'searching'
    | 'danger'
    | 'no_reply'
    | 'mimic'
    | 'dead_silent'
    | 'dead_glitch';
  attractsAfsin: boolean;
}

/** [PING] Telsiz yoklama davranış çözümleyicisi */
export function resolvePingOutcome(
  state: SaveState,
  memberId: SquadMemberId,
  rng: Rng = Math.random
): PingResolution {
  const member = state.squad[memberId];
  if (!member) {
    return { delayMs: 200, category: 'dead_silent', attractsAfsin: false };
  }

  // Ölü (0 BPM) arkadaşa ping
  if (!member.alive) {
    const isAfter3am = state.minutesSinceMidnight >= 180;
    if (isAfter3am && rng() < 0.1) {
      return { delayMs: 3000, category: 'dead_glitch', attractsAfsin: false };
    }
    return { delayMs: 450, category: 'dead_silent', attractsAfsin: false };
  }

  // Aynı odadaki arkadaş
  if (isMemberInSameRoom(state, memberId)) {
    return { delayMs: 260, category: 'same_room', attractsAfsin: false };
  }

  // Kılık değiştirmiş taklitçi (~350ms doğal olmayan hızda anında yanıt)
  const isMimicMember =
    state.cloneInfiltrated && state.infiltratorId === memberId;
  if (isMimicMember) {
    return { delayMs: 350, category: 'mimic', attractsAfsin: false };
  }

  // %15 ihtimalle cevap gelmez (3 sn kuru cızırtı -> [CEVAP YOK])
  if (rng() < 0.15) {
    return { delayMs: 3000, category: 'no_reply', attractsAfsin: false };
  }

  const delayMs = 1500 + Math.floor(rng() * 1500);
  const afsinNearMember =
    state.afsinLocation === member.locationPin || member.bpm >= 118;

  if (afsinNearMember) {
    return { delayMs, category: 'danger', attractsAfsin: true };
  }

  if (rng() < 0.5) {
    return { delayMs, category: 'searching', attractsAfsin: false };
  }

  return { delayMs, category: 'safe', attractsAfsin: false };
}

/** Klon yüzleşmesi tam boy şeffaf PNG yolu */
export function getConfrontationSpritePath(
  targetId: 'kerem' | 'ebubekir' | 'sefa',
  expression: 'sorgulayici' | 'korku' | 'dehset'
): string {
  return `/${targetId}_${expression}.png`;
}

export function createInitialSaveState(
  codes: DynamicMatchCodes,
  offeredPasswordIds: number[],
  selectedPasswordId: number,
  rng: Rng = Math.random
): SaveState {
  const squadCopy = {
    osman: { ...INITIAL_SQUAD.osman },
    kerem: { ...INITIAL_SQUAD.kerem },
    ebubekir: { ...INITIAL_SQUAD.ebubekir },
    sefa: { ...INITIAL_SQUAD.sefa },
  };

  return {
    version: 4,
    chapter: 1,
    minutesSinceMidnight: 0, // Saat 00:00'dan doğal başlar
    battery: 100,
    ammo: 2,
    funValue: generateFunValue(rng),
    paranoiaMode: false,
    currentView: 'map',
    currentScene: 'bahce',
    flashlightOn: true,
    controlMode: 'touch',
    splitDecision: 'undecided',
    cloneInfiltrated: false,
    infiltratorId: null,
    selectedPasswordId,
    offeredPasswordIds,
    codes,
    inventory: [],
    blackBoxes: [],
    flags: {},
    squad: squadCopy,
    visitedScenes: [],
    radioCrisesResolved: 0,
    triggeredCrisisMilestones: [],
    afsinLocation: 'konferans_sahne',
    encountersSurvived: 0,
    activeRescue: null,
  };
}

export interface EndingResolutionInput {
  timelineBroken?: boolean;
  caughtOrDrained?: boolean;
  state: SaveState;
}

/** 5 Ana Son çözümleyicisi (Pacifist için 4 sağ + 5 Kara Kutu) */
export function resolveEnding({
  timelineBroken = false,
  caughtOrDrained = false,
  state,
}: EndingResolutionInput): EndingId {
  if (timelineBroken) {
    return 'timeline_reset';
  }
  if (caughtOrDrained || state.battery <= 0 || !state.squad.osman.alive) {
    return 'signal_lost';
  }
  if (state.cloneInfiltrated) {
    return 'betrayal';
  }

  const allAlive = (['osman', 'kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).every(
    (id) => state.squad[id].alive
  );
  const allBoxes = state.blackBoxes.length >= 5;

  if (allAlive && allBoxes) {
    return 'pacifist';
  }

  return 'sole_survivor';
}

/** Aşamalı Boss Timing Barı orta hedef bölgesi */
export function getTimingSweetSpot(phase = 1): { min: number; max: number; speed: number } {
  if (phase >= 3) {
    return { min: 41, max: 59, speed: 205 };
  }
  if (phase === 2) {
    return { min: 39, max: 61, speed: 168 };
  }
  return { min: 36, max: 64, speed: 132 };
}

export function isTimingBarInSweetSpot(cursorPct: number, phase = 1): boolean {
  const { min, max } = getTimingSweetSpot(phase);
  return cursorPct >= min && cursorPct <= max;
}

/** Sorgulamada nadir %15 Afşin QTE hamlesi (gerçek arkadaşlarda ASLA tetiklenmez) */
export function shouldTriggerMimicQte(
  isMimic: boolean,
  rng: Rng = Math.random
): boolean {
  if (!isMimic) return false;
  return rng() < 0.15;
}

/** QTE [ATEŞ!] butonu için güvenli ekran koordinatları (X: %20-%80, Y: %22-%75) */
export function generateQtePosition(rng: Rng = Math.random): {
  xPct: number;
  yPct: number;
} {
  const xPct = 20 + rng() * 60;
  const yPct = 22 + rng() * 53;
  return {
    xPct: Math.round(xPct * 10) / 10,
    yPct: Math.round(yPct * 10) / 10,
  };
}

