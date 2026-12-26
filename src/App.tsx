import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CHAPTER_4_BREAKDOWN_LINES,
  HALLUCINATION_WHISPERS,
  PASSWORD_POOL,
  SCENES,
  SPLIT_DECISION_LINES,
} from './data/storyData';
import type {
  ActiveRescueMission,
  AfsinEncounterState,
  DialogueSession,
  DynamicMatchCodes,
  EndingId,
  FlatlineDeathEvent,
  Hotspot,
  MapPinDefinition,
  MetaState,
  PasswordQuestion,
  RadioCrisisState,
  SaveState,
  SceneId,
  ScreenState,
  SquadMemberId,
  SuspiciousDoorPrompt,
} from './types/game';
import {
  adjustTrust,
  clampBpm,
  computeEmfLevel,
  createInitialSaveState,
  createRadioCrisis,
  deriveChapter,
  evaluatePasswordAnswer,
  filterDialogueByRoom,
  generateDynamicMatchCodes,
  getCompanionsInRoom,
  getFinalSwitchStatus,
  getPendingCrisisMilestone,
  isMemberInSameRoom,
  pickNextAfsinBuilding,
  resolveCompanionRescue,
  resolveEnding,
  resolveSuspiciousDoorScout,
  selectThreeHiddenPasswords,
} from './game/engine';
import {
  clearSave,
  loadMeta,
  loadSave,
  markIntroWatched,
  recordEndingUnlocked,
  writeSave,
} from './utils/storage';
import { audioEngine } from './utils/audioEngine';
import { MainMenu } from './components/MainMenu';
import { IntroSequence } from './components/IntroSequence';
import { TopStatusBar } from './components/TopStatusBar';
import { SquadSidebar } from './components/SquadSidebar';
import { CampusMap } from './components/CampusMap';
import { FlashlightScene } from './components/FlashlightScene';
import { DialogueBox } from './components/DialogueBox';
import { RadioCrisisModal } from './components/RadioCrisisModal';
import { AfsinEncounterOverlay } from './components/AfsinEncounterOverlay';
import { HalisaBossArena } from './components/HalisaBossArena';
import { TimelineCodeModal } from './components/TimelineCodeModal';
import { SuspiciousDoorModal } from './components/SuspiciousDoorModal';
import { WirePuzzleModal } from './components/WirePuzzleModal';
import { FlatlineBannerOverlay } from './components/FlatlineBannerOverlay';
import { EndingScreen } from './components/EndingScreen';
import { ArchiveModal, PauseModal } from './components/ArchiveAndPauseModals';
import { RotateDeviceGuard } from './components/RotateDeviceGuard';

interface PendingRunSetup {
  codes: DynamicMatchCodes;
  offeredPasswords: PasswordQuestion[];
}

export default function App() {
  const [meta, setMeta] = useState<MetaState>(() => loadMeta());
  const [savedGameExists, setSavedGameExists] = useState<boolean>(
    () => loadSave() !== null
  );
  const [screen, setScreen] = useState<ScreenState>('title');
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [muted, setMuted] = useState(false);

  const [pendingSetup, setPendingSetup] = useState<PendingRunSetup | null>(null);
  const [state, setState] = useState<SaveState | null>(null);
  const [dialogue, setDialogue] = useState<DialogueSession | null>(null);
  const [radioCrisis, setRadioCrisis] = useState<RadioCrisisState | null>(null);
  const [encounter, setEncounter] = useState<AfsinEncounterState | null>(null);
  const [suspiciousDoor, setSuspiciousDoor] = useState<SuspiciousDoorPrompt | null>(
    null
  );
  const [wirePuzzleOpen, setWirePuzzleOpen] = useState(false);
  const [flatlineEvent, setFlatlineEvent] = useState<FlatlineDeathEvent | null>(
    null
  );
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [activeEnding, setActiveEnding] = useState<EndingId | null>(null);
  const [endingSnapshot, setEndingSnapshot] = useState<SaveState | null>(null);
  const [hallucinationText, setHallucinationText] = useState<string | null>(null);

  const lastRoamingCheckRef = useRef<number>(0);
  const flatlineTimersRef = useRef<number[]>([]);

  // Sync game state machine to body[data-state]
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  const clearFlatlineTimers = useCallback(() => {
    flatlineTimersRef.current.forEach((id) => window.clearTimeout(id));
    flatlineTimersRef.current = [];
  }, []);

  const commitState = useCallback((updater: (prev: SaveState) => SaveState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      writeSave(next);
      setSavedGameExists(true);
      return next;
    });
  }, []);

  const triggerEnding = useCallback(
    (endingId: EndingId, snapshot: SaveState) => {
      clearFlatlineTimers();
      const updatedMeta = recordEndingUnlocked(endingId);
      setMeta(updatedMeta);
      clearSave();
      setSavedGameExists(false);
      setDialogue(null);
      setRadioCrisis(null);
      setEncounter(null);
      setSuspiciousDoor(null);
      setWirePuzzleOpen(false);
      setFlatlineEvent(null);
      setTerminalOpen(false);
      setHallucinationText(null);
      setEndingSnapshot(snapshot);
      setActiveEnding(endingId);
      setScreen('gameover');
    },
    [clearFlatlineTimers]
  );

  /**
   * Canlı Telsiz Ölümü (168 -> 0 BPM Travması):
   * Boğuk çarpma sesi + kesik son cümle + sol panelde canlı 168->0 BPM düşüşü + flatline bip
   */
  const triggerLiveFlatlineDeath = useCallback(
    (
      memberId: SquadMemberId,
      memberName: string,
      portrait: string,
      lastWords: string,
      reason: string
    ) => {
      clearFlatlineTimers();
      audioEngine.playMuffledImpact();
      audioEngine.playStaticGlitch();

      setFlatlineEvent({
        memberId,
        memberName,
        portrait,
        lastWords,
        currentBpm: 168,
        reason,
      });

      const steps = [
        { delay: 320, bpm: 132 },
        { delay: 680, bpm: 88 },
        { delay: 1050, bpm: 41 },
        { delay: 1420, bpm: 14 },
        { delay: 1750, bpm: 0 },
      ];

      steps.forEach(({ delay, bpm }) => {
        const tid = window.setTimeout(() => {
          setFlatlineEvent((prev) =>
            prev && prev.memberId === memberId ? { ...prev, currentBpm: bpm } : prev
          );
          if (bpm === 0) {
            audioEngine.playFlatlineBeep(2.2);
            commitState((prev) => ({
              ...prev,
              squad: {
                ...prev.squad,
                osman: {
                  ...prev.squad.osman,
                  bpm: clampBpm(prev.squad.osman.bpm + 22),
                },
                [memberId]: {
                  ...prev.squad[memberId],
                  alive: false,
                  bpm: 0,
                  signalLostAt: SCENES[prev.currentScene]?.title ?? 'Bilinmiyor',
                },
              },
            }));
          }
        }, delay);
        flatlineTimersRef.current.push(tid);
      });

      const endTid = window.setTimeout(() => {
        setFlatlineEvent(null);
      }, 4100);
      flatlineTimersRef.current.push(endTid);
    },
    [clearFlatlineTimers, commitState]
  );

  const startNewRun = useCallback(() => {
    clearFlatlineTimers();
    const codes = generateDynamicMatchCodes();
    const offeredPasswords = selectThreeHiddenPasswords();
    clearSave();
    setSavedGameExists(false);
    setDialogue(null);
    setRadioCrisis(null);
    setEncounter(null);
    setSuspiciousDoor(null);
    setWirePuzzleOpen(false);
    setFlatlineEvent(null);
    setTerminalOpen(false);
    setHallucinationText(null);
    setActiveEnding(null);
    setEndingSnapshot(null);
    setPendingSetup({ codes, offeredPasswords });
    setScreen('intro');
  }, [clearFlatlineTimers]);

  const continueSavedRun = useCallback(() => {
    const loaded = loadSave();
    if (!loaded) {
      startNewRun();
      return;
    }
    setState(loaded);
    setDialogue(null);
    setRadioCrisis(null);
    setEncounter(null);
    setSuspiciousDoor(null);
    setWirePuzzleOpen(false);
    setFlatlineEvent(null);
    setTerminalOpen(false);
    setScreen('playing');
  }, [startNewRun]);

  // ?autostart=1 support for direct verification (optional &boss=1 jumps straight to Halı Saha Boss)
  const autostartHandledRef = useRef(false);
  useEffect(() => {
    if (autostartHandledRef.current) return;
    autostartHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const existing = loadSave();
      let initial = existing;
      if (!initial) {
        const codes = generateDynamicMatchCodes();
        const offered = selectThreeHiddenPasswords();
        initial = createInitialSaveState(
          codes,
          offered.map((q) => q.id),
          offered[0].id
        );
        const updatedMeta = markIntroWatched();
        setMeta(updatedMeta);
      }

      if (params.get('boss') === '1') {
        initial = {
          ...initial,
          currentView: 'scene',
          currentScene: 'halisaha',
          blackBoxes: ['box_01', 'box_02', 'box_03', 'box_04', 'box_05'],
          inventory: ['projektor_sigortasi_1', 'projektor_sigortasi_2'],
          flags: { ...initial.flags, projector_powered: true },
        };
        setEncounter({
          type: 'boss',
          context: 'halisaha',
          totalPhases: 3,
          startedAt: Date.now(),
        });
      }

      writeSave(initial);
      setSavedGameExists(true);
      setState(initial);
      setScreen('playing');
    }
  }, []);

  // Escape / P pause shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (
          screen === 'playing' &&
          !encounter &&
          !radioCrisis &&
          !terminalOpen &&
          !suspiciousDoor &&
          !wirePuzzleOpen
        ) {
          setScreen('paused');
        } else if (screen === 'paused') {
          setScreen('playing');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, encounter, radioCrisis, terminalOpen, suspiciousDoor, wirePuzzleOpen]);

  // Dinamik Gezen Afşin: her 28 saniyede bir haritada gizlice bina değiştirir
  useEffect(() => {
    if (screen !== 'playing' || !state || encounter) return;
    const interval = window.setInterval(() => {
      setState((prev) => {
        if (!prev) return prev;
        const nextBuilding = pickNextAfsinBuilding(prev.afsinLocation);
        const updated = { ...prev, afsinLocation: nextBuilding };
        writeSave(updated);
        return updated;
      });
    }, 28000);
    return () => window.clearInterval(interval);
  }, [screen, Boolean(state), Boolean(encounter)]);

  // Afşin Aynı Binada Belirtileri: nefes cızırtısı + Kerem yanındaysa EMF cızırtı uyarısı
  const afsinInCurrentBuilding = Boolean(
    state &&
      state.currentView === 'scene' &&
      SCENES[state.currentScene].mapPin === state.afsinLocation
  );

  useEffect(() => {
    if (
      screen !== 'playing' ||
      !state ||
      encounter ||
      radioCrisis ||
      flatlineEvent
    ) {
      return;
    }

    const emf = computeEmfLevel(state);
    if (!afsinInCurrentBuilding && (emf === null || emf < 4)) return;

    const interval = window.setInterval(() => {
      if (afsinInCurrentBuilding && Math.random() < 0.6) {
        audioEngine.playBreathStatic();
      }
      if (emf !== null && emf >= 4) {
        audioEngine.playEmfTick(emf);
      }
    }, 5200);

    return () => window.clearInterval(interval);
  }, [
    screen,
    afsinInCurrentBuilding,
    state?.afsinLocation,
    state?.currentScene,
    state?.squad.kerem.alive,
    state?.squad.kerem.locationScene,
    encounter,
    radioCrisis,
    flatlineEvent,
  ]);

  // 50 Saniyelik Canlı Kurtarma Koşusu Geri Sayımı (Map, Scene ve Kablo Bulmacasında işler!)
  useEffect(() => {
    if (
      screen !== 'playing' ||
      !state?.activeRescue ||
      encounter ||
      flatlineEvent
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      let expiredMission: ActiveRescueMission | null = null;
      let expiredMemberSnapshot: { name: string; portrait: string } | null = null;

      setState((prev) => {
        if (!prev || !prev.activeRescue) return prev;
        const nextSec = prev.activeRescue.secondsLeft - 1;
        if (nextSec <= 0) {
          expiredMission = prev.activeRescue;
          const target = prev.squad[prev.activeRescue.targetMemberId];
          expiredMemberSnapshot = { name: target.name, portrait: target.portrait };
          const cleared: SaveState = { ...prev, activeRescue: null };
          writeSave(cleared);
          return cleared;
        }
        if (nextSec <= 10) {
          audioEngine.playHeartbeat(1.15);
        }
        const ticked: SaveState = {
          ...prev,
          activeRescue: {
            ...prev.activeRescue,
            secondsLeft: nextSec,
          },
        };
        writeSave(ticked);
        return ticked;
      });

      if (expiredMission && expiredMemberSnapshot) {
        const mission = expiredMission as ActiveRescueMission;
        const memberSnap = expiredMemberSnapshot as { name: string; portrait: string };
        setWirePuzzleOpen(false);
        if (mission.isMimic) {
          audioEngine.playStaticGlitch();
          setDialogue({
            lines: [
              {
                speaker: 'telsiz',
                speakerName: 'PARAZİTLİ HAT',
                text: 'H4-HA-HA... BOŞA KOŞTUN OSMAN. ORADA KİMSE YOKTU...',
                emotion: 'glitch',
                isMimicVoice: true,
              },
            ],
            currentIndex: 0,
          });
        } else {
          triggerLiveFlatlineDeath(
            mission.targetMemberId,
            memberSnap.name,
            memberSnap.portrait,
            'Osman! Kapı kırılıyor— hayır, arkamda— yetiiiş—',
            '50 SANİYE DOLDU'
          );
        }
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    screen,
    Boolean(state?.activeRescue),
    encounter,
    flatlineEvent,
    triggerLiveFlatlineDeath,
  ]);

  // Pil Kıtlığı & Aktif Nabız
  useEffect(() => {
    if (
      screen !== 'playing' ||
      !state ||
      state.currentView !== 'scene' ||
      Boolean(dialogue) ||
      Boolean(radioCrisis) ||
      Boolean(encounter) ||
      Boolean(suspiciousDoor) ||
      Boolean(flatlineEvent) ||
      wirePuzzleOpen ||
      terminalOpen
    ) {
      return;
    }

    const drainPerSecond = state.splitDecision === 'together' ? 0.9 : 0.62;

    const interval = window.setInterval(() => {
      setState((prev) => {
        if (!prev) return prev;
        const nextBat = prev.flashlightOn
          ? Math.max(0, prev.battery - drainPerSecond)
          : prev.battery;

        const inAfsinBuilding =
          SCENES[prev.currentScene].mapPin === prev.afsinLocation;

        const bpmShift = !prev.flashlightOn
          ? 4
          : inAfsinBuilding
            ? 2
            : -1;

        const nextOsmanBpm = clampBpm(prev.squad.osman.bpm + bpmShift);

        const updated: SaveState = {
          ...prev,
          battery: nextBat,
          squad: {
            ...prev.squad,
            osman: {
              ...prev.squad.osman,
              bpm: nextOsmanBpm,
            },
          },
        };
        writeSave(updated);

        if (nextBat <= 0) {
          window.setTimeout(() => {
            triggerEnding('signal_lost', updated);
          }, 120);
        }

        if (nextOsmanBpm >= 135 && Math.random() < 0.22) {
          const msg =
            HALLUCINATION_WHISPERS[
              Math.floor(Math.random() * HALLUCINATION_WHISPERS.length)
            ];
          audioEngine.playRadioOpen();
          setHallucinationText(msg);
          window.setTimeout(() => setHallucinationText(null), 3200);
        }

        return updated;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [
    screen,
    state?.currentView,
    state?.flashlightOn,
    state?.splitDecision,
    dialogue,
    radioCrisis,
    encounter,
    suspiciousDoor,
    flatlineEvent,
    wirePuzzleOpen,
    terminalOpen,
    triggerEnding,
  ]);

  const handleIntroFinished = useCallback(() => {
    const updatedMeta = markIntroWatched();
    setMeta(updatedMeta);
  }, []);

  const handlePasswordSelected = useCallback(
    (passwordId: number) => {
      if (!pendingSetup) return;
      const initial = createInitialSaveState(
        pendingSetup.codes,
        pendingSetup.offeredPasswords.map((q) => q.id),
        passwordId
      );
      writeSave(initial);
      setSavedGameExists(true);
      setState(initial);
      setScreen('playing');
      setDialogue({
        lines: [
          {
            speaker: 'osman',
            speakerName: 'OSMAN',
            portrait: '/profil_osman.jpg',
            text: 'Parola kilitlendi. Saat 00:00. Haritadan binaları tarayıp 5 Kara Kutuyu ve 2 Projektör Sigortasını bulmalıyız. Yanımda olduğunuz sürece rolleriniz aktif olacak.',
            emotion: 'normal',
          },
        ],
        currentIndex: 0,
      });
    },
    [pendingSetup]
  );

  // Tek Kriz Kuyruğu: Aktif kurtarma, kriz, karşılaşma veya ölüm anı varken ASLA yeni kriz açma!
  const maybeTriggerMilestoneCrisis = useCallback(
    (nextState: SaveState): boolean => {
      if (
        radioCrisis ||
        encounter ||
        suspiciousDoor ||
        wirePuzzleOpen ||
        flatlineEvent ||
        nextState.activeRescue
      ) {
        return false;
      }

      const milestone = getPendingCrisisMilestone(
        nextState.blackBoxes.length,
        nextState.triggeredCrisisMilestones
      );
      if (milestone === null) return false;

      const candidates: SquadMemberId[] = (
        ['kerem', 'ebubekir', 'sefa'] as SquadMemberId[]
      ).filter((id) => nextState.squad[id].alive);
      if (candidates.length === 0) return false;

      const crisisIndex = nextState.triggeredCrisisMilestones.length + 1;
      const callerId = candidates[(crisisIndex - 1) % candidates.length];
      // Crisis 1: real rescue (or mimic 45%), Crisis 2: mimic 55%, Crisis 3: mimic 65%
      const isMimic =
        crisisIndex === 1
          ? Math.random() < 0.45
          : crisisIndex === 2
            ? Math.random() < 0.55
            : Math.random() < 0.65;

      // Ensure caller is in a separate building for a realistic rescue run
      let preparedState = nextState;
      const osmanPin = nextState.squad.osman.locationPin;
      if (nextState.squad[callerId].locationPin === osmanPin) {
        const allSpots: Array<{
          label: string;
          pin: MapPinDefinition['id'];
          scene: SceneId;
        }> = [
          { label: 'Pansiyon Yemekhanesi', pin: 'pansiyon', scene: 'yemekhane' },
          { label: 'Konferans Sahnesi', pin: 'konferans_sahne', scene: 'konferans_sahne' },
          { label: 'Okul Bahçesi', pin: 'bahce', scene: 'bahce' },
        ];
        const separateSpots = allSpots.filter((s) => s.pin !== osmanPin);
        const spot = separateSpots[0] ?? {
          label: 'Pansiyon Yemekhanesi',
          pin: 'pansiyon' as const,
          scene: 'yemekhane' as SceneId,
        };
        preparedState = {
          ...nextState,
          squad: {
            ...nextState.squad,
            [callerId]: {
              ...nextState.squad[callerId],
              locationLabel: spot.label,
              locationPin: spot.pin,
              locationScene: spot.scene,
            },
          },
        };
      }

      const crisis = createRadioCrisis(crisisIndex, callerId, isMimic, preparedState);
      commitState((prev) => ({
        ...prev,
        squad: {
          ...prev.squad,
          [callerId]: preparedState.squad[callerId],
        },
        triggeredCrisisMilestones: [...prev.triggeredCrisisMilestones, milestone],
      }));

      window.setTimeout(() => {
        setRadioCrisis(crisis);
      }, 450);
      return true;
    },
    [
      radioCrisis,
      encounter,
      suspiciousDoor,
      wirePuzzleOpen,
      flatlineEvent,
      commitState,
    ]
  );

  // Natural Clock Progression (+6 dk travel, +4 dk clue/event)
  const advanceClockAndPulse = useCallback(
    (base: SaveState, minutesDelta: number, bpmDelta = 0): SaveState => {
      const nextMinutes = Math.min(355, base.minutesSinceMidnight + minutesDelta);
      const nextChapter = deriveChapter(base.blackBoxes.length, nextMinutes);

      const nextSquad = { ...base.squad };
      nextSquad.osman = {
        ...nextSquad.osman,
        bpm: clampBpm(nextSquad.osman.bpm + bpmDelta),
      };
      (['kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).forEach((id) => {
        if (nextSquad[id].alive) {
          nextSquad[id] = {
            ...nextSquad[id],
            bpm: clampBpm(nextSquad[id].bpm + Math.round(bpmDelta * 0.5)),
          };
        }
      });

      const updated: SaveState = {
        ...base,
        minutesSinceMidnight: nextMinutes,
        chapter: nextChapter,
        squad: nextSquad,
      };

      // Chapter 2 Split Decision after visiting 2+ scenes (only if no active rescue/crisis)
      if (
        updated.splitDecision === 'undecided' &&
        updated.visitedScenes.length >= 2 &&
        !updated.activeRescue
      ) {
        window.setTimeout(() => {
          setDialogue({
            lines: SPLIT_DECISION_LINES,
            currentIndex: 0,
            choices: [
              {
                id: 'choose_together',
                label: 'BİRLİKTE KALALIM',
                sublabel: 'Tüm roller aktif — ama fener pili daha hızlı tükenir',
              },
              {
                id: 'choose_split',
                label: '2-2 BÖLÜNELİM',
                sublabel: 'Pil tasarrufu — ama ayrılanların rol gücü kapanır',
                danger: true,
              },
            ],
            onChoiceAction: 'split_decision',
          });
        }, 260);
      } else if (
        updated.blackBoxes.length >= 4 &&
        !updated.flags.seen_ch4_breakdown &&
        !updated.activeRescue
      ) {
        updated.flags = { ...updated.flags, seen_ch4_breakdown: true };
        window.setTimeout(() => {
          setDialogue({
            lines: filterDialogueByRoom(CHAPTER_4_BREAKDOWN_LINES, updated),
            currentIndex: 0,
          });
        }, 300);
      }

      return updated;
    },
    []
  );

  // Enter a scene (+6 dk natural region transition) and keep companions in sync
  const enterScene = useCallback(
    (sceneId: SceneId) => {
      const targetDef = SCENES[sceneId];
      commitState((prev) => {
        const visited = prev.visitedScenes.includes(sceneId)
          ? prev.visitedScenes
          : [...prev.visitedScenes, sceneId];

        const prevOsmanScene = prev.currentScene;
        const prevOsmanPin = prev.squad.osman.locationPin;
        const updatedSquad = { ...prev.squad };

        updatedSquad.osman = {
          ...updatedSquad.osman,
          locationLabel: targetDef.title,
          locationPin: targetDef.mapPin,
          locationScene: sceneId,
        };

        // Move companions who were currently with Osman (same room/pin) along with Osman,
        // EXCEPT anyone currently trapped in an activeRescue!
        (['kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).forEach((id) => {
          const member = updatedSquad[id];
          if (!member.alive) return;
          if (prev.activeRescue?.targetMemberId === id) return;
          const wasWithOsman =
            member.locationScene === prevOsmanScene ||
            (prev.currentView === 'map' && member.locationPin === prevOsmanPin);
          if (wasWithOsman) {
            updatedSquad[id] = {
              ...member,
              locationLabel: targetDef.title,
              locationPin: targetDef.mapPin,
              locationScene: sceneId,
            };
          }
        });

        const afsinHere = targetDef.mapPin === prev.afsinLocation;
        if (afsinHere) {
          audioEngine.playBreathStatic();
        }

        const moved: SaveState = {
          ...prev,
          currentView: 'scene',
          currentScene: sceneId,
          visitedScenes: visited,
          squad: updatedSquad,
        };

        return advanceClockAndPulse(moved, 6, afsinHere ? 10 : 0);
      });
    },
    [advanceClockAndPulse, commitState]
  );

  // Higher chance of /afsin_uzak.png sighting while sweeping flashlight inside Afşin's current building
  const handleLightMoveInScene = useCallback(() => {
    if (
      !state ||
      dialogue ||
      radioCrisis ||
      encounter ||
      suspiciousDoor ||
      wirePuzzleOpen ||
      flatlineEvent ||
      terminalOpen ||
      screen !== 'playing'
    ) {
      return;
    }
    if (!state.flashlightOn) return;
    // Do not interrupt active 50s rescue runs with random roaming encounters
    if (state.activeRescue) return;

    const now = Date.now();
    if (now - lastRoamingCheckRef.current < 5500) return;
    lastRoamingCheckRef.current = now;

    const currentPin = SCENES[state.currentScene].mapPin;
    if (currentPin !== state.afsinLocation) return;

    if (Math.random() < 0.24) {
      commitState((prev) => ({
        ...prev,
        squad: {
          ...prev.squad,
          osman: {
            ...prev.squad.osman,
            bpm: clampBpm(prev.squad.osman.bpm + 22),
          },
        },
      }));
      setEncounter({
        type: 'darkness',
        context: 'roaming',
        totalPhases: 1,
        startedAt: Date.now(),
      });
    }
  }, [
    state,
    dialogue,
    radioCrisis,
    encounter,
    suspiciousDoor,
    wirePuzzleOpen,
    flatlineEvent,
    terminalOpen,
    screen,
    commitState,
  ]);

  const handleSelectMapPin = useCallback(
    (pin: MapPinDefinition) => {
      if (pin.isLockedBuilding) {
        commitState((prev) => advanceClockAndPulse(prev, 4, 8));
        setDialogue({
          lines: [
            {
              speaker: 'osman',
              speakerName: 'OSMAN',
              portrait: '/profil_osman.jpg',
              text:
                pin.lockedWarning ||
                'Kapı içeriden sürgülenmiş. Arkasından metalik bir sürtünme sesi geliyor...',
              emotion: 'tremble',
            },
          ],
          currentIndex: 0,
        });
        return;
      }

      // Konferans Kapısı Suspicious Door check when entering Konferans for first time or Afşin inside
      if (
        pin.id === 'konferans_sahne' &&
        state &&
        !state.activeRescue &&
        (!state.flags.checked_konferans_door || state.afsinLocation === 'konferans_sahne')
      ) {
        audioEngine.playBreathStatic();
        setSuspiciousDoor({
          hotspotId: 'konferans_giris_kapisi',
          doorLabel: 'Konferans Salonu Giriş Kapısı',
          targetScene: 'konferans_sahne',
          soundHint:
            'Yuvarlak binanın çift kanatlı kapısının ardından kesik radyo cızırtısı ve yavaş ayak sesleri geliyor...',
        });
        return;
      }

      if (pin.entryScene) {
        enterScene(pin.entryScene);
      }
    },
    [advanceClockAndPulse, commitState, enterScene, state]
  );

  // Suspicious Door 3-Option Handlers
  const handleSuspiciousDoorEnterSelf = useCallback(() => {
    if (!suspiciousDoor || !state) return;
    const door = suspiciousDoor;
    setSuspiciousDoor(null);

    const targetPin = SCENES[door.targetScene].mapPin;
    const threatInside =
      state.afsinLocation === targetPin || Math.random() < 0.3;

    const companions = getCompanionsInRoom(state);
    commitState((prev) => {
      const nextSquad = { ...prev.squad };
      companions.forEach((id) => {
        nextSquad[id] = {
          ...nextSquad[id],
          trust: adjustTrust(nextSquad[id].trust, 10),
        };
      });
      if (threatInside) {
        nextSquad.osman = {
          ...nextSquad.osman,
          bpm: clampBpm(nextSquad.osman.bpm + 22),
        };
      }
      return {
        ...prev,
        battery: threatInside ? Math.max(8, prev.battery - 10) : prev.battery,
        flags: {
          ...prev.flags,
          checked_konferans_door:
            door.hotspotId === 'konferans_giris_kapisi'
              ? true
              : prev.flags.checked_konferans_door,
        },
        squad: nextSquad,
      };
    });

    enterScene(door.targetScene);

    if (threatInside) {
      audioEngine.playStaticGlitch();
      setDialogue({
        lines: [
          {
            speaker: 'osman',
            speakerName: 'OSMAN',
            portrait: '/profil_osman.jpg',
            text: 'Kapıyı ilk ben ittim— karanlıktan soğuk bir rüzgar ve parazit dalgası yüzüme çarptı! Fener pilim düştü ama ekip güvende.',
            emotion: 'panic',
          },
        ],
        currentIndex: 0,
      });
    }
  }, [suspiciousDoor, state, commitState, enterScene]);

  const handleSuspiciousDoorSendCompanion = useCallback(
    (memberId: SquadMemberId) => {
      if (!suspiciousDoor || !state) return;
      const door = suspiciousDoor;
      setSuspiciousDoor(null);

      const member = state.squad[memberId];
      const targetPin = SCENES[door.targetScene].mapPin;
      const afsinPresent = state.afsinLocation === targetPin;
      const outcome = resolveSuspiciousDoorScout(
        memberId,
        afsinPresent,
        member.scoutDangerCount ?? 0
      );

      commitState((prev) => ({
        ...prev,
        flags: {
          ...prev.flags,
          checked_konferans_door:
            door.hotspotId === 'konferans_giris_kapisi'
              ? true
              : prev.flags.checked_konferans_door,
        },
        squad: {
          ...prev.squad,
          [memberId]: {
            ...prev.squad[memberId],
            trust: adjustTrust(prev.squad[memberId].trust, outcome.trustDelta),
            bpm: clampBpm(prev.squad[memberId].bpm + outcome.bpmDelta),
            scoutDangerCount: (prev.squad[memberId].scoutDangerCount ?? 0) + 1,
          },
        },
      }));

      if (outcome.fatal) {
        triggerLiveFlatlineDeath(
          memberId,
          member.name,
          member.portrait,
          'Osman! Kapının arkasında— bırakmıyor— yardım et—',
          'TUZAĞA DÜŞTÜ'
        );
        return;
      }

      if (outcome.injured) {
        audioEngine.playStaticGlitch();
      } else {
        audioEngine.playClick();
      }

      enterScene(door.targetScene);
      setDialogue({
        lines: [
          {
            speaker: memberId,
            speakerName: member.name.toUpperCase(),
            portrait: member.portrait,
            text: outcome.reportLine,
            emotion: outcome.injured ? 'panic' : 'tremble',
          },
        ],
        currentIndex: 0,
      });
    },
    [suspiciousDoor, state, commitState, enterScene, triggerLiveFlatlineDeath]
  );

  // Hotspot interaction inside FlashlightScene
  const handleHotspotClick = useCallback(
    (hotspot: Hotspot) => {
      if (!state) return;

      // Locked side doors raise pulse & play rattle sound
      if (hotspot.isLockedSideDoor) {
        audioEngine.playLockedDoor();
        commitState((prev) =>
          advanceClockAndPulse(prev, 0, hotspot.bpmDelta ?? 12)
        );
        setDialogue({
          lines: [
            {
              speaker: 'sistem',
              speakerName: hotspot.label.toUpperCase(),
              text:
                hotspot.lockedMessage ||
                'Kapı içeriden kilitli. Zorlamaya rağmen açılmıyor.',
              emotion: 'tremble',
            },
          ],
          currentIndex: 0,
        });
        return;
      }

      // Secret DOSYA #00 terminal (Ending 5)
      if (hotspot.triggersTerminal) {
        audioEngine.playRadioOpen();
        setTerminalOpen(true);
        return;
      }

      // Metroidvania item lock check
      if (hotspot.requiresItem && !state.inventory.includes(hotspot.requiresItem)) {
        audioEngine.playLockedDoor();
        commitState((prev) =>
          advanceClockAndPulse(prev, 0, hotspot.bpmDelta ?? 8)
        );
        setDialogue({
          lines: [
            {
              speaker: 'osman',
              speakerName: 'OSMAN',
              portrait: '/profil_osman.jpg',
              text:
                hotspot.lockedMessage || 'Bu kilidi açmak için gerekli eşya eksik.',
              emotion: 'tremble',
            },
          ],
          currentIndex: 0,
        });
        return;
      }

      // Halı Saha Projector Switch: STRICTLY requires 5 Black Boxes + 2 Projector Fuses
      if (hotspot.setsFlag === 'try_power_projector') {
        const status = getFinalSwitchStatus(state);
        if (!status.ready) {
          audioEngine.playLockedDoor();
          const missingParts: string[] = [];
          if (status.boxCount < 5) {
            missingParts.push(`Kara Kutu (${status.boxCount}/5)`);
          }
          if (status.fuseCount < 2) {
            missingParts.push(`Projektör Sigortası (${status.fuseCount}/2)`);
          }
          setDialogue({
            lines: [
              {
                speaker: 'osman',
                speakerName: 'OSMAN',
                portrait: '/profil_osman.jpg',
                text: `Şalteri henüz açamıyoruz! Eksik olanlar: ${missingParts.join(' ve ')}. Hepsini tamamlayıp geri dönmeliyiz.`,
                emotion: 'tremble',
              },
            ],
            currentIndex: 0,
          });
          return;
        }

        audioEngine.playFlashBurst();
        commitState((prev) =>
          advanceClockAndPulse(
            { ...prev, flags: { ...prev.flags, projector_powered: true } },
            4,
            14
          )
        );
        const introBossLines = filterDialogueByRoom(
          [
            {
              speaker: 'sefa',
              speakerName: 'SEFA',
              portrait: '/profil_sefa.jpg',
              text: 'İki sigorta da oturdu, 5 Kara Kutu senkronize! Projektörler yanıyor... Kale önünde duruyor! Sinyal kutusunu joystick ile koruyup 3 kez flaş patlatmalıyız!',
              emotion: 'panic',
            },
          ],
          state
        );
        setDialogue({
          lines: introBossLines,
          currentIndex: 0,
          onCompleteAction: 'start_halisaha_finale',
        });
        return;
      }

      // Halı Saha final silhouette trigger -> Cinematic 3-Phase Boss Arena!
      if (hotspot.setsFlag === 'trigger_final_confrontation') {
        audioEngine.playHeartbeat(1.6);
        setEncounter({
          type: 'boss',
          context: 'halisaha',
          totalPhases: 3,
          startedAt: Date.now(),
        });
        return;
      }

      // Suspicious Door Choice before entering Yurt Odası / Yemekhane geçişi
      if (
        hotspot.suspiciousDoor &&
        hotspot.targetScene &&
        !state.activeRescue
      ) {
        audioEngine.playBreathStatic();
        setSuspiciousDoor({
          hotspotId: hotspot.id,
          doorLabel: hotspot.label,
          targetScene: hotspot.targetScene,
          soundHint:
            hotspot.suspiciousHint ||
            'Kapının arkasından bozuk bir cızırtı ve ağır nefes sesi geliyor...',
        });
        return;
      }

      // Standard Scene transition door (+6 dk)
      if (hotspot.targetScene) {
        audioEngine.playClick();
        enterScene(hotspot.targetScene);
        return;
      }

      // Item / Black Box / Spare Battery pickup or Clue Inspection (+4 dk)
      if (
        hotspot.givesItem ||
        hotspot.givesBlackBox ||
        hotspot.givesBattery ||
        hotspot.setsFlag ||
        hotspot.inspectLines
      ) {
        if (hotspot.givesItem || hotspot.givesBlackBox || hotspot.givesBattery) {
          audioEngine.playPickup();
        } else {
          audioEngine.playClick();
        }

        let updatedForCrisis: SaveState | null = null;
        commitState((prev) => {
          const nextInventory =
            hotspot.givesItem && !prev.inventory.includes(hotspot.givesItem)
              ? [...prev.inventory, hotspot.givesItem]
              : prev.inventory;
          const nextBoxes =
            hotspot.givesBlackBox && !prev.blackBoxes.includes(hotspot.givesBlackBox)
              ? [...prev.blackBoxes, hotspot.givesBlackBox]
              : prev.blackBoxes;
          const nextBattery = hotspot.givesBattery
            ? Math.min(100, prev.battery + hotspot.givesBattery)
            : prev.battery;
          const nextFlags = hotspot.setsFlag
            ? { ...prev.flags, [hotspot.setsFlag]: true }
            : prev.flags;

          const next = advanceClockAndPulse(
            {
              ...prev,
              inventory: nextInventory,
              blackBoxes: nextBoxes,
              battery: nextBattery,
              flags: nextFlags,
            },
            hotspot.timeCostMinutes ?? 4,
            hotspot.bpmDelta ?? 0
          );
          updatedForCrisis = next;
          return next;
        });

        // Konferans rear control booth triggers Afşin sighting once
        if (
          hotspot.id === 'konferans_kontrol_penceresi' &&
          !state.flags.checked_control_booth
        ) {
          const rawLines = hotspot.inspectLines ? hotspot.inspectLines(state) : [];
          setDialogue({
            lines: filterDialogueByRoom(rawLines, state),
            currentIndex: 0,
            onCompleteAction: 'start_konferans_encounter',
          });
          return;
        }

        if (hotspot.inspectLines) {
          const rawLines = hotspot.inspectLines(state);
          // Location-Aware Dialogue Filter: ONLY companions in the SAME room speak normally!
          const roomFiltered = filterDialogueByRoom(rawLines, state);

          // Sefa's Archive Analyst bonus tip when picking up Black Boxes in the same room
          if (
            hotspot.givesBlackBox &&
            isMemberInSameRoom(state, 'sefa') &&
            !roomFiltered.some((l) => l.speaker === 'sefa')
          ) {
            roomFiltered.push({
              speaker: 'sefa',
              speakerName: 'SEFA',
              portrait: '/profil_sefa.jpg',
              text: 'Arşiv kaydını hemen çözdüm Osman. Bu kara kutunun şifresi temiz — devam edelim.',
              emotion: 'normal',
            });
          }

          if (roomFiltered.length > 0) {
            setDialogue({
              lines: roomFiltered,
              currentIndex: 0,
              onCompleteAction: hotspot.givesBlackBox
                ? 'check_crisis_after_box'
                : undefined,
            });
            return;
          }
        }

        if (hotspot.givesBlackBox && updatedForCrisis) {
          maybeTriggerMilestoneCrisis(updatedForCrisis);
        }
      }
    },
    [
      state,
      commitState,
      advanceClockAndPulse,
      enterScene,
      maybeTriggerMilestoneCrisis,
    ]
  );

  // Dialogue progression
  const handleDialogueNext = useCallback(() => {
    if (!dialogue) return;
    if (dialogue.currentIndex + 1 < dialogue.lines.length) {
      setDialogue({ ...dialogue, currentIndex: dialogue.currentIndex + 1 });
      return;
    }

    const completeAction = dialogue.onCompleteAction;
    setDialogue(null);

    if (completeAction === 'start_konferans_encounter') {
      setEncounter({
        type: 'darkness',
        context: 'konferans',
        totalPhases: 1,
        startedAt: Date.now(),
      });
    } else if (completeAction === 'start_halisaha_finale') {
      setEncounter({
        type: 'boss',
        context: 'halisaha',
        totalPhases: 3,
        startedAt: Date.now(),
      });
    } else if (completeAction === 'check_crisis_after_box' && state) {
      maybeTriggerMilestoneCrisis(state);
    } else if (completeAction === 'finish_betrayal_ending' && state) {
      triggerEnding('betrayal', state);
    }
  }, [dialogue, state, maybeTriggerMilestoneCrisis, triggerEnding]);

  const handleDialogueChoice = useCallback(
    (choiceId: string) => {
      setDialogue(null);
      if (choiceId === 'choose_together') {
        commitState((prev) => ({
          ...prev,
          splitDecision: 'together',
        }));
        setDialogue({
          lines: [
            {
              speaker: 'osman',
              speakerName: 'OSMAN',
              portrait: '/profil_osman.jpg',
              text: 'Kimse ayrılmıyor. Birlikte hareket edeceğiz; Kerem EMF tarayıcısını, Sefa şifreleri, Ebubekir de önü kollayacak.',
              emotion: 'normal',
            },
          ],
          currentIndex: 0,
        });
      } else if (choiceId === 'choose_split') {
        commitState((prev) => ({
          ...prev,
          splitDecision: 'split',
          squad: {
            ...prev.squad,
            kerem: {
              ...prev.squad.kerem,
              locationLabel: 'Pansiyon Yemekhanesi',
              locationPin: 'pansiyon',
              locationScene: 'yemekhane',
            },
            ebubekir: {
              ...prev.squad.ebubekir,
              locationLabel: 'Konferans Sahnesi',
              locationPin: 'konferans_sahne',
              locationScene: 'konferans_sahne',
            },
          },
        }));
        setDialogue({
          lines: [
            {
              speaker: 'kerem',
              speakerName: 'KEREM (TELSİZ)',
              portrait: '/profil_kerem.jpg',
              text: 'Anlaşıldı Osman. Ebubekir konferansa, ben pansiyon yemekhanesine geçiyorum. Ayrı olduğumuz için EMF çubuğu ekranından düşecek, dikkatli ol!',
              emotion: 'tremble',
              isRadioTransmission: true,
            },
          ],
          currentIndex: 0,
        });
      }
    },
    [commitState]
  );

  // Radio Crisis handlers (Realistic 3-Choice Rescue System)
  const selectedPasswordQuestion = useMemo(() => {
    if (!state) return PASSWORD_POOL[0];
    return (
      PASSWORD_POOL.find((q) => q.id === state.selectedPasswordId) ??
      PASSWORD_POOL[0]
    );
  }, [state]);

  const handleCrisisCheckGps = useCallback(() => {
    setRadioCrisis((prev) => (prev ? { ...prev, gpsChecked: true } : null));
  }, []);

  const handleCrisisAskPassword = useCallback(() => {
    if (!radioCrisis || !state) return;
    const reply = evaluatePasswordAnswer(
      selectedPasswordQuestion,
      state.codes,
      radioCrisis.isMimic
    );
    setRadioCrisis({
      ...radioCrisis,
      passwordAsked: true,
      passwordReplyText: reply.text,
      passwordReplyEmotion: reply.emotion,
    });
  }, [radioCrisis, state, selectedPasswordQuestion]);

  // Choice 1: Go Rescue Yourself (Starts 50s physical rescue run + flashing red pin on map!)
  const handleCrisisGoRescueSelf = useCallback(() => {
    if (!radioCrisis || !state) return;
    const crisis = radioCrisis;
    setRadioCrisis(null);

    const rescueMission: ActiveRescueMission = {
      crisisIndex: crisis.crisisIndex,
      targetMemberId: crisis.callerId,
      targetPin: crisis.claimedPin,
      targetScene: crisis.claimedScene,
      targetLabel: crisis.claimedLocation,
      isMimic: crisis.isMimic,
      secondsLeft: 50,
      totalSeconds: 50,
    };

    commitState((prev) => ({
      ...prev,
      currentView: 'map',
      radioCrisesResolved: prev.radioCrisesResolved + 1,
      activeRescue: rescueMission,
    }));

    audioEngine.playRadioOpen();
  }, [radioCrisis, state, commitState]);

  // Choice 2: Send a Companion from Osman's current room
  const handleCrisisSendCompanion = useCallback(
    (senderId: SquadMemberId) => {
      if (!radioCrisis || !state) return;
      const crisis = radioCrisis;
      setRadioCrisis(null);

      const sender = state.squad[senderId];
      const caller = state.squad[crisis.callerId];
      const outcome = resolveCompanionRescue(senderId, crisis.isMimic);

      if (outcome.senderDied) {
        commitState((prev) => ({
          ...prev,
          radioCrisesResolved: prev.radioCrisesResolved + 1,
        }));
        triggerLiveFlatlineDeath(
          senderId,
          sender.name,
          sender.portrait,
          'Osman bu bir tuzak! Burada kimse yok— arkamda—',
          'PUSUYA DÜŞTÜ'
        );
        return;
      }

      if (outcome.callerDied) {
        commitState((prev) => ({
          ...prev,
          radioCrisesResolved: prev.radioCrisesResolved + 1,
          squad: {
            ...prev.squad,
            [senderId]: {
              ...prev.squad[senderId],
              trust: adjustTrust(prev.squad[senderId].trust, outcome.trustDelta),
            },
          },
        }));
        triggerLiveFlatlineDeath(
          crisis.callerId,
          caller.name,
          caller.portrait,
          `${sender.name} yetişemedi Osman— kapı kırıldı—`,
          'KURTARMA BAŞARISIZ'
        );
        return;
      }

      if (outcome.mimicExposed) {
        audioEngine.playStaticGlitch();
        commitState((prev) => ({
          ...prev,
          radioCrisesResolved: prev.radioCrisesResolved + 1,
          encountersSurvived: prev.encountersSurvived + 1,
          squad: {
            ...prev.squad,
            [senderId]: {
              ...prev.squad[senderId],
              trust: adjustTrust(prev.squad[senderId].trust, outcome.trustDelta),
            },
          },
        }));
        setDialogue({
          lines: [
            {
              speaker: senderId,
              speakerName: `${sender.name.toUpperCase()} (TELSİZ)`,
              portrait: sender.portrait,
              text: 'Osman tuzaktı! Kapıyı açmadan gölgeyi fark edip geri çekildim. O ses sahteymiş!',
              emotion: 'tremble',
              isRadioTransmission: true,
            },
          ],
          currentIndex: 0,
        });
        return;
      }

      if (outcome.infiltrated) {
        commitState((prev) => ({
          ...prev,
          radioCrisesResolved: prev.radioCrisesResolved + 1,
          cloneInfiltrated: true,
          infiltratorId: crisis.callerId,
          squad: {
            ...prev.squad,
            [crisis.callerId]: {
              ...prev.squad[crisis.callerId],
              locationLabel: SCENES[prev.currentScene].title,
              locationPin: SCENES[prev.currentScene].mapPin,
              locationScene: prev.currentScene,
            },
          },
        }));
        setDialogue({
          lines: [
            {
              speaker: crisis.callerId,
              speakerName: caller.name.toUpperCase(),
              portrait: caller.portrait,
              text: `${sender.name} kapıyı açtı... Artık yanınızdayım Osman. Bir daha hiç ayrılmayacağız.`,
              emotion: 'tremble',
              isMimicVoice: true,
            },
          ],
          currentIndex: 0,
        });
        return;
      }

      // Rescued successfully!
      audioEngine.playPickup();
      commitState((prev) => ({
        ...prev,
        radioCrisesResolved: prev.radioCrisesResolved + 1,
        squad: {
          ...prev.squad,
          [senderId]: {
            ...prev.squad[senderId],
            trust: adjustTrust(prev.squad[senderId].trust, outcome.trustDelta),
          },
          [crisis.callerId]: {
            ...prev.squad[crisis.callerId],
            trust: adjustTrust(prev.squad[crisis.callerId].trust, 10),
            locationLabel: SCENES[prev.currentScene].title,
            locationPin: SCENES[prev.currentScene].mapPin,
            locationScene: prev.currentScene,
          },
        },
      }));
      setDialogue({
        lines: [
          {
            speaker: crisis.callerId,
            speakerName: caller.name.toUpperCase(),
            portrait: caller.portrait,
            text: `${sender.name} son saniyede kabloları bağlayıp beni çıkardı! Sağ olun, tekrar ekipteyim.`,
            emotion: 'normal',
          },
        ],
        currentIndex: 0,
      });
    },
    [radioCrisis, state, commitState, triggerLiveFlatlineDeath]
  );

  // Choice 3: Reject / Cut Signal
  const handleCrisisCut = useCallback(() => {
    if (!radioCrisis || !state) return;
    const callerId = radioCrisis.callerId;
    const caller = state.squad[callerId];
    const wasMimic = radioCrisis.isMimic;
    setRadioCrisis(null);

    if (wasMimic) {
      commitState((prev) => ({
        ...prev,
        radioCrisesResolved: prev.radioCrisesResolved + 1,
        encountersSurvived: prev.encountersSurvived + 1,
      }));
      setDialogue({
        lines: [
          {
            speaker: 'osman',
            speakerName: 'OSMAN',
            portrait: '/profil_osman.jpg',
            text: 'Doğru karar! O ses gerçek değildi... Telsizi kapattığım an bozuk bir gülüşle hat kesildi.',
            emotion: 'tremble',
          },
        ],
        currentIndex: 0,
      });
    } else {
      commitState((prev) => {
        const nextSquad = { ...prev.squad };
        (['kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).forEach((id) => {
          if (id !== callerId && nextSquad[id].alive) {
            nextSquad[id] = {
              ...nextSquad[id],
              trust: adjustTrust(nextSquad[id].trust, -15),
            };
          }
        });
        return {
          ...prev,
          radioCrisesResolved: prev.radioCrisesResolved + 1,
          squad: nextSquad,
        };
      });
      triggerLiveFlatlineDeath(
        callerId,
        caller.name,
        caller.portrait,
        'Osman neden hattı kestin?! Gerçekten bendim— arkamda—',
        'YARDIM REDDEDİLDİ'
      );
    }
  }, [radioCrisis, state, commitState, triggerLiveFlatlineDeath]);

  // 12-second crisis decision timeout
  const handleCrisisTimeout = useCallback(() => {
    if (!radioCrisis || !state) return;
    const callerId = radioCrisis.callerId;
    const caller = state.squad[callerId];
    const wasMimic = radioCrisis.isMimic;
    setRadioCrisis(null);

    commitState((prev) => ({
      ...prev,
      radioCrisesResolved: prev.radioCrisesResolved + 1,
    }));

    if (wasMimic) {
      audioEngine.playStaticGlitch();
      setDialogue({
        lines: [
          {
            speaker: 'telsiz',
            speakerName: 'HAT KOPTU',
            text: 'Parazitli sinyal kendiliğinden kesildi... O ses gerçek değildi.',
            emotion: 'tremble',
          },
        ],
        currentIndex: 0,
      });
    } else {
      triggerLiveFlatlineDeath(
        callerId,
        caller.name,
        caller.portrait,
        'Osman cevap ver— kapıyı zorluyor— hayııır—',
        'KARAR SÜRESİ DOLDU'
      );
    }
  }, [radioCrisis, state, commitState, triggerLiveFlatlineDeath]);

  // 4-Wire Rescue Puzzle Solved!
  const handleWirePuzzleSolved = useCallback(() => {
    if (!state?.activeRescue) return;
    const rescue = state.activeRescue;
    const targetMember = state.squad[rescue.targetMemberId];
    setWirePuzzleOpen(false);

    if (rescue.isMimic) {
      commitState((prev) => ({
        ...prev,
        activeRescue: null,
        cloneInfiltrated: true,
        infiltratorId: rescue.targetMemberId,
        squad: {
          ...prev.squad,
          [rescue.targetMemberId]: {
            ...prev.squad[rescue.targetMemberId],
            locationLabel: SCENES[prev.currentScene].title,
            locationPin: SCENES[prev.currentScene].mapPin,
            locationScene: prev.currentScene,
          },
        },
      }));
      setDialogue({
        lines: [
          {
            speaker: rescue.targetMemberId,
            speakerName: targetMember.name.toUpperCase(),
            portrait: targetMember.portrait,
            text: 'Kabloları tam zamanında bağladın Osman... Artık yanındayım. Hiç ayrılmayacağız.',
            emotion: 'tremble',
            isMimicVoice: true,
          },
        ],
        currentIndex: 0,
      });
      return;
    }

    // Real teammate rescued! Big hidden trust boost (+24)
    commitState((prev) => ({
      ...prev,
      activeRescue: null,
      encountersSurvived: prev.encountersSurvived + 1,
      squad: {
        ...prev.squad,
        [rescue.targetMemberId]: {
          ...prev.squad[rescue.targetMemberId],
          trust: adjustTrust(prev.squad[rescue.targetMemberId].trust, 24),
          bpm: clampBpm(prev.squad[rescue.targetMemberId].bpm - 20),
          locationLabel: SCENES[prev.currentScene].title,
          locationPin: SCENES[prev.currentScene].mapPin,
          locationScene: prev.currentScene,
        },
      },
    }));

    setDialogue({
      lines: [
        {
          speaker: rescue.targetMemberId,
          speakerName: targetMember.name.toUpperCase(),
          portrait: targetMember.portrait,
          text: 'Bizzat koşup kapıyı açtın Osman! Sana borçluyum, sonuna kadar arkandayım!',
          emotion: 'normal',
        },
      ],
      currentIndex: 0,
    });
  }, [state, commitState]);

  // Afşin encounter / Boss Arena outcome handlers
  const handleEncounterSurvive = useCallback(
    (batteryOrRemaining: number, isRemainingBattery = false) => {
      if (!encounter || !state) return;
      const ctx = encounter.context;
      const encType = encounter.type;
      setEncounter(null);

      const nextBattery = isRemainingBattery
        ? Math.max(0, Math.min(100, batteryOrRemaining))
        : Math.max(0, state.battery - batteryOrRemaining);

      const updatedState: SaveState = {
        ...state,
        battery: nextBattery,
        encountersSurvived: state.encountersSurvived + 1,
        afsinLocation: pickNextAfsinBuilding(state.afsinLocation),
      };
      setState(updatedState);
      writeSave(updatedState);

      if (nextBattery <= 0) {
        triggerEnding('signal_lost', updatedState);
        return;
      }

      if (ctx === 'halisaha') {
        if (updatedState.cloneInfiltrated) {
          const infiltrator = updatedState.infiltratorId ?? 'kerem';
          const glitchedState: SaveState = {
            ...updatedState,
            minutesSinceMidnight: 355,
            squad: {
              ...updatedState.squad,
              [infiltrator]: {
                ...updatedState.squad[infiltrator],
                isMimicRevealed: true,
              },
            },
          };
          setState(glitchedState);
          audioEngine.playStaticGlitch();
          setDialogue({
            lines: [
              {
                speaker: infiltrator,
                speakerName: `${glitchedState.squad[infiltrator].name.toUpperCase()} (GERÇEK TELSİZ · 05:55)`,
                portrait: glitchedState.squad[infiltrator].portrait,
                text: 'OSMAN! BENİ DUYUYOR MUSUN?! YANINDAKİ BEN DEĞİLİM, SAKIN ARKANA BAKMA!',
                emotion: 'panic',
                isRadioTransmission: true,
              },
              {
                speaker: 'afsin',
                speakerName: 'AFŞİN',
                portrait: '/afsin_yakin.png',
                text: 'Çok geç Osman... Saat 05:55. Zile beş dakika vardı.',
                emotion: 'glitch',
                isMimicVoice: true,
              },
            ],
            currentIndex: 0,
            onCompleteAction: 'finish_betrayal_ending',
          });
        } else {
          const dawnState: SaveState = {
            ...updatedState,
            minutesSinceMidnight: 360,
          };
          const resolved = resolveEnding({ state: dawnState });
          triggerEnding(resolved, dawnState);
        }
        return;
      }

      setDialogue({
        lines: [
          {
            speaker: 'osman',
            speakerName: 'OSMAN',
            portrait: '/profil_osman.jpg',
            text:
              encType === 'darkness'
                ? 'Uzaklaştı... Başka bir binaya geçtiğini hissediyorum. Devam etmeliyiz.'
                : 'Flaş işe yaradı! Geri çekildi ama pilimiz azaldı.',
            emotion: 'tremble',
          },
        ],
        currentIndex: 0,
      });
    },
    [encounter, state, triggerEnding]
  );

  const handleEncounterCaught = useCallback(() => {
    if (!state) return;
    setEncounter(null);
    triggerEnding('signal_lost', state);
  }, [state, triggerEnding]);

  const handleTimelineBreak = useCallback(() => {
    if (!state) return;
    setTerminalOpen(false);
    triggerEnding('timeline_reset', state);
  }, [state, triggerEnding]);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setMuted(next);
      return next;
    });
  }, []);

  const companionsInCurrentRoom = useMemo(() => {
    if (!state) return [];
    return getCompanionsInRoom(state).map((id) => state.squad[id]);
  }, [state]);

  const sefaInCurrentRoom = Boolean(
    state && isMemberInSameRoom(state, 'sefa')
  );

  return (
    <div className="relative w-[100vw] h-[100dvh] overflow-hidden bg-black text-zinc-100 select-none touch-none">
      {/* Portrait Orientation Guard */}
      <RotateDeviceGuard />

      {/* TITLE SCREEN */}
      {screen === 'title' && (
        <>
          <MainMenu
            meta={meta}
            hasExistingSave={savedGameExists}
            onNewGame={startNewRun}
            onContinue={continueSavedRun}
            onOpenArchive={() => setArchiveOpen(true)}
          />
          {archiveOpen && (
            <ArchiveModal meta={meta} onClose={() => setArchiveOpen(false)} />
          )}
        </>
      )}

      {/* EXTENDED PROLOGUE (23:45 - 00:00) & SMART-LOCKED PASSWORD PICKER */}
      {screen === 'intro' && pendingSetup && (
        <IntroSequence
          codes={pendingSetup.codes}
          offeredPasswords={pendingSetup.offeredPasswords}
          canSkip={meta.introIzlendi}
          onIntroFinished={handleIntroFinished}
          onPasswordSelected={handlePasswordSelected}
        />
      )}

      {/* ACTIVE GAMEPLAY SHELL — Rigid Flex-Column for 20:9 Landscape Phones */}
      {(screen === 'playing' || screen === 'paused') && state && (
        <main className="h-[100dvh] w-[100vw] overflow-hidden flex flex-col bg-black">
          {/* Top Fixed Slim HUD Bar (h-10 shrink-0 z-30) with Kerem's Live EMF Bar */}
          <TopStatusBar
            state={state}
            muted={muted}
            onToggleMap={() =>
              commitState((prev) => ({
                ...prev,
                currentView: prev.currentView === 'map' ? 'scene' : 'map',
              }))
            }
            onToggleControlMode={(mode) =>
              commitState((prev) => ({ ...prev, controlMode: mode }))
            }
            onToggleFlashlight={() =>
              commitState((prev) => ({
                ...prev,
                flashlightOn: !prev.flashlightOn,
              }))
            }
            onToggleMute={handleToggleMute}
            onPause={() => setScreen('paused')}
          />

          {/* Bottom Split: Left Compact Squad Panel + Right 16:9 Stage */}
          <div className="flex-1 min-h-0 flex overflow-hidden">
            <SquadSidebar
              squad={state.squad}
              stressHigh={state.squad.osman.bpm >= 135}
              afsinProximity={afsinInCurrentBuilding}
              flatlineEvent={flatlineEvent}
            />

            <div className="flex-1 min-w-0 h-full relative flex items-center justify-center bg-black overflow-hidden">
              {state.currentView === 'map' ? (
                <CampusMap state={state} onSelectPin={handleSelectMapPin} />
              ) : (
                <FlashlightScene
                  scene={SCENES[state.currentScene]}
                  state={state}
                  meta={meta}
                  afsinInBuilding={afsinInCurrentBuilding}
                  hallucinationText={hallucinationText}
                  disabled={
                    Boolean(dialogue) ||
                    Boolean(radioCrisis) ||
                    Boolean(encounter) ||
                    Boolean(suspiciousDoor) ||
                    Boolean(flatlineEvent) ||
                    wirePuzzleOpen ||
                    terminalOpen ||
                    screen === 'paused'
                  }
                  onHotspotClick={handleHotspotClick}
                  onNavigateScene={(sceneId) => enterScene(sceneId)}
                  onOpenRescuePuzzle={() => setWirePuzzleOpen(true)}
                  onLightMove={handleLightMoveInScene}
                />
              )}
            </div>
          </div>

          {/* Undertale Dialogue Box */}
          {dialogue &&
            !radioCrisis &&
            !encounter &&
            !suspiciousDoor &&
            !wirePuzzleOpen &&
            !terminalOpen && (
              <DialogueBox
                line={dialogue.lines[dialogue.currentIndex]}
                choices={
                  dialogue.currentIndex === dialogue.lines.length - 1
                    ? dialogue.choices
                    : undefined
                }
                onNext={handleDialogueNext}
                onSelectChoice={handleDialogueChoice}
              />
            )}

          {/* Suspicious Door 3-Option Modal */}
          {suspiciousDoor && (
            <SuspiciousDoorModal
              prompt={suspiciousDoor}
              companionsInRoom={companionsInCurrentRoom}
              onEnterSelf={handleSuspiciousDoorEnterSelf}
              onSendCompanion={handleSuspiciousDoorSendCompanion}
              onRetreat={() => setSuspiciousDoor(null)}
            />
          )}

          {/* Realistic 3-Option Timed Radio Crisis Modal */}
          {radioCrisis && (
            <RadioCrisisModal
              crisis={radioCrisis}
              caller={state.squad[radioCrisis.callerId]}
              companionsInRoom={companionsInCurrentRoom}
              selectedQuestion={selectedPasswordQuestion}
              onCheckGps={handleCrisisCheckGps}
              onAskPassword={handleCrisisAskPassword}
              onGoRescueSelf={handleCrisisGoRescueSelf}
              onSendCompanionRescue={handleCrisisSendCompanion}
              onCutSignal={handleCrisisCut}
              onTimeout={handleCrisisTimeout}
            />
          )}

          {/* 4-Wire Matching Rescue Mini-Puzzle */}
          {wirePuzzleOpen && state.activeRescue && (
            <WirePuzzleModal
              targetLabel={state.activeRescue.targetLabel}
              targetMemberName={state.squad[state.activeRescue.targetMemberId].name}
              secondsLeft={state.activeRescue.secondsLeft}
              sefaInRoom={sefaInCurrentRoom}
              onSolved={handleWirePuzzleSolved}
              onCancel={() => setWirePuzzleOpen(false)}
            />
          )}

          {/* Live 168 -> 0 BPM Radio Death Trauma Overlay */}
          {flatlineEvent && <FlatlineBannerOverlay event={flatlineEvent} />}

          {/* Afşin Darkness Sighting (Corridor / Konferans / Roaming) */}
          {encounter && encounter.type !== 'boss' && (
            <AfsinEncounterOverlay
              encounter={encounter}
              battery={state.battery}
              onSurvive={(cost) => handleEncounterSurvive(cost, false)}
              onCaught={handleEncounterCaught}
            />
          )}

          {/* Cinematic 3-Phase Undertale-Style Halı Saha Boss Arena */}
          {encounter && encounter.type === 'boss' && (
            <HalisaBossArena
              squad={state.squad}
              initialBattery={state.battery}
              onVictory={(remBattery) => handleEncounterSurvive(remBattery, true)}
              onDefeat={handleEncounterCaught}
            />
          )}

          {/* Secret DOSYA #00 Timeline Terminal (with Sefa's Archive Analyst Hint) */}
          {terminalOpen && (
            <TimelineCodeModal
              expectedCode={state.codes.secretFreqCode}
              sefaInRoom={sefaInCurrentRoom}
              onSuccess={handleTimelineBreak}
              onClose={() => setTerminalOpen(false)}
            />
          )}

          {/* Pause Modal */}
          {screen === 'paused' && (
            <PauseModal
              onResume={() => setScreen('playing')}
              onRestart={startNewRun}
              onMainMenu={() => setScreen('title')}
            />
          )}
        </main>
      )}

      {/* 5 ENDINGS SCREEN */}
      {screen === 'gameover' && activeEnding && endingSnapshot && (
        <EndingScreen
          endingId={activeEnding}
          finalState={endingSnapshot}
          meta={meta}
          onPlayAgain={startNewRun}
          onMainMenu={() => setScreen('title')}
        />
      )}
    </div>
  );
}
