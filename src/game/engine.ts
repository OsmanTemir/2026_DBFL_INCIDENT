import { INITIAL_SQUAD, PASSWORD_POOL } from '../data/storyData';
import type {
  DynamicMatchCodes,
  EmotionMode,
  EndingId,
  Hotspot,
  PasswordQuestion,
  RadioCrisisState,
  SaveState,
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
  const teamNum = 10 + Math.floor(rng() * 89); // 10..98
  const freqInt = 78 + Math.floor(rng() * 14); // 78..91
  const freqDec = Math.floor(rng() * 9) + 1; // 1..9
  const blackoutMin = 11 + Math.floor(rng() * 18); // 00:11..00:28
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
 * 12'li havuzdan gizlice tam 1 Kolay + 1 Orta + 1 Zor seçer
 * ve Fisher-Yates ile karıştırır (zorluk seviyesi asla UI'da gösterilmez).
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

  // Fisher-Yates shuffle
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

/**
 * Gizli zorluk olasılık tablosu:
 * - Kolay: Afşin %65 doğru bilir; gerçek arkadaş %100 sakin ve doğru bilir.
 * - Orta: Afşin %35 doğru bilir; gerçek arkadaş %90 doğru bilir.
 * - Zor: Afşin sadece %10 doğru bilir; gerçek arkadaş %25 panikle titreyerek kekeler.
 */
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

  // Real teammate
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

  // Hard question for real friend: 25% panic stutter with trembling letters, 75% correct under stress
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

/**
 * Görünmeden Etkileşim Yok Kuralı:
 * Yalnızca fener AÇIKKEN ve huzmenin merkezi nesnenin menziline girdiğinde tıklanabilir.
 */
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

/** Saat formatlayıcı: 0 -> "00:00", 360 -> "06:00" */
export function formatGameClock(minutesSinceMidnight: number): string {
  const clamped = Math.max(0, Math.min(360, Math.floor(minutesSinceMidnight)));
  const hh = Math.floor(clamped / 60);
  const mm = clamped % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

export function deriveChapter(minutesSinceMidnight: number): 1 | 2 | 3 | 4 {
  if (minutesSinceMidnight < 90) return 1;
  if (minutesSinceMidnight < 180) return 2;
  if (minutesSinceMidnight < 255) return 3;
  return 4;
}

export function createRadioCrisis(
  callerId: SquadMemberId,
  isMimic: boolean,
  state: SaveState
): RadioCrisisState {
  const caller = state.squad[callerId];
  const actualGpsLocation = caller.locationLabel;

  if (isMimic) {
    const fakeLocations = [
      'Pansiyon Koridoru',
      'Okul Bahçesi',
      'Konferans Salonu',
      '9/C Sınıfı',
    ].filter((loc) => loc !== actualGpsLocation);
    const claimedLocation = fakeLocations[0] ?? 'Pansiyon Önü';
    return {
      callerId,
      isMimic: true,
      claimedLocation,
      actualGpsLocation,
      gpsChecked: false,
      passwordAsked: false,
      passwordReplyText: null,
      passwordReplyEmotion: 'tremble',
      openingMessage: `Osman... beni duyuyor musun? ${claimedLocation} tarafında kapı kapandı, fenerim söndü. Yanına geliyorum, kapıyı aç!`,
      openingEmotion: 'tremble',
    };
  }

  return {
    callerId,
    isMimic: false,
    claimedLocation: actualGpsLocation,
    actualGpsLocation,
    gpsChecked: false,
    passwordAsked: false,
    passwordReplyText: null,
    passwordReplyEmotion: 'normal',
    openingMessage: `Osman! ${actualGpsLocation} tarafındayım, arkamdan ayak sesleri geliyor! Beni yanına al, lütfen hattı kesme!`,
    openingEmotion: state.minutesSinceMidnight >= 240 ? 'panic' : 'tremble',
  };
}

export function createInitialSaveState(
  codes: DynamicMatchCodes,
  offeredPasswordIds: number[],
  selectedPasswordId: number
): SaveState {
  const squadCopy = {
    osman: { ...INITIAL_SQUAD.osman },
    kerem: { ...INITIAL_SQUAD.kerem },
    ebubekir: { ...INITIAL_SQUAD.ebubekir },
    sefa: { ...INITIAL_SQUAD.sefa },
  };

  return {
    version: 1,
    chapter: 1,
    minutesSinceMidnight: 15,
    battery: 100,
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
    encountersSurvived: 0,
  };
}

export interface EndingResolutionInput {
  timelineBroken?: boolean;
  caughtOrDrained?: boolean;
  state: SaveState;
}

/**
 * 5 Ana Son çözümleyicisi
 */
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
  const allBoxes = state.blackBoxes.length >= 3;

  if (allAlive && allBoxes) {
    return 'pacifist';
  }

  return 'sole_survivor';
}

export function isTimingBarInSweetSpot(cursorPct: number): boolean {
  return cursorPct >= 38 && cursorPct <= 62;
}
