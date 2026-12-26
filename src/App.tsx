import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CHAPTER_4_BREAKDOWN_LINES,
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
  createInitialSaveState,
  createRadioCrisis,
  deriveChapter,
  evaluatePasswordAnswer,
  generateDynamicMatchCodes,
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

  // Sync game state machine to body[data-state]
  useEffect(() => {
    document.body.dataset.state = screen;
  }, [screen]);

  // Helper to update & auto-save SaveState on every single move
  const commitState = useCallback((updater: (prev: SaveState) => SaveState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      writeSave(next);
      setSavedGameExists(true);
      return next;
    });
  }, []);

  // Trigger an ending cleanly & update persistent meta memory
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
      setEndingSnapshot(snapshot);
      setActiveEnding(endingId);
      setScreen('gameover');
    },
    []
  );

  // Start a brand-new run (generates fresh dynamic codes & 3 hidden-difficulty passwords)
  const startNewRun = useCallback(() => {
    const codes = generateDynamicMatchCodes();
    const offeredPasswords = selectThreeHiddenPasswords();
    clearSave();
    setSavedGameExists(false);
    setDialogue(null);
    setRadioCrisis(null);
    setEncounter(null);
    setTerminalOpen(false);
    setActiveEnding(null);
    setEndingSnapshot(null);
    setPendingSetup({ codes, offeredPasswords });
    setScreen('intro');
  }, []);

  // Continue saved run from localStorage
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

  // Support ?autostart=1 for automated testing / quick entry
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

  // Passive flashlight battery drain while exploring in scene view
  useEffect(() => {
    if (
      screen !== 'playing' ||
      !state ||
      state.currentView !== 'scene' ||
      !state.flashlightOn ||
      Boolean(dialogue) ||
      Boolean(radioCrisis) ||
      Boolean(encounter) ||
      terminalOpen
    ) {
      return;
    }

    const drainPerSecond = state.splitDecision === 'together' ? 0.55 : 0.35;
    const interval = window.setInterval(() => {
      setState((prev) => {
        if (!prev || !prev.flashlightOn) return prev;
        const nextBat = Math.max(0, prev.battery - drainPerSecond);
        const updated = { ...prev, battery: nextBat };
        writeSave(updated);
        if (nextBat <= 0) {
          window.setTimeout(() => {
            triggerEnding('signal_lost', updated);
          }, 120);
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

  // Handle completing intro & selecting password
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
            text: 'Parola kilitlendi. Haritadan bir bina seçip 3 Kara Kutuyu bulmamız ve 06:00 ziline kadar hayatta kalmamız gerekiyor.',
            emotion: 'normal',
          },
        ],
        currentIndex: 0,
      });
    },
    [pendingSetup]
  );

  // Trigger a Radio Mimic Crisis if appropriate
  const maybeTriggerRadioCrisis = useCallback((nextState: SaveState): boolean => {
    if (nextState.splitDecision !== 'split') return false;
    if (nextState.radioCrisesResolved >= 2) return false;
    const candidates: SquadMemberId[] = (['kerem', 'ebubekir'] as SquadMemberId[]).filter(
      (id) => nextState.squad[id].alive
    );
    if (candidates.length === 0) return false;

    const shouldTrigger =
      (nextState.radioCrisesResolved === 0 && nextState.minutesSinceMidnight >= 115) ||
      (nextState.radioCrisesResolved === 1 && nextState.minutesSinceMidnight >= 205);

    if (!shouldTrigger) return false;

    const callerId = candidates[nextState.radioCrisesResolved % candidates.length];
    // First crisis is guaranteed mimic (teaches GPS/password detection), second is randomized 50/50
    const isMimic = nextState.radioCrisesResolved === 0 ? true : Math.random() < 0.55;
    const crisis = createRadioCrisis(callerId, isMimic, nextState);
    setRadioCrisis(crisis);
    return true;
  }, []);

  // Advance clock & check Chapter 2 split / Chapter 4 breakdown triggers
  const advanceTimeAndEvents = useCallback(
    (base: SaveState, minutesDelta: number): SaveState => {
      const mult = base.splitDecision === 'together' ? 1.35 : 1.0;
      const nextMinutes = Math.min(
        355,
        base.minutesSinceMidnight + Math.round(minutesDelta * mult)
      );
      const nextChapter = deriveChapter(nextMinutes);
      const stressBpmBoost = nextMinutes >= 240 ? 34 : nextMinutes >= 120 ? 14 : 0;

      const nextSquad = { ...base.squad };
      (['osman', 'kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).forEach((id) => {
        if (nextSquad[id].alive) {
          const baseBpm = id === 'osman' ? 76 : id === 'kerem' ? 80 : id === 'ebubekir' ? 74 : 82;
          nextSquad[id] = {
            ...nextSquad[id],
            bpm: baseBpm + stressBpmBoost + Math.floor(Math.random() * 8),
          };
        }
      });

      const updated: SaveState = {
        ...base,
        minutesSinceMidnight: nextMinutes,
        chapter: nextChapter,
        squad: nextSquad,
      };

      // Trigger Chapter 2 Split Decision once player has explored at least 2 scenes or clock >= 00:45
      if (
        updated.splitDecision === 'undecided' &&
        (updated.visitedScenes.length >= 2 || updated.minutesSinceMidnight >= 45)
      ) {
        window.setTimeout(() => {
          setDialogue({
            lines: SPLIT_DECISION_LINES,
            currentIndex: 0,
            choices: [
              {
                id: 'choose_together',
                label: 'BİRLİKTE KALALIM',
                sublabel: 'Güvenli — ama pil ve zaman daha hızlı tükenir',
              },
              {
                id: 'choose_split',
                label: '2-2 BÖLÜNELİM',
                sublabel: 'Hızlı keşif — ama telsizde taklitçi riski başlar',
                danger: true,
              },
            ],
            onChoiceAction: 'split_decision',
          });
        }, 250);
      } else if (
        updated.minutesSinceMidnight >= 240 &&
        !updated.flags.seen_ch4_breakdown
      ) {
        updated.flags = { ...updated.flags, seen_ch4_breakdown: true };
        window.setTimeout(() => {
          setDialogue({
            lines: CHAPTER_4_BREAKDOWN_LINES,
            currentIndex: 0,
          });
        }, 300);
      } else {
        window.setTimeout(() => {
          maybeTriggerRadioCrisis(updated);
        }, 350);
      }

      return updated;
    },
    [maybeTriggerRadioCrisis]
  );

  // Move to a scene (updating Osman & accompanying squad GPS locations)
  const enterScene = useCallback(
    (sceneId: SceneId, timeCost = 10) => {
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

        const moved: SaveState = {
          ...prev,
          currentView: 'scene',
          currentScene: sceneId,
          visitedScenes: visited,
          squad: updatedSquad,
        };

        // Darkness Afşin sighting when entering koridor for first time after 01:00 or returning to konferans_koltuklar
        if (
          sceneId === 'koridor' &&
          !prev.flags.survived_corridor_sighting &&
          prev.minutesSinceMidnight >= 35
        ) {
          moved.flags = { ...moved.flags, survived_corridor_sighting: true };
          window.setTimeout(() => {
            setEncounter({
              type: 'darkness',
              context: 'corridor',
              startedAt: Date.now(),
            });
          }, 900);
        }

        return advanceTimeAndEvents(moved, timeCost);
      });
    },
    [advanceTimeAndEvents, commitState]
  );

  // Map pin selection
  const handleSelectMapPin = useCallback(
    (pin: MapPinDefinition) => {
      if (pin.isLockedBuilding) {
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
        enterScene(pin.entryScene, 12);
      }
    },
    [enterScene]
  );

  // Hotspot interaction inside FlashlightScene
  const handleHotspotClick = useCallback(
    (hotspot: Hotspot) => {
      if (!state) return;

      // Locked side doors without photos
      if (hotspot.isLockedSideDoor) {
        audioEngine.playLockedDoor();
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

      // Halı Saha final confrontation trigger
      if (hotspot.setsFlag === 'trigger_final_confrontation') {
        audioEngine.playHeartbeat(1.6);
        setDialogue({
          lines: [
            {
              speaker: 'osman',
              speakerName: 'OSMAN',
              portrait: '/profil_osman.jpg',
              text: 'Projektörler yandı! Kale ağlarının önünde duruyor... Doğrudan üstümüze koşuyor! Flaşa hazırlan!',
              emotion: 'panic',
            },
          ],
          currentIndex: 0,
          onCompleteAction: 'start_halisaha_finale',
        });
        return;
      }

      // Halı Saha installing projector fuse
      if (hotspot.setsFlag === 'projector_powered') {
        audioEngine.playFlashBurst();
        commitState((prev) => {
          const nextFlags = { ...prev.flags, projector_powered: true };
          return advanceTimeAndEvents(
            { ...prev, flags: nextFlags, minutesSinceMidnight: Math.max(prev.minutesSinceMidnight, 315) },
            hotspot.timeCostMinutes ?? 15
          );
        });
        setDialogue({
          lines: [
            {
              speaker: 'sefa',
              speakerName: 'SEFA',
              portrait: '/profil_sefa.jpg',
              text: 'Sigorta oturdu! Halı saha projektörleri titreyerek yanıyor... Bekle, kale önünde biri var!',
              emotion: 'panic',
            },
          ],
          currentIndex: 0,
        });
        return;
      }

      // Item pickup / Black Box pickup / Flag set
      if (hotspot.givesItem || hotspot.givesBlackBox || hotspot.setsFlag) {
        if (hotspot.givesItem || hotspot.givesBlackBox) {
          audioEngine.playPickup();
        } else {
          audioEngine.playClick();
        }

        commitState((prev) => {
          const nextInventory =
            hotspot.givesItem && !prev.inventory.includes(hotspot.givesItem)
              ? [...prev.inventory, hotspot.givesItem]
              : prev.inventory;
          const nextBoxes =
            hotspot.givesBlackBox && !prev.blackBoxes.includes(hotspot.givesBlackBox)
              ? [...prev.blackBoxes, hotspot.givesBlackBox]
              : prev.blackBoxes;
          const nextFlags = hotspot.setsFlag
            ? { ...prev.flags, [hotspot.setsFlag]: true }
            : prev.flags;

          return advanceTimeAndEvents(
            {
              ...prev,
              inventory: nextInventory,
              blackBoxes: nextBoxes,
              flags: nextFlags,
            },
            hotspot.timeCostMinutes ?? 8
          );
        });

        // Konferans control booth window triggers Afşin ambush!
        if (hotspot.id === 'konferans_kontrol_penceresi' && !state.flags.checked_control_booth) {
          setDialogue({
            lines: hotspot.inspectLines ? hotspot.inspectLines(state) : [],
            currentIndex: 0,
            onCompleteAction: 'start_konferans_encounter',
          });
          return;
        }
      }

      // Inspect dialogue lines
      if (hotspot.inspectLines) {
        const lines = hotspot.inspectLines(state);
        if (lines.length > 0) {
          setDialogue({ lines, currentIndex: 0 });
          return;
        }
      }

      // Scene transition doorway
      if (hotspot.targetScene) {
        audioEngine.playClick();
        enterScene(hotspot.targetScene, hotspot.timeCostMinutes ?? 10);
      }
    },
    [state, commitState, advanceTimeAndEvents, enterScene]
  );

  // Dialogue progression & choice handlers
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
        startedAt: Date.now(),
      });
    } else if (completeAction === 'start_halisaha_finale') {
      setEncounter({
        type: 'timing',
        context: 'halisaha',
        startedAt: Date.now(),
      });
    } else if (completeAction === 'finish_betrayal_ending' && state) {
      triggerEnding('betrayal', state);
    }
  }, [dialogue, state, triggerEnding]);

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
              text: 'Kimse ayrılmıyor. Birlikte hareket edeceğiz; fener piline ve saate dikkat edin.',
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
              locationLabel: 'Pansiyon Koridoru',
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
              text: 'Anlaşıldı Osman. Ebubekir konferansa, ben pansiyona geçiyorum. Telsizi açık tut, parolayı unutma!',
              emotion: 'tremble',
            },
          ],
          currentIndex: 0,
        });
      }
    },
    [commitState]
  );

  // Radio Crisis handlers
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
            : 'Sağ ol Osman! Az kalsın karanlıkta kalıyordum, şimdi güvendeyim.',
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
      // Tragic loss of real teammate
      commitState((prev) => ({
        ...prev,
        radioCrisesResolved: prev.radioCrisesResolved + 1,
        squad: {
          ...prev.squad,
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
            text: `[SİNYAL KESİLDİ] — ${state.squad[callerId].name.toUpperCase()} İLE BAĞLANTI TAMAMEN KOPTU. O GERÇEK ARKADAŞINDI.`,
            emotion: 'panic',
          },
        ],
        currentIndex: 0,
      });
    }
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
      };
      setState(updatedState);
      writeSave(updatedState);

      if (nextBattery <= 0) {
        triggerEnding('signal_lost', updatedState);
        return;
      }

      if (ctx === 'halisaha') {
        // Final Halı Saha confrontation survived -> check Clone Infiltration climax or Dawn!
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

      // Non-final encounter survived
      setDialogue({
        lines: [
          {
            speaker: 'osman',
            speakerName: 'OSMAN',
            portrait: '/profil_osman.jpg',
            text:
              encounter.type === 'darkness'
                ? 'Gitti... Karanlıkta nefesimi tutunca beni fark etmedi. Devam etmeliyiz.'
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

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden bg-black text-zinc-100 select-none touch-none">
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

      {/* ACTIVE GAMEPLAY SHELL */}
      {(screen === 'playing' || screen === 'paused') && state && (
        <main className="relative w-screen h-[100dvh] overflow-hidden bg-black">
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

          <SquadSidebar
            squad={state.squad}
            stressHigh={state.minutesSinceMidnight >= 240}
          />

          {state.currentView === 'map' ? (
            <CampusMap state={state} onSelectPin={handleSelectMapPin} />
          ) : (
            <FlashlightScene
              scene={SCENES[state.currentScene]}
              state={state}
              meta={meta}
              disabled={
                Boolean(dialogue) ||
                Boolean(radioCrisis) ||
                Boolean(encounter) ||
                terminalOpen ||
                screen === 'paused'
              }
              onHotspotClick={handleHotspotClick}
              onNavigateScene={(sceneId) => enterScene(sceneId, 8)}
            />
          )}

          {/* Undertale Dialogue Box (only shown when talking / deciding) */}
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

          {/* Radio Mimic Crisis Modal */}
          {radioCrisis && (
            <RadioCrisisModal
              crisis={radioCrisis}
              caller={state.squad[radioCrisis.callerId]}
              selectedQuestion={selectedPasswordQuestion}
              onCheckGps={handleCrisisCheckGps}
              onAskPassword={handleCrisisAskPassword}
              onAcceptCaller={handleCrisisAccept}
              onCutSignal={handleCrisisCut}
            />
          )}

          {/* Afşin Darkness Sighting & Undertale Timing Bar Encounters */}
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
              onMainMenu={() => {
                setScreen('title');
              }}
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
