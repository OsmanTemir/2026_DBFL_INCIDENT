import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CHAPTER_4_BREAKDOWN_LINES,
  HALLUCINATION_WHISPERS,
  PASSWORD_POOL,
  SCENES,
  SPLIT_DECISION_LINES,
} from './data/storyData';
import type {
  AfsinEncounterState,
  DialogueSession,
  DynamicMatchCodes,
  EndingId,
  Hotspot,
  MapPinDefinition,
  MetaState,
  PasswordQuestion,
  RadioCrisisState,
  SaveState,
  SceneId,
  ScreenState,
  SquadMemberId,
} from './types/game';
import {
  clampBpm,
  createInitialSaveState,
  createRadioCrisis,
  deriveChapter,
  evaluatePasswordAnswer,
  generateDynamicMatchCodes,
  getFinalSwitchStatus,
  getPendingCrisisMilestone,
  pickNextAfsinBuilding,
  resolveEnding,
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
import { TimelineCodeModal } from './components/TimelineCodeModal';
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
  const [terminalOpen, setTerminalOpen] = useState(false);
  const [activeEnding, setActiveEnding] = useState<EndingId | null>(null);
  const [endingSnapshot, setEndingSnapshot] = useState<SaveState | null>(null);
  const [hallucinationText, setHallucinationText] = useState<string | null>(null);

  const lastRoamingCheckRef = useRef<number>(0);

  // Sync game state machine to body[data-state]
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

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
      const updatedMeta = recordEndingUnlocked(endingId);
      setMeta(updatedMeta);
      clearSave();
      setSavedGameExists(false);
      setDialogue(null);
      setRadioCrisis(null);
      setEncounter(null);
      setTerminalOpen(false);
      setHallucinationText(null);
      setEndingSnapshot(snapshot);
      setActiveEnding(endingId);
      setScreen('gameover');
    },
    []
  );

  const startNewRun = useCallback(() => {
    const codes = generateDynamicMatchCodes();
    const offeredPasswords = selectThreeHiddenPasswords();
    clearSave();
    setSavedGameExists(false);
    setDialogue(null);
    setRadioCrisis(null);
    setEncounter(null);
    setTerminalOpen(false);
    setHallucinationText(null);
    setActiveEnding(null);
    setEndingSnapshot(null);
    setPendingSetup({ codes, offeredPasswords });
    setScreen('intro');
  }, []);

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
    setTerminalOpen(false);
    setScreen('playing');
  }, [startNewRun]);

  // ?autostart=1 support for direct verification
  const autostartHandledRef = useRef(false);
  useEffect(() => {
    if (autostartHandledRef.current) return;
    autostartHandledRef.current = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const existing = loadSave();
      if (existing) {
        setState(existing);
        setScreen('playing');
      } else {
        const codes = generateDynamicMatchCodes();
        const offered = selectThreeHiddenPasswords();
        const initial = createInitialSaveState(
          codes,
          offered.map((q) => q.id),
          offered[0].id
        );
        const updatedMeta = markIntroWatched();
        setMeta(updatedMeta);
        writeSave(initial);
        setSavedGameExists(true);
        setState(initial);
        setScreen('playing');
      }
    }
  }, []);

  // Escape / P pause shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
        if (screen === 'playing' && !encounter && !radioCrisis && !terminalOpen) {
          setScreen('paused');
        } else if (screen === 'paused') {
          setScreen('playing');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, encounter, radioCrisis, terminalOpen]);

  // Dinamik Gezen Afşin: her 28 saniyede bir haritada gizlice bina değiştirir
  useEffect(() => {
    if (screen !== 'playing' || !state) return;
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
  }, [screen, Boolean(state)]);

  // Pil Kıtlığı & Aktif Nabız (Karanlıkta bekleme nabzı artırır, >135 BPM halüsinasyon tetikler)
  useEffect(() => {
    if (
      screen !== 'playing' ||
      !state ||
      state.currentView !== 'scene' ||
      Boolean(dialogue) ||
      Boolean(radioCrisis) ||
      Boolean(encounter) ||
      terminalOpen
    ) {
      return;
    }

    // v1.5: Faster battery drain so 3 hidden spare batteries (+35%) are critical
    const drainPerSecond = state.splitDecision === 'together' ? 0.9 : 0.62;

    const interval = window.setInterval(() => {
      setState((prev) => {
        if (!prev) return prev;
        const nextBat = prev.flashlightOn
          ? Math.max(0, prev.battery - drainPerSecond)
          : prev.battery;

        const inAfsinBuilding =
          SCENES[prev.currentScene].mapPin === prev.afsinLocation;

        // Waiting in darkness or being in Afşin's building raises pulse; calm lit room slowly cools down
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

        // >135 BPM triggers short radio hallucination whispers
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
            text: 'Parola kilitlendi. Saat 00:00. Haritadan binaları tarayıp 5 Kara Kutuyu ve 2 Projektör Sigortasını bulmamız gerek.',
            emotion: 'normal',
          },
        ],
        currentIndex: 0,
      });
    },
    [pendingSetup]
  );

  // Trigger one of the 3 Timed Radio Mimic Crises (after 1st, 3rd, and 4th Black Box)
  const maybeTriggerMilestoneCrisis = useCallback((nextState: SaveState): boolean => {
    const milestone = getPendingCrisisMilestone(
      nextState.blackBoxes.length,
      nextState.triggeredCrisisMilestones
    );
    if (milestone === null) return false;

    const candidates: SquadMemberId[] = (['kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).filter(
      (id) => nextState.squad[id].alive
    );
    if (candidates.length === 0) return false;

    const crisisIndex = nextState.triggeredCrisisMilestones.length + 1; // 1, 2, or 3
    const callerId = candidates[(crisisIndex - 1) % candidates.length];
    // Crisis 1: mimic, Crisis 2: real or mimic (60%), Crisis 3: mimic (75%)
    const isMimic =
      crisisIndex === 1
        ? true
        : crisisIndex === 2
          ? Math.random() < 0.6
          : Math.random() < 0.75;

    const crisis = createRadioCrisis(crisisIndex, callerId, isMimic, nextState);
    commitState((prev) => ({
      ...prev,
      triggeredCrisisMilestones: [...prev.triggeredCrisisMilestones, milestone],
    }));

    window.setTimeout(() => {
      setRadioCrisis(crisis);
    }, 450);
    return true;
  }, [commitState]);

  // Natural Clock Progression (+6 dk travel, +4 dk clue/event — NEVER auto-jumps to 04:00!)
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

      // Chapter 2 Split Decision after visiting 2+ scenes
      if (
        updated.splitDecision === 'undecided' &&
        updated.visitedScenes.length >= 2
      ) {
        window.setTimeout(() => {
          setDialogue({
            lines: SPLIT_DECISION_LINES,
            currentIndex: 0,
            choices: [
              {
                id: 'choose_together',
                label: 'BİRLİKTE KALALIM',
                sublabel: 'Güvenli — ama fener pili daha hızlı tükenir',
              },
              {
                id: 'choose_split',
                label: '2-2 BÖLÜNELİM',
                sublabel: 'Pil tasarrufu ve hızlı tarama — yüksek telsiz gerilimi',
                danger: true,
              },
            ],
            onChoiceAction: 'split_decision',
          });
        }, 260);
      } else if (
        updated.blackBoxes.length >= 4 &&
        !updated.flags.seen_ch4_breakdown
      ) {
        updated.flags = { ...updated.flags, seen_ch4_breakdown: true };
        window.setTimeout(() => {
          setDialogue({
            lines: CHAPTER_4_BREAKDOWN_LINES,
            currentIndex: 0,
          });
        }, 300);
      }

      return updated;
    },
    []
  );

  // Enter a scene (+6 dk natural region transition)
  const enterScene = useCallback(
    (sceneId: SceneId) => {
      const targetDef = SCENES[sceneId];
      commitState((prev) => {
        const visited = prev.visitedScenes.includes(sceneId)
          ? prev.visitedScenes
          : [...prev.visitedScenes, sceneId];

        const updatedSquad = { ...prev.squad };
        updatedSquad.osman = {
          ...updatedSquad.osman,
          locationLabel: targetDef.title,
          locationPin: targetDef.mapPin,
        };
        if (updatedSquad.sefa.alive) {
          updatedSquad.sefa = {
            ...updatedSquad.sefa,
            locationLabel: targetDef.title,
            locationPin: targetDef.mapPin,
          };
        }
        if (prev.splitDecision !== 'split') {
          if (updatedSquad.kerem.alive) {
            updatedSquad.kerem = {
              ...updatedSquad.kerem,
              locationLabel: targetDef.title,
              locationPin: targetDef.mapPin,
            };
          }
          if (updatedSquad.ebubekir.alive) {
            updatedSquad.ebubekir = {
              ...updatedSquad.ebubekir,
              locationLabel: targetDef.title,
              locationPin: targetDef.mapPin,
            };
          }
        }

        const afsinHere = targetDef.mapPin === prev.afsinLocation;
        if (afsinHere) {
          audioEngine.playRadioOpen();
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
    if (!state || dialogue || radioCrisis || encounter || terminalOpen || screen !== 'playing') {
      return;
    }
    if (!state.flashlightOn) return;
    const now = Date.now();
    if (now - lastRoamingCheckRef.current < 4500) return;
    lastRoamingCheckRef.current = now;

    const currentPin = SCENES[state.currentScene].mapPin;
    if (currentPin !== state.afsinLocation) return;

    // 28% chance per 4.5s sweep when inside Afşin's active building
    if (Math.random() < 0.28) {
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
  }, [state, dialogue, radioCrisis, encounter, terminalOpen, screen, commitState]);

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

      if (pin.entryScene) {
        enterScene(pin.entryScene);
      }
    },
    [advanceClockAndPulse, commitState, enterScene]
  );

  // Hotspot interaction inside FlashlightScene (+4 dk for clues/items, +6 dk for scene transitions)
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

      // Metroidvania item lock check (e.g. 9/C requires Nöbetçi Anahtarı)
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

        // All 5 Black Boxes + 2 Fuses collected -> power Halı Saha floodlights! (NO clock jump to 04:00!)
        audioEngine.playFlashBurst();
        commitState((prev) =>
          advanceClockAndPulse(
            { ...prev, flags: { ...prev.flags, projector_powered: true } },
            4,
            14
          )
        );
        setDialogue({
          lines: [
            {
              speaker: 'sefa',
              speakerName: 'SEFA',
              portrait: '/profil_sefa.jpg',
              text: 'İki sigorta da oturdu, 5 Kara Kutu senkronize! Projektörler yanıyor... Kale önünde duruyor, 3 aşamalı flaş yüzleşmesine hazırlan!',
              emotion: 'panic',
            },
          ],
          currentIndex: 0,
          onCompleteAction: 'start_halisaha_finale',
        });
        return;
      }

      // Halı Saha final silhouette trigger (if re-clicked)
      if (hotspot.setsFlag === 'trigger_final_confrontation') {
        audioEngine.playHeartbeat(1.6);
        setEncounter({
          type: 'timing',
          context: 'halisaha',
          totalPhases: 3,
          startedAt: Date.now(),
        });
        return;
      }

      // Scene transition door (+6 dk)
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
          setDialogue({
            lines: hotspot.inspectLines ? hotspot.inspectLines(state) : [],
            currentIndex: 0,
            onCompleteAction: 'start_konferans_encounter',
          });
          return;
        }

        if (hotspot.inspectLines) {
          const lines = hotspot.inspectLines(state);
          if (lines.length > 0) {
            setDialogue({
              lines,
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
        type: 'timing',
        context: 'halisaha',
        totalPhases: 3, // 3-Phase Boss Finale!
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
              text: 'Kimse ayrılmıyor. Birlikte hareket edeceğiz; fener piline ve gizli yedek pillere dikkat edin.',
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
            },
            ebubekir: {
              ...prev.squad.ebubekir,
              locationLabel: 'Konferans Sahnesi',
              locationPin: 'konferans_sahne',
            },
          },
        }));
        setDialogue({
          lines: [
            {
              speaker: 'kerem',
              speakerName: 'KEREM',
              portrait: '/profil_kerem.jpg',
              text: 'Anlaşıldı Osman. Ebubekir konferansa, ben pansiyona geçiyorum. Telsiz çağrısı gelince 12 saniyen olacak, parolayı unutma!',
              emotion: 'tremble',
            },
          ],
          currentIndex: 0,
        });
      }
    },
    [commitState]
  );

  // Radio Crisis handlers (12-second timed mimic crises)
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

  const handleCrisisAccept = useCallback(() => {
    if (!radioCrisis || !state) return;
    const callerId = radioCrisis.callerId;
    const wasMimic = radioCrisis.isMimic;
    setRadioCrisis(null);

    commitState((prev) => ({
      ...prev,
      radioCrisesResolved: prev.radioCrisesResolved + 1,
      cloneInfiltrated: prev.cloneInfiltrated || wasMimic,
      infiltratorId: wasMimic ? callerId : prev.infiltratorId,
      squad: {
        ...prev.squad,
        [callerId]: {
          ...prev.squad[callerId],
          locationLabel: SCENES[prev.currentScene].title,
          locationPin: SCENES[prev.currentScene].mapPin,
        },
      },
    }));

    setDialogue({
      lines: [
        {
          speaker: callerId,
          speakerName: state.squad[callerId].name.toUpperCase(),
          portrait: state.squad[callerId].portrait,
          text: wasMimic
            ? 'Teşekkürler Osman... Yanına geldim. Artık hiç ayrılmayacağız.'
            : 'Sağ ol Osman! Tam zamanında açtın, şimdi güvendeyim.',
          emotion: wasMimic ? 'tremble' : 'normal',
          isMimicVoice: wasMimic,
        },
      ],
      currentIndex: 0,
    });
  }, [radioCrisis, state, commitState]);

  const handleCrisisCut = useCallback(() => {
    if (!radioCrisis || !state) return;
    const callerId = radioCrisis.callerId;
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
      commitState((prev) => ({
        ...prev,
        radioCrisesResolved: prev.radioCrisesResolved + 1,
        squad: {
          ...prev.squad,
          osman: { ...prev.squad.osman, bpm: clampBpm(prev.squad.osman.bpm + 18) },
          [callerId]: {
            ...prev.squad[callerId],
            alive: false,
            bpm: 0,
          },
        },
      }));
      setDialogue({
        lines: [
          {
            speaker: 'sistem',
            speakerName: 'TELSİZ KAYDI',
            text: `[SİNYAL KESİLDİ] — ${state.squad[callerId].name.toUpperCase()} İLE BAĞLANTI KOPTU. O GERÇEK ARKADAŞINDI.`,
            emotion: 'panic',
          },
        ],
        currentIndex: 0,
      });
    }
  }, [radioCrisis, state, commitState]);

  // 12-second timeout -> teammate signal lost automatically
  const handleCrisisTimeout = useCallback(() => {
    if (!radioCrisis || !state) return;
    const callerId = radioCrisis.callerId;
    setRadioCrisis(null);

    commitState((prev) => ({
      ...prev,
      radioCrisesResolved: prev.radioCrisesResolved + 1,
      squad: {
        ...prev.squad,
        osman: { ...prev.squad.osman, bpm: clampBpm(prev.squad.osman.bpm + 20) },
        [callerId]: {
          ...prev.squad[callerId],
          alive: false,
          bpm: 0,
        },
      },
    }));

    setDialogue({
      lines: [
        {
          speaker: 'sistem',
          speakerName: '12 SANİYE DOLDU',
          text: `[SİNYAL KESİLDİ] — KARAR VEREMEDİN. ${state.squad[callerId].name.toUpperCase()} İLE TÜM TELSİZ BAĞLANTISI KOPTU.`,
          emotion: 'panic',
        },
      ],
      currentIndex: 0,
    });
  }, [radioCrisis, state, commitState]);

  // Afşin encounter outcome handlers
  const handleEncounterSurvive = useCallback(
    (batteryCost: number) => {
      if (!encounter || !state) return;
      const ctx = encounter.context;
      setEncounter(null);

      const nextBattery = Math.max(0, state.battery - batteryCost);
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
              encounter.type === 'darkness'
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

  const afsinInCurrentBuilding = Boolean(
    state &&
      state.currentView === 'scene' &&
      SCENES[state.currentScene].mapPin === state.afsinLocation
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

      {/* SMART-LOCKED INTRO & PASSWORD PICKER */}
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
          {/* Top Fixed Slim HUD Bar (h-10 shrink-0 z-30) */}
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
                    terminalOpen ||
                    screen === 'paused'
                  }
                  onHotspotClick={handleHotspotClick}
                  onNavigateScene={(sceneId) => enterScene(sceneId)}
                  onLightMove={handleLightMoveInScene}
                />
              )}
            </div>
          </div>

          {/* Undertale Dialogue Box */}
          {dialogue && !radioCrisis && !encounter && !terminalOpen && (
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

          {/* 12-Second Timed Radio Mimic Crisis Modal */}
          {radioCrisis && (
            <RadioCrisisModal
              crisis={radioCrisis}
              caller={state.squad[radioCrisis.callerId]}
              selectedQuestion={selectedPasswordQuestion}
              onCheckGps={handleCrisisCheckGps}
              onAskPassword={handleCrisisAskPassword}
              onAcceptCaller={handleCrisisAccept}
              onCutSignal={handleCrisisCut}
              onTimeout={handleCrisisTimeout}
            />
          )}

          {/* Afşin Darkness Sighting & 3-Phase Boss Timing Bar */}
          {encounter && (
            <AfsinEncounterOverlay
              encounter={encounter}
              battery={state.battery}
              onSurvive={handleEncounterSurvive}
              onCaught={handleEncounterCaught}
            />
          )}

          {/* Secret DOSYA #00 Timeline Terminal (Ending 5) */}
          {terminalOpen && (
            <TimelineCodeModal
              expectedCode={state.codes.secretFreqCode}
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
