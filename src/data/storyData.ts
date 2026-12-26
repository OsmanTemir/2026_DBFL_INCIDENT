import type {
  DialogueLine,
  DynamicMatchCodes,
  EndingDefinition,
  EndingId,
  MapPinDefinition,
  PasswordQuestion,
  SaveState,
  SceneDefinition,
  SceneId,
  SquadMemberId,
  SquadMemberState,
} from '../types/game';

/**
 * 12'li Gizli Zorluklu Parola Havuzu (4 Kolay + 4 Orta + 4 Zor)
 * Zorluk dereceleri kullanıcı arayüzünde ASLA gösterilmez.
 */
export const PASSWORD_POOL: PasswordQuestion[] = [
  // KOLAY (4 adet — Afşin %65 bilir, gerçek arkadaş %100 sakin ve doğru bilir)
  {
    id: 1,
    difficulty: 'easy',
    question: 'Okul hangi yıl yapıldı?',
    getExpectedAnswer: () => '2023',
    wrongMimicAnswers: ['2019... ya da 2021 olmalı.', '2020 yılında açılmıştı.'],
  },
  {
    id: 2,
    difficulty: 'easy',
    question: 'Yurt odaları kaç kişilik?',
    getExpectedAnswer: () => '4',
    wrongMimicAnswers: ['6 kişilik koğuşlar.', '2 kişilik değil miydi?'],
  },
  {
    id: 3,
    difficulty: 'easy',
    question: 'Okulun hemen arkasında ne sahası var?',
    getExpectedAnswer: () => 'Halı saha',
    wrongMimicAnswers: ['Basketbol kortu var.', 'Boş otopark sahası.'],
  },
  {
    id: 4,
    difficulty: 'easy',
    question: 'İl plakamız kaç?',
    getExpectedAnswer: () => '80',
    wrongMimicAnswers: ['01... Adana değil mi?', '31 olmalıydı.'],
  },

  // ORTA (4 adet — Afşin %35 bilir, gerçek arkadaş %90 doğru bilir)
  {
    id: 5,
    difficulty: 'medium',
    question: '9/C sınıfı kaç kişi?',
    getExpectedAnswer: () => '29',
    wrongMimicAnswers: ['34 kişiydik.', '24 kişi falan.'],
  },
  {
    id: 6,
    difficulty: 'medium',
    question: 'Takım kodun ne?',
    getExpectedAnswer: (codes) => codes.takimKodu,
    wrongMimicAnswers: ['DB-00... sanırım.', 'FL-19 olmalı.'],
  },
  {
    id: 7,
    difficulty: 'medium',
    question: 'Telsiz ana frekansımız kaç?',
    getExpectedAnswer: (codes) => codes.frekans,
    wrongMimicAnswers: ['91.2 MHz... hat çok karışıyor.', '74.0 MHz değil mi?'],
  },
  {
    id: 8,
    difficulty: 'medium',
    question: 'İntroda feneri ilk açan kimdi?',
    getExpectedAnswer: () => 'Osman',
    wrongMimicAnswers: ['Sefa açmıştı ilk.', 'Kerem elinde tutuyordu.'],
  },

  // ZOR (4 adet — Afşin %10 bilir; gerçek arkadaş %25 panikle harfleri titreyerek kekeler)
  {
    id: 9,
    difficulty: 'hard',
    question: 'Bu gecenin ters kodu ne?',
    getExpectedAnswer: (codes) => codes.tersKelimeTers,
    wrongMimicAnswers: ['S-SİNYAL düz müydü...', 'Tersini hatırlamıyorum, aç kapıyı!'],
    stutterFormatter: (ans) =>
      `${ans.slice(0, 2)}... bekle... ${ans.slice(0, 4)}- ${ans}! Nefes alamıyorum!`,
  },
  {
    id: 10,
    difficulty: 'hard',
    question: 'Girişteki saçma güvenlik kelimesi ne?',
    getExpectedAnswer: (codes) => codes.sacmaKelime,
    wrongMimicAnswers: ['Kırmızı Çanta mıydı?', 'Soğuk Çay... hayır, başka bir şeydi.'],
    stutterFormatter: (ans) =>
      `${ans.split(' ')[0]}... ah, karanlıkta kafam durdu... ${ans}!`,
  },
  {
    id: 11,
    difficulty: 'hard',
    question: "Acil durum 2'li protokol kodu ne?",
    getExpectedAnswer: (codes) => codes.protokolKodu,
    wrongMimicAnswers: ['A1-000... ne önemi var, geliyor!', 'X4-112 değil miydi?'],
    stutterFormatter: (ans) =>
      `${ans.slice(0, 3)}... ${ans.slice(3, 4)}... ${ans}! Çabuk ol!`,
  },
  {
    id: 12,
    difficulty: 'hard',
    question: 'İntroda saat tam kaçta elektrikler kesildi?',
    getExpectedAnswer: (codes) => codes.kesintiSaati,
    wrongMimicAnswers: ['00:05 civarıydı.', 'Saat 01:00 gibi gitti.'],
    stutterFormatter: (ans) =>
      `00:... el feneri titredi... ${ans} falandı, ${ans}!`,
  },
];

export const INITIAL_SQUAD: Record<SquadMemberId, SquadMemberState> = {
  osman: {
    id: 'osman',
    name: 'Osman',
    role: 'Ekip Lideri',
    portrait: '/profil_osman.jpg',
    alive: true,
    bpm: 74,
    locationLabel: 'Okul Bahçesi',
    locationPin: 'bahce',
  },
  kerem: {
    id: 'kerem',
    name: 'Kerem',
    role: 'Telsiz & Sinyal',
    portrait: '/profil_kerem.jpg',
    alive: true,
    bpm: 78,
    locationLabel: 'Okul Bahçesi',
    locationPin: 'bahce',
  },
  ebubekir: {
    id: 'ebubekir',
    name: 'Ebubekir',
    role: 'Harita & Gözlem',
    portrait: '/profil_ebubekir.jpg',
    alive: true,
    bpm: 72,
    locationLabel: 'Okul Bahçesi',
    locationPin: 'bahce',
  },
  sefa: {
    id: 'sefa',
    name: 'Sefa',
    role: 'Teknik & Kamera',
    portrait: '/profil_sefa.jpg',
    alive: true,
    bpm: 80,
    locationLabel: 'Okul Bahçesi',
    locationPin: 'bahce',
  },
};

/** Harita üzerindeki pin koordinatları (public/kampus_harita.jpg geometrisine birebir hizalı) */
export const MAP_PINS: MapPinDefinition[] = [
  {
    id: 'bahce',
    label: 'Okul Bahçesi',
    shortCode: 'A-BLOK',
    x: 36,
    y: 28,
    entryScene: 'bahce',
  },
  {
    id: 'pansiyon',
    label: 'Pansiyon',
    shortCode: 'YURT',
    x: 67,
    y: 28,
    entryScene: 'pansiyon',
  },
  {
    id: 'konferans_sahne',
    label: 'Yuvarlak Bina / Konferans',
    shortCode: 'KONF',
    x: 51,
    y: 67,
    entryScene: 'konferans_sahne',
  },
  {
    id: 'halisaha',
    label: 'Halı Saha',
    shortCode: 'SAHA',
    x: 21,
    y: 68,
    entryScene: 'halisaha',
  },
  {
    id: 'spor_salonu',
    label: 'Spor Salonu',
    shortCode: 'SPOR',
    x: 80,
    y: 65,
    isLockedBuilding: true,
    lockedWarning:
      'Kapı içeriden sürgülenmiş. Arkasından metalik bir sürtünme sesi geliyor...',
  },
];

export function buildIntroLines(codes: DynamicMatchCodes): DialogueLine[] {
  return [
    {
      speaker: 'osman',
      speakerName: 'OSMAN',
      portrait: '/profil_osman.jpg',
      text: 'Kayıt başladı. Tarih 26 Aralık 2026, saat 00:00. Düziçi Bilim Fen Lisesi kampüsündeyiz. Feneri ilk ben açıyorum.',
      emotion: 'normal',
    },
    {
      speaker: 'kerem',
      speakerName: 'KEREM',
      portrait: '/profil_kerem.jpg',
      text: `Telsiz kalibrasyonu tamamlandı. Ana frekansımız ${codes.frekans}. Bu gecenin resmi takım kodu ${codes.takimKodu} olarak kaydedildi.`,
      emotion: 'normal',
    },
    {
      speaker: 'ebubekir',
      speakerName: 'EBUBEKİR',
      portrait: '/profil_ebubekir.jpg',
      text: `Giriş tutanağı hazır. Ters doğrulama kelimesi "${codes.tersKelime}" (tersten ${codes.tersKelimeTers}). Acil durum 2'li protokol kodu: ${codes.protokolKodu}.`,
      emotion: 'normal',
    },
    {
      speaker: 'sefa',
      speakerName: 'SEFA',
      portrait: '/profil_sefa.jpg',
      text: `Kayıt cihazı sorunsuz çalışıyor. Kapıdaki absürt doğrulama kelimesini de sisteme işledim: "${codes.sacmaKelime}". Not alın, bir daha tekrar etmeyeceğiz.`,
      emotion: 'normal',
    },
    {
      speaker: 'sistem',
      speakerName: 'KAMERA KAYDI',
      text: `[${codes.kesintiSaati}] — KAMPÜS ANA TRAFOSU ANİDEN KESİLDİ. TÜM ÇEVRE AYDINLATMASI SÖNDÜ.`,
      emotion: 'tremble',
    },
    {
      speaker: 'osman',
      speakerName: 'OSMAN',
      portrait: '/profil_osman.jpg',
      text: `Saat tam ${codes.kesintiSaati}... Elektrikler bir anda gitti. Eğer karanlıkta birbirimizden koparsak, sesimizi taklit eden bir şey olursa diye tek bir güvenlik parolası belirleyeceğim.`,
      emotion: 'tremble',
    },
  ];
}

export const SPLIT_DECISION_LINES: DialogueLine[] = [
  {
    speaker: 'ebubekir',
    speakerName: 'EBUBEKİR',
    portrait: '/profil_ebubekir.jpg',
    text: 'Saat ilerliyor ve kampüs düşündüğümüzden büyük. Dört kişi tek fener hattında gezersek pil ve zaman 06:00 olmadan tükenir.',
    emotion: 'tremble',
  },
  {
    speaker: 'kerem',
    speakerName: 'KEREM',
    portrait: '/profil_kerem.jpg',
    text: 'İkiye iki bölünürsek diğer binaları tararız ama telsiz hattı parazitli. Birimiz koparsa karşıdaki sesin gerçekten biz olup olmadığını nasıl bileceğiz?',
    emotion: 'tremble',
  },
  {
    speaker: 'osman',
    speakerName: 'OSMAN',
    portrait: '/profil_osman.jpg',
    text: 'Karar bende. Ya birlikte kalıp güvenliği seçeceğiz, ya da 2-2 bölünüp zamana karşı yarışacağız.',
    emotion: 'normal',
  },
];

export const CHAPTER_4_BREAKDOWN_LINES: DialogueLine[] = [
  {
    speaker: 'sefa',
    speakerName: 'SEFA',
    portrait: '/profil_sefa.jpg',
    text: 'Saat 04:00 geçti... duvarlar nefes alıyor gibi! Az önce koridorda kendi sesimi duydum Osman, kendi sesim beni çağırıyordu!',
    emotion: 'panic',
  },
  {
    speaker: 'kerem',
    speakerName: 'KEREM',
    portrait: '/profil_kerem.jpg',
    text: 'Zil çalmayacak mı?! Hiç sabah olmayacak mı bu okulda?! Fenerin pili bitiyor, hepimiz burada kalacağız!',
    emotion: 'panic',
  },
  {
    speaker: 'osman',
    speakerName: 'OSMAN',
    portrait: '/profil_osman.jpg',
    text: 'Kendinize gelin! Halı saha projektörünü yakarsak karanlığı kırarız. Kara kutuları toplayıp 06:00 ziline kadar dayanmak zorundayız!',
    emotion: 'tremble',
  },
];

/**
 * 9 Keşif Sahnesi ve Metroidvania Kilit Zinciri
 */
export const SCENES: Record<SceneId, SceneDefinition> = {
  bahce: {
    id: 'bahce',
    title: 'Okul Bahçesi',
    subtitle: 'A-Blok Ön Avlu',
    image: '/bahce.jpg',
    mapPin: 'bahce',
    hotspots: [
      {
        id: 'bahce_ana_kapi',
        label: 'Okul Ana Giriş Kapısı',
        actionTag: '[GİR]',
        x: 49,
        y: 56,
        radius: 11,
        targetScene: 'okul_giris',
        timeCostMinutes: 8,
      },
      {
        id: 'bahce_isikli_pencere',
        label: 'Üst Kat Işıklı Pencere',
        actionTag: '[İNCELE]',
        x: 65,
        y: 16,
        radius: 9,
        setsFlag: 'seen_bahce_window',
        timeCostMinutes: 6,
        inspectLines: (state) => [
          {
            speaker: 'ebubekir',
            speakerName: 'EBUBEKİR',
            portrait: '/profil_ebubekir.jpg',
            text:
              state.minutesSinceMidnight >= 240
                ? 'Hâlâ orada! Perde kıpırdadı... Pencereden bakan şeyin gözleri ışığı yansıtmıyor!'
                : 'Tüm bina zifiri karanlık ama üçüncü katta tek bir pencerenin ışığı yanıyor. Az önce orada uzun bir gölge duruyordu.',
            emotion: state.minutesSinceMidnight >= 240 ? 'panic' : 'tremble',
          },
        ],
      },
      {
        id: 'bahce_sigorta_panosu',
        label: 'Halı Saha Projektör Sigortası',
        actionTag: '[AL]',
        x: 88,
        y: 55,
        radius: 11,
        givesItem: 'projektor_sigortasi',
        setsFlag: 'has_fuse',
        hideIfFlag: 'has_fuse',
        timeCostMinutes: 10,
        inspectLines: () => [
          {
            speaker: 'sefa',
            speakerName: 'SEFA',
            portrait: '/profil_sefa.jpg',
            text: 'Bahçe duvarındaki elektrik panosu kırılmış ama yüksek amperli Projektör Sigortası sağlam! Halı sahanın projektörlerini bununla çalıştırabiliriz.',
            emotion: 'normal',
          },
        ],
      },
      {
        id: 'bahce_yan_kapi',
        label: 'Kazan Dairesi Demir Kapısı',
        actionTag: '[İNCELE]',
        x: 17,
        y: 52,
        radius: 9,
        isLockedSideDoor: true,
        lockedMessage:
          'Paslı asma kilitle mühürlenmiş. İçeriden su borularına vurulan ritmik bir tıklama sesi geliyor.',
      },
    ],
  },

  okul_giris: {
    id: 'okul_giris',
    title: 'Okul Ana Giriş',
    subtitle: 'Zemin Kat Turnike & Lobi',
    image: '/okul_giris.jpg',
    mapPin: 'bahce',
    backScene: 'bahce',
    hotspots: [
      {
        id: 'giris_9c_kapisi',
        label: 'Üst Kat — 9/C Sınıfı',
        actionTag: '[GİR]',
        x: 52,
        y: 46,
        radius: 12,
        targetScene: 'sinif_9c',
        requiresItem: 'nobetci_anahtari',
        lockedMessage:
          'Okul iç güvenlik kapısı kilitli. Nöbetçi anahtarı gerekli — Pansiyonda olabilir.',
        timeCostMinutes: 12,
      },
      {
        id: 'giris_mudur_kapisi',
        label: 'Müdür Odası Kapısı',
        actionTag: '[İNCELE]',
        x: 24,
        y: 54,
        radius: 9,
        isLockedSideDoor: true,
        lockedMessage:
          'Kapı içeriden çift kilitli. Anahtar deliğinden soğuk bir hava akımı geliyor.',
      },
      {
        id: 'giris_duyuru_panosu',
        label: '2026 Nöbet Çizelgesi',
        actionTag: '[İNCELE]',
        x: 78,
        y: 44,
        radius: 10,
        setsFlag: 'read_notice_board',
        timeCostMinutes: 5,
        inspectLines: () => [
          {
            speaker: 'osman',
            speakerName: 'OSMAN',
            portrait: '/profil_osman.jpg',
            text: 'Nöbetçi defterinin son sayfası yırtılmış. Sadece kırmızı kalemle bir not kazınmış: "Pansiyon yemekhanesindeki kutuyu almadan sahaya çıkma."',
            emotion: 'tremble',
          },
        ],
      },
    ],
  },

  sinif_9c: {
    id: 'sinif_9c',
    title: '9/C Sınıfı',
    subtitle: 'A-Blok 3. Kat — Işıklı Pencere',
    image: '/sinif_9c.jpg',
    mapPin: 'bahce',
    backScene: 'okul_giris',
    hotspots: [
      {
        id: 'sinif_kara_kutu_02',
        label: 'Kara Kutu #02 (Öğretmen Masası)',
        actionTag: '[AL]',
        x: 42,
        y: 58,
        radius: 11,
        givesBlackBox: 'box_02',
        setsFlag: 'found_box_02',
        hideIfFlag: 'found_box_02',
        timeCostMinutes: 14,
        inspectLines: () => [
          {
            speaker: 'sefa',
            speakerName: 'SEFA',
            portrait: '/profil_sefa.jpg',
            text: 'KARA KUTU #02 bulundu! İçinde 9/C yoklama kaseti var... 29 öğrencinin adının altında 30. bir isim yazıyor ama mürekkep kazınmış: "AFŞİN".',
            emotion: 'tremble',
          },
        ],
      },
      {
        id: 'sinif_tahta',
        label: 'Akıllı Tahta Yansıması',
        actionTag: '[İNCELE]',
        x: 64,
        y: 38,
        radius: 11,
        setsFlag: 'inspected_board',
        timeCostMinutes: 6,
        inspectLines: (state) => [
          {
            speaker: 'kerem',
            speakerName: 'KEREM',
            portrait: '/profil_kerem.jpg',
            text:
              state.minutesSinceMidnight >= 240
                ? 'Tahtaya tırnakla aynı cümle kazınmış: "SESİNİ BANA VER." Buradan hemen çıkalım!'
                : 'Siyah tahta ekranı kapalı ama toz tabakasının üstünde parmak izleriyle "06:00 ZİLİ ÇALMAYACAK" yazılmış.',
            emotion: state.minutesSinceMidnight >= 240 ? 'panic' : 'tremble',
          },
        ],
      },
      {
        id: 'sinif_depo_kapisi',
        label: 'Arka Malzeme Dolabı',
        actionTag: '[İNCELE]',
        x: 18,
        y: 52,
        radius: 9,
        isLockedSideDoor: true,
        lockedMessage:
          'Dolap kapağı sıkışmış. Zorlayınca içeriden ağır bir soluma sesi duyuldu, hemen bıraktın.',
      },
    ],
  },

  pansiyon: {
    id: 'pansiyon',
    title: 'Pansiyon Önü',
    subtitle: 'Erkek / Kız Öğrenci Yurdu Girişi',
    image: '/pansiyon.jpg',
    mapPin: 'pansiyon',
    hotspots: [
      {
        id: 'pansiyon_cam_kapi',
        label: 'Pansiyon Cam Giriş Kapısı',
        actionTag: '[GİR]',
        x: 50,
        y: 62,
        radius: 12,
        targetScene: 'koridor',
        timeCostMinutes: 10,
      },
      {
        id: 'pansiyon_ust_pencere',
        label: 'Üst Kat 4 Kişilik Oda Penceresi',
        actionTag: '[İNCELE]',
        x: 70,
        y: 22,
        radius: 10,
        setsFlag: 'seen_dorm_window',
        timeCostMinutes: 6,
        inspectLines: () => [
          {
            speaker: 'osman',
            speakerName: 'OSMAN',
            portrait: '/profil_osman.jpg',
            text: 'Üst kattaki odanın perdesi aralık. Bir fener ışığı tam bize doğru iki kez yanıp söndü... ama o katta kimse yok.',
            emotion: 'tremble',
          },
        ],
      },
      {
        id: 'pansiyon_yangin_kapisi',
        label: 'Yangın Merdiveni Kapısı',
        actionTag: '[İNCELE]',
        x: 18,
        y: 58,
        radius: 9,
        isLockedSideDoor: true,
        lockedMessage:
          'Dışarıdan zincirle kilitlenmiş. Metal zincir hâlâ soğuk değil, biri az önce dokunmuş.',
      },
    ],
  },

  koridor: {
    id: 'koridor',
    title: 'Pansiyon Koridoru',
    subtitle: 'Zemin Kat — Acil Çıkış Hattı',
    image: '/koridor.jpg',
    mapPin: 'pansiyon',
    backScene: 'pansiyon',
    hotspots: [
      {
        id: 'koridor_yemekhane_gecidi',
        label: 'Yemekhane Geçidi',
        actionTag: '[GİR]',
        x: 50,
        y: 44,
        radius: 11,
        targetScene: 'yemekhane',
        timeCostMinutes: 10,
      },
      {
        id: 'koridor_nobetci_anahtari',
        label: 'Nöbetçi Öğretmen Anahtarlığı',
        actionTag: '[AL]',
        x: 63,
        y: 52,
        radius: 10,
        givesItem: 'nobetci_anahtari',
        setsFlag: 'has_key',
        hideIfFlag: 'has_key',
        timeCostMinutes: 10,
        inspectLines: () => [
          {
            speaker: 'osman',
            speakerName: 'OSMAN',
            portrait: '/profil_osman.jpg',
            text: 'Duvar panosundaki kancada Nöbetçi Anahtarı asılı kalmış! Artık Okul Ana Girişinden 9/C sınıfına çıkabiliriz.',
            emotion: 'normal',
          },
        ],
      },
      {
        id: 'koridor_oda_201',
        label: 'Oda 201 Kapısı',
        actionTag: '[İNCELE]',
        x: 18,
        y: 50,
        radius: 10,
        isLockedSideDoor: true,
        lockedMessage:
          'Oda 201 içeriden sürgülü. Kapı kolu sen dokunmadan hafifçe aşağı eğildi.',
      },
      {
        id: 'koridor_oda_206',
        label: 'Oda 206 Kapısı',
        actionTag: '[İNCELE]',
        x: 84,
        y: 50,
        radius: 10,
        isLockedSideDoor: true,
        lockedMessage:
          'Kapı kilitli. Altındaki boşluktan cızırtılı bir telsiz sesi sızıyor.',
      },
    ],
  },

  yemekhane: {
    id: 'yemekhane',
    title: 'Pansiyon Yemekhanesi',
    subtitle: 'Servis Tezgahı & Depo',
    image: '/yemekhane.jpg',
    mapPin: 'pansiyon',
    backScene: 'koridor',
    hotspots: [
      {
        id: 'yemekhane_kara_kutu_01',
        label: 'Kara Kutu #01 (Servis Tezgahı Altı)',
        actionTag: '[AL]',
        x: 48,
        y: 56,
        radius: 12,
        givesBlackBox: 'box_01',
        setsFlag: 'found_box_01',
        hideIfFlag: 'found_box_01',
        timeCostMinutes: 14,
        inspectLines: () => [
          {
            speaker: 'kerem',
            speakerName: 'KEREM',
            portrait: '/profil_kerem.jpg',
            text: 'KARA KUTU #01 elimizde! Manyetik şeritte şu kayıt var: "Ses frekanslarını kopyalıyor. GPS sinyali tutmuyorsa asla kapıyı açmayın."',
            emotion: 'tremble',
          },
        ],
      },
      {
        id: 'yemekhane_mutfak_kapisi',
        label: 'Soğuk Hava Deposu Kapısı',
        actionTag: '[İNCELE]',
        x: 80,
        y: 48,
        radius: 10,
        isLockedSideDoor: true,
        lockedMessage:
          'Ağır çelik kapı buz tutmuş sürgüyle kapalı. Metal yüzeyi içeriden çizilmiş.',
      },
    ],
  },

  konferans_sahne: {
    id: 'konferans_sahne',
    title: 'Konferans Sahnesi',
    subtitle: 'Yuvarlak Bina — Ana Salon',
    image: '/konferans_sahne.jpg',
    mapPin: 'konferans_sahne',
    turnAroundScene: 'konferans_koltuklar',
    turnAroundLabel: 'ARKANA BAK',
    hotspots: [
      {
        id: 'konferans_kursu_box03',
        label: 'Kürsü — Kara Kutu #03',
        actionTag: '[AL]',
        x: 39.5,
        y: 57,
        radius: 10,
        givesBlackBox: 'box_03',
        setsFlag: 'found_box_03',
        hideIfFlag: 'found_box_03',
        timeCostMinutes: 14,
        inspectLines: () => [
          {
            speaker: 'ebubekir',
            speakerName: 'EBUBEKİR',
            portrait: '/profil_ebubekir.jpg',
            text: 'KARA KUTU #03 kürsünün mikrofon kablosuna bağlıydı! Son ses kaydı: "Projektör sigortasını halı sahaya tak, ışık onu geri iter."',
            emotion: 'tremble',
          },
        ],
      },
      {
        id: 'konferans_dosya_00',
        label: 'DOSYA #00 — Zaman Çizgisi Terminali',
        actionTag: '[AÇ]',
        x: 39.5,
        y: 66,
        radius: 10,
        requiresCompletedRun: true,
        triggersTerminal: true,
      },
      {
        id: 'konferans_projeksiyon',
        label: 'Projeksiyon Perdesi (VHS Yansıması)',
        actionTag: '[İNCELE]',
        x: 50,
        y: 38,
        radius: 14,
        setsFlag: 'seen_vhs_projection',
        timeCostMinutes: 8,
        inspectLines: (state) => [
          {
            speaker: 'sefa',
            speakerName: 'SEFA',
            portrait: '/profil_sefa.jpg',
            text: `Projeksiyon cihazı fişe takılı bile değil ama perdede bozuk bir VHS karesi yanıp sönüyor! Parazitin arasında 4 haneli bir frekans seçiliyor: [${state.codes.secretFreqCode}]...`,
            emotion: 'tremble',
          },
        ],
      },
      {
        id: 'konferans_kulis',
        label: 'Kulis Yan Kapısı',
        actionTag: '[İNCELE]',
        x: 84,
        y: 50,
        radius: 9,
        isLockedSideDoor: true,
        lockedMessage:
          'Kulis kapısı içeriden ağır bir sandalyeyle desteklenmiş, açılmıyor.',
      },
    ],
  },

  konferans_koltuklar: {
    id: 'konferans_koltuklar',
    title: 'Konferans Koltukları',
    subtitle: 'Arka Kontrol Odası Açısı',
    image: '/konferans_koltuklar.jpg',
    mapPin: 'konferans_sahne',
    turnAroundScene: 'konferans_sahne',
    turnAroundLabel: 'SAHNEYE DÖN',
    hotspots: [
      {
        id: 'konferans_kontrol_penceresi',
        label: 'Arka Kontrol Odası Camı',
        actionTag: '[İNCELE]',
        x: 50,
        y: 26,
        radius: 12,
        setsFlag: 'checked_control_booth',
        timeCostMinutes: 10,
        inspectLines: () => [
          {
            speaker: 'osman',
            speakerName: 'OSMAN',
            portrait: '/profil_osman.jpg',
            text: 'Arka ses kontrol camının arkasında uzun bir siluet hareket etti! Feneri cama tuttuğum an kayboldu... yalnız değiliz!',
            emotion: 'panic',
          },
        ],
      },
      {
        id: 'konferans_cikis_kapisi',
        label: 'Salon Çıkış Kapısı',
        actionTag: '[İNCELE]',
        x: 18,
        y: 55,
        radius: 9,
        isLockedSideDoor: true,
        lockedMessage:
          'Yangın barı kilitli değil ama dışarıdan biri kapı kolunu sıkıca tutuyor.',
      },
    ],
  },

  halisaha: {
    id: 'halisaha',
    title: 'Halı Saha',
    subtitle: 'Arka Kampüs — 4. Bölüm Yüzleşme Alanı',
    image: '/halisaha.jpg',
    mapPin: 'halisaha',
    isPitchBlackWithoutFlag: 'projector_powered',
    hotspots: [
      {
        id: 'halisaha_sigorta_kutusu',
        label: 'Projektör Direği Sigorta Kutusu',
        actionTag: '[TAK]',
        x: 33,
        y: 52,
        radius: 13,
        requiresItem: 'projektor_sigortasi',
        lockedMessage:
          'Halı saha zifiri karanlık. Projektör direğinin sigortası sökülmüş — Okul Bahçesindeki panoda olabilir.',
        setsFlag: 'projector_powered',
        hideIfFlag: 'projector_powered',
        timeCostMinutes: 15,
      },
      {
        id: 'halisaha_final_yuzlesme',
        label: 'Kale Önündeki Siluet (Final Yüzleşmesi)',
        actionTag: '[İNCELE]',
        x: 50,
        y: 56,
        radius: 14,
        requiresFlag: 'projector_powered',
        setsFlag: 'trigger_final_confrontation',
        timeCostMinutes: 15,
      },
    ],
  },
};

/** 5 Ana Son Verisi */
export const ENDINGS: Record<EndingId, EndingDefinition> = {
  pacifist: {
    id: 'pacifist',
    number: 'SON 01',
    title: 'Tam Kurtuluş',
    subtitle: '06:00 Sabah Zili — Altın Yıldız',
    badgeText: 'PACIFIST SON',
    summary:
      'Dört arkadaşın tamamı sağ kaldı, üç Kara Kutu eksiksiz kurtarıldı ve Halı Saha projektörleriyle Afşin karanlığa püskürtüldü.',
    epilogueLines: [
      'Saat tam 06:00. Kampüs hoparlörlerinden çatlak ama gerçek sabah zili yankılandı.',
      'Halı sahanın projektörleri sönmeden önce tel örgülerin ardındaki uzun gölge sisin içine çekildi.',
      'Osman, Kerem, Ebubekir ve Sefa üç Kara Kutuyla birlikte ana kapıdan gün ışığına çıktı.',
      '26 Aralık 2026 gecesi resmi kayıtlara "çözülen anomali" olarak işlendi.',
    ],
    accent: 'gold',
    unlockHint:
      '4 ekip üyesini hayatta tut, 3 Kara Kutuyu topla ve Halı Saha finalini başarıyla geç.',
  },
  sole_survivor: {
    id: 'sole_survivor',
    number: 'SON 02',
    title: '2026 DBFL Incident',
    subtitle: 'Tek Hayatta Kalan — Gizliliği Kaldırılmış Olay Raporu',
    badgeText: 'TEK HAYATTA KALAN',
    summary:
      'Ekip arkadaşların gecenin içinde kayboldu ama Osman sabah 06:00 ziline kadar hayatta kalıp kanıtları dışarı çıkardı.',
    epilogueLines: [
      'DOSYA NO: TR-80-DBFL-2026 // GİZLİLİĞİ KALDIRILDI.',
      'Sabah 06:04 itibarıyla kampüs bahçesinde bilinci açık halde yalnızca ekip lideri Osman bulundu.',
      'Diğer ekip üyelerinin telsiz sinyalleri 03:00–05:30 aralığında kesildi; kampüste hiçbir izlerine rastlanmadı.',
      'Osman ifadesinde tek bir cümle tekrarladı: "Telsizdeki sesler onların değildi."',
    ],
    accent: 'slate',
    unlockHint:
      'Ekip kayıplarıyla (veya tüm kutuları toplamadan) Osman olarak 06:00 finalini aş.',
  },
  betrayal: {
    id: 'betrayal',
    number: 'SON 03',
    title: 'Yanımdaki Kimdi?',
    subtitle: '05:55 — İhanet / Klon Sonu',
    badgeText: 'KLON SIZMASI',
    summary:
      'Telsiz krizinde ekibe kabul ettiğin ses gerçek arkadaşın değildi. Şafak sökmesine 5 dakika kala gerçek telsiz hattı açıldı.',
    epilogueLines: [
      '05:55 — Telsizden kırık, nefes nefese bir ses yükseldi:',
      '"OSMAN! YANINDAKİ BEN DEĞİLİM! SAKIN ARKANA BAKMA!"',
      'Sol elindeki fener titredi. Yanında yürüyen kişinin boyu yavaşça uzamaya başladı...',
      '[YAYIN KESİLDİ — KAMERA KASETİ BOZUK]',
    ],
    accent: 'crimson',
    unlockHint:
      'Telsiz taklitçi krizinde sahte arkadaşı ekibe kabul et ve finale ulaş.',
  },
  signal_lost: {
    id: 'signal_lost',
    number: 'SON 04',
    title: 'Sinyal Kayıp',
    subtitle: 'KURTULAN YOK',
    badgeText: 'KÖTÜ SON',
    summary:
      'El feneri pili tükendi veya Afşin karanlıkta ekibe ulaştı. Dört GPS sinyali de aynı saniyede sustu.',
    epilogueLines: [
      'TÜM EKİP TELEMETRİLERİ KOPTU — 4/4 SİNYAL KAYIP.',
      'Ertesi sabah güvenlik kameraları yalnızca boş bahçeyi ve yerde yanan sönük bir feneri kaydetti.',
      'Telsiz frekansından hâlâ dört farklı ses aynı cümleyi tekrar ediyor.',
      'KURTULAN YOK.',
    ],
    accent: 'blood',
    unlockHint:
      'Fener pili %0 olduğunda veya Afşin karşılaşmasında yakalandığında tetiklenir.',
  },
  timeline_reset: {
    id: 'timeline_reset',
    number: 'SON 05',
    title: 'Zaman Çizgisi Kırılımı',
    subtitle: 'DOSYA #00 — Döngü Sonlandırıldı',
    badgeText: 'GİZLİ SON',
    summary:
      'İkinci zaman çizgisinde Konferans Sahnesi kürsüsündeki DOSYA #00 kilidini açtın ve projeksiyondaki 4 haneli frekans koduyla 26 Aralık döngüsünü kırdın.',
    epilogueLines: [
      'FREKANS ONAYLANDI — ZAMAN ÇİZGİSİ SIFIRLANIYOR.',
      'Konferans salonundaki projeksiyon perdesi beyaza büründü; 2026 DBFL kayıtları manyetik şeritten silindi.',
      'Takvim 26 Aralık 2026 00:00\'ı gösterdi ama bu kez elektrikler hiç kesilmedi.',
      'Afşin hiç var olmadı. Döngü kırıldı.',
    ],
    accent: 'cyan',
    unlockHint:
      'Oyunu en az 1 kez bitirdikten sonra Konferans Sahnesi kürsüsündeki DOSYA #00 terminaline projeksiyon kodunu gir.',
  },
};

export const ENDING_ORDER: EndingId[] = [
  'pacifist',
  'sole_survivor',
  'betrayal',
  'signal_lost',
  'timeline_reset',
];
