export type ScreenState = 'title' | 'intro' | 'playing' | 'paused' | 'gameover';

export type ViewMode = 'map' | 'scene';

export type FlashlightControlMode = 'touch' | 'joystick';

export type EmotionMode = 'normal' | 'tremble' | 'panic' | 'glitch';

export type SpeakerId =
  | 'osman'
  | 'kerem'
  | 'ebubekir'
  | 'sefa'
  | 'afsin'
  | 'sistem'
  | 'telsiz';

export type SquadMemberId = 'osman' | 'kerem' | 'ebubekir' | 'sefa';

export type SceneId =
  | 'bahce'
  | 'okul_giris'
  | 'sinif_9c'
  | 'pansiyon'
  | 'koridor'
  | 'yemekhane'
  | 'yurt_odasi'
  | 'konferans_sahne'
  | 'konferans_koltuklar'
  | 'halisaha';

export type MapPinId =
  | 'bahce'
  | 'pansiyon'
  | 'konferans_sahne'
  | 'halisaha'
  | 'spor_salonu';

export type PasswordDifficulty = 'easy' | 'medium' | 'hard';

export type EndingId =
  | 'pacifist'
  | 'sole_survivor'
  | 'betrayal'
  | 'signal_lost'
  | 'timeline_reset';

export type ItemId =
  | 'nobetci_anahtari'
  | 'projektor_sigortasi_1'
  | 'projektor_sigortasi_2'
  | 'reji_parca_1'
  | 'reji_parca_2';

export type BlackBoxId = 'box_01' | 'box_02' | 'box_03' | 'box_04' | 'box_05';

export interface DynamicMatchCodes {
  takimKodu: string;
  frekans: string;
  kesintiSaati: string;
  tersKelime: string;
  tersKelimeTers: string;
  sacmaKelime: string;
  protokolKodu: string;
  secretFreqCode: string;
}

export interface PasswordQuestion {
  id: number;
  difficulty: PasswordDifficulty;
  question: string;
  getExpectedAnswer: (codes: DynamicMatchCodes) => string;
  wrongMimicAnswers: string[];
  stutterFormatter?: (answer: string) => string;
}

export interface SquadMemberState {
  id: SquadMemberId;
  name: string;
  role: string;
  portrait: string;
  alive: boolean;
  bpm: number;
  trust: number; // Hidden moral/trust score (0..100, starts at 100)
  locationLabel: string;
  locationPin: MapPinId;
  locationScene: SceneId;
  signalLostAt?: string;
  isMimicRevealed?: boolean;
  scoutDangerCount?: number;
}

export interface DialogueLine {
  speaker: SpeakerId;
  speakerName: string;
  portrait?: string;
  text: string;
  emotion: EmotionMode;
  isMimicVoice?: boolean;
  timestamp?: string;
  introStage?: 'pre_outage' | 'outage' | 'broadcast' | 'oath';
  isRadioTransmission?: boolean;
}

export interface DialogueChoice {
  id: string;
  label: string;
  sublabel?: string;
  danger?: boolean;
}

export interface DialogueSession {
  lines: DialogueLine[];
  currentIndex: number;
  choices?: DialogueChoice[];
  onChoiceAction?: string;
  onCompleteAction?: string;
}

export interface Hotspot {
  id: string;
  label: string;
  actionTag: '[İNCELE]' | '[AL]' | '[GİR]' | '[TAK]' | '[AÇ]';
  x: number; // percentage 0..100 inside 16:9 frame
  y: number; // percentage 0..100 inside 16:9 frame
  radius: number; // percentage hit radius
  targetScene?: SceneId;
  suspiciousDoor?: boolean;
  suspiciousHint?: string;
  requiresItem?: ItemId;
  lockedMessage?: string;
  givesItem?: ItemId;
  givesBlackBox?: BlackBoxId;
  givesBattery?: number; // e.g. 35 for spare battery
  bpmDelta?: number; // pulse impact on interaction
  setsFlag?: string;
  hideIfFlag?: string;
  requiresFlag?: string;
  requiresCompletedRun?: boolean;
  triggersTerminal?: boolean;
  isLockedSideDoor?: boolean;
  inspectLines?: (state: SaveState) => DialogueLine[];
  timeCostMinutes?: number;
}

export interface SceneDefinition {
  id: SceneId;
  title: string;
  subtitle: string;
  image: string;
  mapPin: MapPinId;
  backScene?: SceneId;
  turnAroundScene?: SceneId;
  turnAroundLabel?: string;
  isPitchBlackWithoutFlag?: string;
  hotspots: Hotspot[];
}

export interface MapPinDefinition {
  id: MapPinId;
  label: string;
  shortCode: string;
  x: number; // % inside 16:9 map
  y: number; // % inside 16:9 map
  entryScene?: SceneId;
  isLockedBuilding?: boolean;
  lockedWarning?: string;
}

export interface RadioCrisisState {
  crisisIndex: number; // 1, 2, or 3
  callerId: SquadMemberId;
  isMimic: boolean;
  claimedLocation: string;
  claimedPin: MapPinId;
  claimedScene: SceneId;
  actualGpsLocation: string;
  actualGpsPin: MapPinId;
  actualGpsScene: SceneId;
  gpsChecked: boolean;
  passwordAsked: boolean;
  passwordReplyText: string | null;
  passwordReplyEmotion: EmotionMode;
  openingMessage: string;
  openingEmotion: EmotionMode;
  durationSec: number; // 12 seconds decision countdown
}

export interface ActiveRescueMission {
  crisisIndex: number;
  targetMemberId: SquadMemberId;
  targetPin: MapPinId;
  targetScene: SceneId;
  targetLabel: string;
  isMimic: boolean;
  secondsLeft: number;
  totalSeconds: number;
}

export interface SuspiciousDoorPrompt {
  hotspotId: string;
  doorLabel: string;
  targetScene: SceneId;
  soundHint: string;
}

export interface FlatlineDeathEvent {
  memberId: SquadMemberId;
  memberName: string;
  portrait: string;
  lastWords: string;
  currentBpm: number;
  reason: string;
}

export interface AfsinEncounterState {
  type: 'darkness' | 'timing' | 'boss';
  context: 'corridor' | 'konferans' | 'halisaha' | 'roaming' | 'ambush';
  totalPhases: number; // 3 for Halı Saha boss finale, 1 otherwise
  startedAt: number;
}

export type ConfrontationTargetId = 'kerem' | 'ebubekir' | 'sefa';

export interface ConfrontationState {
  targetId: ConfrontationTargetId;
  isMimic: boolean;
  sceneImage: string;
  sceneTitle: string;
}

export interface PingToast {
  id: number;
  memberId: SquadMemberId;
  speakerName: string;
  portrait?: string;
  text: string;
  emotion: EmotionMode;
  isGlitch?: boolean;
  isNoReply?: boolean;
}

export interface SaveState {
  version: number;
  chapter: 1 | 2 | 3 | 4;
  minutesSinceMidnight: number; // Starts at 0 (00:00)
  battery: number; // 0..100
  ammo: number; // 0..2 confrontation rounds
  funValue: number; // 1..100 Undertale-style hidden run seed
  paranoiaMode: boolean; // Activated if player shoots a real squadmate
  currentView: ViewMode;
  currentScene: SceneId;
  flashlightOn: boolean;
  controlMode: FlashlightControlMode;
  splitDecision: 'undecided' | 'together' | 'split';
  cloneInfiltrated: boolean;
  infiltratorId: SquadMemberId | null;
  selectedPasswordId: number;
  offeredPasswordIds: number[];
  codes: DynamicMatchCodes;
  inventory: ItemId[];
  blackBoxes: BlackBoxId[];
  flags: Record<string, boolean>;
  squad: Record<SquadMemberId, SquadMemberState>;
  visitedScenes: SceneId[];
  radioCrisesResolved: number;
  triggeredCrisisMilestones: number[]; // tracks 1, 3, 4 Black Box crisis triggers
  afsinLocation: MapPinId;
  encountersSurvived: number;
  activeRescue: ActiveRescueMission | null;
}

export interface MetaState {
  introIzlendi: boolean;
  completedRuns: number;
  unlockedEndings: EndingId[];
}

export interface EndingDefinition {
  id: EndingId;
  number: string;
  title: string;
  subtitle: string;
  badgeText: string;
  summary: string;
  epilogueLines: string[];
  accent: 'gold' | 'slate' | 'crimson' | 'blood' | 'cyan';
  unlockHint: string;
}

export type AchievementId =
  | 'tetik_parmagi'
  | 'gercek_merhamet'
  | 'sogukkanli'
  | 'sifir_bpm';

export interface UnlockedAchievement {
  id: AchievementId;
  title: string;
  unlockedAt: string;
}

export type BossFinaleChoice =
  | 'forgive_pacifist'
  | 'forgive_bitter'
  | 'shoot_kill'
  | 'flee';

export interface BossFinaleResult {
  choice: BossFinaleChoice;
  remainingBattery: number;
  ammoSpent: number;
}

