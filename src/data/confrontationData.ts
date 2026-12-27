import type {
  ConfrontationTargetId,
  DialogueChoice,
  DialogueLine,
  DynamicMatchCodes,
  EmotionMode,
  SaveState,
  SceneId,
  SquadMemberId,
} from '../types/game';

export type InterrogationTestId = 'hands' | 'flashlight' | 'password';

export interface InterrogationResult {
  text: string;
  emotion: EmotionMode;
  bpmSpike: number;
  redStaticFlash?: boolean;
  isMimicVoice?: boolean;
  clueNote: string;
}

/** 1. Başlangıç (sahne = 'açılış') karakter tepkileri — her karakter için en az 3 değişken cümle */
export const CONFRONTATION_OPENING_LINES: Record<ConfrontationTargetId, string[]> = {
  kerem: [
    'Osman... ne yapıyorsun şu an?! Telsizden kafan mı yandı, şaka mı bu?!',
    'Bana mı doğrultuyorsun bunu, aklını mı kaçırdın?! Ben Kerem, yanındayım!',
    'İndir bunu hemen Osman! EMF cihazı elimde, ben senin arkadaşınım!',
  ],
  ebubekir: [
    'Osman, yavaş ol! Bana mı doğrultuyorsun bunu? Aklını mı kaçırdın sen?!',
    'İndir şunu hemen! Az önce kapıları senin için tuttum, şaka mı bu?!',
    'Gözlerime bak Osman... ben Ebubekir. Sakın tetiğe dokunma, konuşalım!',
  ],
  sefa: [
    'Osman... dur! Ne yapıyorsun şu an?! Şaka mı bu, ellerin titriyor!',
    'Bana mı çevirdin onu?! İndir bunu hemen, ben senin arkadaşınım Sefa!',
    'Hayır hayır hayır... Osman bana bak, arşiv kayıtlarını beraber okuduk, ben klon değilim!',
  ],
};

/** Paranoya modu aktifken (daha önce gerçek bir arkadaş vurulduysa) açılış cümleleri */
export const CONFRONTATION_PARANOIA_OPENING: Record<ConfrontationTargetId, string> = {
  kerem:
    'Osman... az önceki silah sesinden sonra sıra bana mı geldi?! İndir şunu, yalvarırım!',
  ebubekir:
    'Osman! Birimizi zaten kaybettik, gözün dönmüş! İndir şunu hemen, ben o şey değilim!',
  sefa:
    'Osman lütfen... diğerine ne yaptığını hepimiz duyduk! Ben Sefa, sakın sıkma!',
};

/** 2. BAĞIŞLA sonrası soğuk/kırgın tepki cümleleri */
export const CONFRONTATION_FORGIVE_LINES: Record<ConfrontationTargetId, string> = {
  kerem:
    'Bana silah çektin Osman... bundan sonra şüpheli kapılara önden girmemi bekleme.',
  ebubekir:
    'Yüzüme doğrulttun Osman. Güvenimi kırdın... artık benden körü körüne öne atılmamı bekleme.',
  sefa:
    'Ellerim hâlâ titriyor... bana silah çektin Osman. Bundan sonra şüpheli kapılara önden girmemi bekleme.',
};

/** 3. SORGULA 3 kısa test sonucu */
export function buildInterrogationResult(
  targetId: ConfrontationTargetId,
  testId: InterrogationTestId,
  isMimic: boolean,
  codes: DynamicMatchCodes,
  rng: () => number = Math.random
): InterrogationResult {
  const pick = <T,>(arr: T[]): T =>
    arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];

  if (testId === 'hands') {
    if (isMimic) {
      return {
        text: pick([
          'Bak... ellerim tamamen sabit. Neden bu kadar gerginsin Osman? Sorun yok.',
          'İşte ellerim. Hiç titremiyorlar, gördün mü? Gayet sakinim. Şimdi indir.',
          'Ellerim burada, ikisi de temiz ve hareketsiz. Boşuna vakit kaybediyoruz Osman.',
        ]),
        emotion: 'normal',
        bpmSpike: 146,
        isMimicVoice: true,
        clueNote: 'Ellerinde tek bir titreme bile yok — doğal olmayan bir soğukkanlılık.',
      };
    }

    const realHands: Record<ConfrontationTargetId, string[]> = {
      kerem: [
        'Bak işte ellerim, tir tir titriyorum! Yemin ederim benim Osman, nefes alamıyorum!',
        'Görüyorsun avuçlarım buz gibi, telsizi zor tutuyorum! İndir şunu yalvarırım!',
      ],
      ebubekir: [
        'İşte ellerim havada, parmaklarım soğuktan uyuşmuş! Yemin ederim ben Ebubekir, sakin ol!',
        'Bak titriyorum bile, kalbim yerinden çıkacak! Gerçekten benim Osman!',
      ],
      sefa: [
        'Bak ellerime, zangır zangır titriyorlar! Yemin ederim ben Sefa, gözlüğüm düşecek!',
        'Korkudan elim ayağım kesildi Osman, yemin ederim benim! Lütfen indir!',
      ],
    };
    return {
      text: pick(realHands[targetId]),
      emotion: 'panic',
      bpmSpike: 158 + Math.floor(rng() * 10),
      clueNote: 'Elleri belirgin şekilde titriyor ve sesi panikten çatallaşıyor.',
    };
  }

  if (testId === 'flashlight') {
    if (isMimic) {
      return {
        text: pick([
          '...Işık gözümü almıyor Osman. Devam et, bakabilirsin.',
          'Göz bebeklerim alışkın. Bu ışık çok zayıf... kapat artık şunu.',
          'B-bakışlarım net. Neden feneri yüzüme tutuyorsun? Hiç rahatsız olmuyorum.',
        ]),
        emotion: 'glitch',
        bpmSpike: 152,
        redStaticFlash: true,
        isMimicVoice: true,
        clueNote: 'Gözünü hiç kırpmadı! Işık vurduğunda yüzünde 180ms kırmızı parazit çizildi!',
      };
    }

    return {
      text: pick([
        'Ahhh! Işığı çek gözümden, kör ettin Osman! Gözlerim yanıyor!',
        'Kapat şu feneri yüzümden, gözümü açamıyorum! Kör edeceksin beni!',
        'Ah! Işığı çek, kamaştı gözüm! Gerçekten kafayı yedin sen!',
      ]),
      emotion: 'panic',
      bpmSpike: 160 + Math.floor(rng() * 8),
      clueNote: 'Yüzünü buruşturup gözlerini refleksle kıstı — insani ışık tepkisi.',
    };
  }

  // testId === 'password'
  if (isMimic) {
    // Either robotic monotone recite OR subtle catchable error in match code
    const makeSubtleError = rng() < 0.65;
    if (makeSubtleError) {
      const wrongTeamNum =
        Number(codes.takimKodu.replace(/\D/g, '')) + 1 || 45;
      const wrongFreq = codes.frekans.replace(/\.\d/, '.0');
      return {
        text: pick([
          `Takım kodu DB-${wrongTeamNum}. Frekans ${wrongFreq}. Kelime ${codes.tersKelime}. Doğrulandı.`,
          `Protokol ${codes.protokolKodu.slice(0, 3)}000. Absürt kelime... Mavi Tost. Hayır, ${codes.sacmaKelime}. İndir.`,
          `Kesinti saati 00:00. Takım kodu DB-${wrongTeamNum}. Tüm veriler doğru Osman.`,
        ]),
        emotion: 'glitch',
        bpmSpike: 154,
        isMimicVoice: true,
        clueNote: `Parola detayında sapma! (Gerçek: ${codes.takimKodu} · ${codes.frekans} · "${codes.sacmaKelime}")`,
      };
    }

    return {
      text: `Takım-kodu-${codes.takimKodu}. Frekans-${codes.frekans}. Kelime-${codes.sacmaKelime}. Protokol-${codes.protokolKodu}. Tamamlandı.`,
      emotion: 'normal',
      bpmSpike: 145,
      isMimicVoice: true,
      clueNote: 'Tekdüze, mekanik ve hiç nefes almadan robotik hızda okudu!',
    };
  }

  // Real friend: nervous stutter, accurate secret match code
  return {
    text: pick([
      `B-bekle... takım kodu ${codes.takimKodu}! Frekansımız ${codes.frekans}, absürt kelime "${codes.sacmaKelime}"! Doğru söyledim değil mi?!`,
      `N-nefes alamıyorum... protokol ${codes.protokolKodu}, ters kelime "${codes.tersKelime}"... yani ${codes.tersKelimeTers}! İnan bana artık Osman!`,
      `K-kesinti ${codes.kesintiSaati}, takım kodu ${codes.takimKodu}, kelime "${codes.sacmaKelime}"! Yemin ederim ben benim!`,
    ]),
    emotion: 'panic',
    bpmSpike: 162 + Math.floor(rng() * 7),
    clueNote: 'Heyecandan kekeledi ama bu maçın gizli kodlarını doğru hatırladı.',
  };
}

/** [PING] Aynı Odada Esprili Tepkiler (3+ değişken) */
export const PING_SAME_ROOM_REPLIES: string[] = [
  'Kanka yanındayım zaten, telsize ne basıyorsun?',
  'Test mi ediyorsun beni, yanındayım ya.',
  'Telsizin pilini bitiriyorsun, bir adım arkandayım.',
  'Osman omzunun dibindeyim, telsiz kulağımda öttü!',
];

/** [PING] Başka Binada Güvende Tepkileri (3+ değişken) */
export const PING_SAFE_REPLIES: string[] = [
  'İyiyim şimdilik, burada tık yok.',
  'Burası sessiz, kontrollü devam ediyorum.',
  'Sıkıntı yok, çevreyi yokluyorum.',
  'Şimdilik temiz, telsizi açık tutuyorum.',
];

/** [PING] Başka Binada Arama Modu Tepkileri (odasına göre dinamik) */
export function buildPingSearchingReplies(sceneTitle: string): string[] {
  return [
    `${sceneTitle} temiz gibi, şalteri ve kara kutuyu arıyorum.`,
    `${sceneTitle} dolaplarını yokluyorum, bir şey bulursam dönerim.`,
    `${sceneTitle} koridoru boş, taramaya devam ediyorum.`,
    `${sceneTitle} tarafında kabloları kontrol ediyorum, ses yok.`,
  ];
}

/** [PING] Tehlike Yakın / Yüksek Nabız Tepkileri (3+ değişken) */
export const PING_DANGER_REPLIES: string[] = [
  'Sesler geliyor, yardıma ihtiyacım olabilir...',
  'Biri geçti, feneri kapattım konuşamam!',
  'Osman sakın bir daha basma, telsiz öttü, kapıya döndü!',
  'Şşşt! Ayak sesleri kapının hemen dışında, saklanıyorum!',
];

/** [PING] Taklitçi Sabit Cümle Havuzu (üst üste 2 kez aynı cümleyi virgülüne kadar tekrarlar!) */
export const PING_MIMIC_FIXED_REPLIES: Record<ConfrontationTargetId, string> = {
  kerem: 'Buradayım Osman, her şey normal, hemen yanıma gel.',
  ebubekir: 'Sıkıntı yok Osman, kapı açık, doğrudan içeri gel.',
  sefa: 'İyiyim Osman, kayıtlar burada, acele edip yanıma gel.',
};

/** [PING] Ölü (0 BPM) Arkadaş — Saat 03:00 Sonrası %10 Kırmızı Glitch Fısıltısı */
export const PING_DEAD_GLITCH_WHISPERS: string[] = [
  'Neden gelmedin?',
  'Hâlâ kapının arkasındayım.',
  'Beni karanlıkta bıraktın Osman.',
  'Sinyal hiç kesilmedi...',
];

/** Değişken Replik Havuzları (3-4 varyasyon) */
export const PICKUP_FUSE_LINES: string[] = [
  'Şalteri buldum. Projektör hattı için kritik parça tamam.',
  '1 sigorta şalteri bende, devam edelim.',
  'Şalteri yerinden söktüm, cebe attım.',
  'Projektör sigortasını aldım, vakit kaybetmeyelim.',
];

export const PICKUP_BLACKBOX_LINES: string[] = [
  'Kara kutu kaydını kopardım. Bu gece olanları kanıtlayacak veri elimizde.',
  'Bir kara kutu daha toplandı, hafıza kartı sağlam görünüyor.',
  'Bunu da çantaya aldım. Kayıtların hepsi 2026 kesintisine çıkıyor.',
  'Kara kutuyu aldım, sinyal günlüğü hâlâ sıcak.',
];

export const PICKUP_BATTERY_LINES: string[] = [
  'Yedek pili taktım, fener ışığı toparladı (+%35 pil).',
  'Sağlam pil buldum! Feneri hemen besledim (+%35 pil).',
  'Şanslıyız, yedek hücre dolu çıktı (+%35 pil).',
  'Pili değiştirdim, karanlığa biraz daha dayanırız (+%35 pil).',
];

export const LOCKED_DOOR_LINES: string[] = [
  'Kilitli... kolu zorladım ama içeriden sürgülü.',
  'Açılmıyor, menteşeler pas tutmuş ve kilitli.',
  'Bu kapı kapalı. Başka bir anahtar ya da geçiş bulmamız gerek.',
  'Tık yok, kapı kilitli. Boşuna ses çıkarmayalım.',
];

/** Aynı odadaki ekip arkadaşlarıyla kritik ipucu paslaşması üretir */
export function buildSameRoomBanter(
  companionsInRoom: SquadMemberId[],
  topic: 'blackbox' | 'fuse' | 'anomaly',
  paranoiaMode: boolean,
  rng: () => number = Math.random
): DialogueLine[] {
  const pick = <T,>(arr: T[]): T =>
    arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];

  if (companionsInRoom.length === 0) return [];
  const first = companionsInRoom[0];
  const second = companionsInRoom[1];

  const meta: Record<SquadMemberId, { name: string; portrait: string }> = {
    osman: { name: 'OSMAN', portrait: '/profil_osman.jpg' },
    kerem: { name: 'KEREM', portrait: '/profil_kerem.jpg' },
    ebubekir: { name: 'EBUBEKİR', portrait: '/profil_ebubekir.jpg' },
    sefa: { name: 'SEFA', portrait: '/profil_sefa.jpg' },
  };

  if (paranoiaMode) {
    return [
      {
        speaker: first,
        speakerName: meta[first].name,
        portrait: meta[first].portrait,
        text: pick([
          'Aldıysan çabuk çıkalım Osman... sana artık sırtımı dönmek istemiyorum.',
          'İyi, kaydettik. Şimdi benden iki adım uzakta yürü.',
          'Gözüm üzerinde Osman. Tetiğe bu kadar kolay basan biriyle yürümek kolay değil.',
        ]),
        emotion: 'tremble',
      },
    ];
  }

  const lines: DialogueLine[] = [];
  if (topic === 'blackbox') {
    lines.push({
      speaker: first,
      speakerName: meta[first].name,
      portrait: meta[first].portrait,
      text: pick([
        'Tarih damgası bugünü gösteriyor ama saatler tutmuyor... bu okulda bir şey döngüye girmiş.',
        'Kara kutu kaydı hâlâ cızırdıyor. 80.4 MHz sinyali bu cihazları doğrudan besliyor.',
        'Sesi duyuyor musun? Kutunun içinden bizim telsiz konuşmalarımızın yankısı geliyor.',
      ]),
      emotion: 'tremble',
    });
    if (second) {
      lines.push({
        speaker: second,
        speakerName: meta[second].name,
        portrait: meta[second].portrait,
        text: pick([
          'Kapatın şunu, ses koridora yayılıyor! Çabuk toparlanalım.',
          'Hepsini birleştirirsek Halı Saha projektöründen bu frekansı kırabiliriz.',
          'Devam edelim, burada oyalandıkça nabzım tavan yapıyor.',
        ]),
        emotion: 'tremble',
      });
    }
  } else if (topic === 'fuse') {
    lines.push({
      speaker: first,
      speakerName: meta[first].name,
      portrait: meta[first].portrait,
      text: pick([
        'Harika! Projektörler yanarsa o karanlık silueti açığa çıkarabiliriz.',
        'Sigorta sağlam. Halı Saha panosuna bunu taktığımız an avantaj bize geçer.',
        'Bir adım daha yaklaştık. Pili idareli kullanıp diğer parçayı da alalım.',
      ]),
      emotion: 'normal',
    });
  } else {
    lines.push({
      speaker: first,
      speakerName: meta[first].name,
      portrait: meta[first].portrait,
      text: pick([
        'Duydun mu? Az önce bu odanın köşesinde fısıltı gibi bir şey kesildi.',
        'Hava aniden soğudu Osman. Feneri köşelerden ayırma.',
        'Bu izler yeni... bizden birkaç dakika önce biri buradan geçmiş.',
      ]),
      emotion: 'tremble',
    });
  }

  return lines;
}

/** Undertale Tarzı Gizli funValue (1-100) Nadir Anomali Metinleri */
export function getFunValueSecretLine(
  funValue: number,
  sceneId: SceneId,
  flags: Record<string, boolean>
): { flagKey: string; line: DialogueLine } | null {
  if (funValue >= 60 && funValue <= 68 && !flags.fun_secret_60 && (sceneId === 'koridor' || sceneId === 'yemekhane')) {
    return {
      flagKey: 'fun_secret_60',
      line: {
        speaker: 'telsiz',
        speakerName: '80.4 MHz · GİZLİ FISILTI',
        text: '...duvarın içinden duyulan eski bir sınıf zili... "9/C yoklama alındı: 4 kişi girdi, 5 kişi sayıldı..."',
        emotion: 'glitch',
        isMimicVoice: true,
        isRadioTransmission: true,
      },
    };
  }
  if (funValue >= 17 && funValue <= 24 && !flags.fun_secret_17 && (sceneId === 'sinif_9c' || sceneId === 'okul_giris')) {
    return {
      flagKey: 'fun_secret_17',
      line: {
        speaker: 'sistem',
        speakerName: 'NADİR KAYIT',
        text: 'Tahtanın köşesinde taze tebeşirle yazılmış silik bir not fark ettin: "Aynı ses iki kez aynı cümleyi kurarsa, o kişi artık arkadaşın değildir."',
        emotion: 'tremble',
      },
    };
  }
  if (funValue >= 88 && funValue <= 95 && !flags.fun_secret_88 && (sceneId === 'konferans_sahne' || sceneId === 'yurt_odasi')) {
    return {
      flagKey: 'fun_secret_88',
      line: {
        speaker: 'telsiz',
        speakerName: 'PARAZİT YANKISI',
        text: '...telsiz hoparlöründen senin kendi sesin çaldı: "Saat 00:00. Devlet Bahçeli Fen Lisesi... bu kayıt kaçıncı tekrar?"',
        emotion: 'glitch',
        isRadioTransmission: true,
      },
    };
  }
  return null;
}

/** Sakin Anlarda Liderlik / İnsani Seçim Olayları */
export interface HumanMomentEvent {
  flagKey: string;
  lines: DialogueLine[];
  choices: DialogueChoice[];
  actionId: string;
}

export function buildCalmHumanMoment(
  state: SaveState,
  companionsInRoom: SquadMemberId[]
): HumanMomentEvent | null {
  if (companionsInRoom.length === 0) return null;
  if (state.activeRescue || state.paranoiaMode) return null;
  const companionId = companionsInRoom[0];
  const companion = state.squad[companionId];
  if (!companion || !companion.alive) return null;

  if (!state.flags.human_moment_battery && state.blackBoxes.length >= 1 && state.battery >= 35) {
    return {
      flagKey: 'human_moment_battery',
      actionId: 'human_moment_battery',
      lines: [
        {
          speaker: companionId,
          speakerName: companion.name.toUpperCase(),
          portrait: companion.portrait,
          text: `Osman, benim yedek el fenerim neredeyse söndü. Karanlıkta göz gözü görmüyor... biraz pil paylaşabilir misin?`,
          emotion: 'tremble',
        },
      ],
      choices: [
        {
          id: 'share_battery',
          label: '%10 Pil Paylaş (Güven +15)',
          sublabel: 'Kendi fenerinden aktar, moral yükselir',
        },
        {
          id: 'lighten_mood',
          label: 'Espriyle Ortamı Yumuşat (Güven +6)',
          sublabel: '"Karanlıktan korkma, fenerim ikimize de yeter."',
        },
        {
          id: 'strict_discipline',
          label: 'Disiplini Koru — Pili Sakla (Güven -6)',
          sublabel: 'Pil korunur ama arkadaşın gerilir',
        },
      ],
    };
  }

  if (!state.flags.human_moment_morale && state.blackBoxes.length >= 2) {
    return {
      flagKey: 'human_moment_morale',
      actionId: 'human_moment_morale',
      lines: [
        {
          speaker: companionId,
          speakerName: companion.name.toUpperCase(),
          portrait: companion.portrait,
          text: 'Bir saniye duralım Osman... sabah 06:00 hiç gelmeyecekmiş gibi hissediyorum. Gerçekten çıkabilecek miyiz buradan?',
          emotion: 'tremble',
        },
      ],
      choices: [
        {
          id: 'reassure_team',
          label: 'Söz Ver: "Kimseyi Bırakmayacağım" (Güven +14)',
          sublabel: 'Ekip nabzı düşer, bağlılık güçlenir',
        },
        {
          id: 'joke_morale',
          label: 'Kısa Espri Yap (Güven +8)',
          sublabel: '"Yarın ilk ders fizik sınavı var, ondan kaçış yok!"',
        },
        {
          id: 'cold_focus',
          label: 'Soğuk Komut: "Duygusallığı Kes, Yürü" (Güven -8)',
          sublabel: 'Hızlı tempo, düşük moral',
        },
      ],
    };
  }

  return null;
}

/** Gerçek arkadaş vurulduğunda AYNI ODADAKİ arkadaşların yüz yüze şok replikleri (TELSİZ yazmaz!) */
export const FRIENDLY_FIRE_SAME_ROOM_LINES: Array<(victimName: string) => string> = [
  () => 'OSMAN NE YAPTIN?! GÖZÜMÜN ÖNÜNDE VURDUN ONU!',
  () => 'Geri dur benden! Aklını mı yitirdin sen?!',
  () => 'O bizim arkadaşımızdı... Ellerin titriyor, indir o silahı!',
  (victim) => `Delirdin mi?! ${victim} gerçekten bizdendi, ne yaptın?!`,
  () => 'Yaklaşma bana! Sırada ben mi varım?!',
];

/** Gerçek arkadaş vurulduğunda BAŞKA ODADAKİ/BİNADAKİ arkadaşların TELSİZ·PANİK replikleri */
export const FRIENDLY_FIRE_REMOTE_RADIO_LINES: Array<(victimName: string) => string> = [
  () => 'Osman! Bulunduğun yerden silah sesi geldi, ne oluyor orada?!',
  (victim) =>
    `Telemetri ekranı kıpkırmızı oldu, ${victim}'ın nabzı sıfırlandı! Kimi vurdun?!`,
  () => 'Telsizde patlama sesi yankılandı, orada neler dönüyor cevap ver!',
  (victim) =>
    `Sinyal koptu! ${victim} düştü, Afşin mi saldırdı yoksa sen mi sıktın?!`,
  () => 'Osman hemen cevap ver! O kurşun sesi kime gitti?!',
];

export interface FriendlyFireReactionResult {
  speakerId: SquadMemberId;
  inSameRoom: boolean;
  line: DialogueLine;
}

/**
 * Gerçek arkadaş vurulduğunda sağ kalanlardan (vurulan hariç) konuma duyarlı tepki üretir:
 * - Aynı odada sağ kalan varsa öncelik ondadır -> başlıkta "TELSİZ" yazmaz (ŞOK/PANİK).
 * - Başka odada/binadaysa -> başlıkta "TELSİZ · PANİK" yazar.
 */
export function buildFriendlyFireReaction(
  state: SaveState,
  victimId: SquadMemberId,
  sameRoomIds: SquadMemberId[],
  rng: () => number = Math.random
): FriendlyFireReactionResult | null {
  const victimName = state.squad[victimId]?.name ?? 'Arkadaşın';
  const aliveOthers = (['kerem', 'ebubekir', 'sefa'] as SquadMemberId[]).filter(
    (id) => id !== victimId && state.squad[id].alive
  );
  if (aliveOthers.length === 0) return null;

  const sameRoomSurvivors = aliveOthers.filter((id) => sameRoomIds.includes(id));
  const pick = <T,>(arr: T[]): T =>
    arr[Math.min(arr.length - 1, Math.floor(rng() * arr.length))];

  if (sameRoomSurvivors.length > 0) {
    const speakerId = pick(sameRoomSurvivors);
    const speaker = state.squad[speakerId];
    const tag = rng() < 0.5 ? 'ŞOK' : 'PANİK';
    const textFn = pick(FRIENDLY_FIRE_SAME_ROOM_LINES);
    return {
      speakerId,
      inSameRoom: true,
      line: {
        speaker: speakerId,
        speakerName: `${speaker.name.toUpperCase()} · ${tag}`,
        portrait: speaker.portrait,
        text: textFn(victimName),
        emotion: 'panic',
        isRadioTransmission: false,
      },
    };
  }

  const speakerId = pick(aliveOthers);
  const speaker = state.squad[speakerId];
  const textFn = pick(FRIENDLY_FIRE_REMOTE_RADIO_LINES);
  return {
    speakerId,
    inSameRoom: false,
    line: {
      speaker: speakerId,
      speakerName: `${speaker.name.toUpperCase()} · TELSİZ · PANİK`,
      portrait: speaker.portrait,
      text: textFn(victimName),
      emotion: 'panic',
      isRadioTransmission: true,
    },
  };
}

