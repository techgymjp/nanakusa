// ひと休みの画面と、アプリだけで使う文
export const KEYS3 = ['pause', 'resume', 'redo', 'redoNo', 'redoN', 'privacy', 'adset'];
const P = (...v) => { if (v.length !== KEYS3.length) throw Error(v[0]); return Object.fromEntries(KEYS3.map((k, i) => [k, v[i]])); };
export const APP = {
ja: P('ひと休み', 'つづける', '広告を見て、よそい直す', 'このまま味わう', 'よそい直し', 'プライバシーポリシー', '広告の設定'),
en: P('Paused', 'Resume', 'Watch an ad and serve again', 'Enjoy it as it is', 'Served again', 'Privacy policy', 'Ad settings'),
es: P('En pausa', 'Continuar', 'Ver un anuncio y servir otra vez', 'Dejarlo así', 'Servido otra vez', 'Política de privacidad', 'Ajustes de anuncios'),
pt: P('Em pausa', 'Continuar', 'Ver um anúncio e servir de novo', 'Deixar assim', 'Servido de novo', 'Política de privacidade', 'Configurar anúncios'),
de: P('Pause', 'Weiter', 'Werbung ansehen und neu servieren', 'So genießen', 'Neu serviert', 'Datenschutzerklärung', 'Werbeeinstellungen'),
fr: P('Pause', 'Reprendre', 'Voir une pub et resservir', 'Le garder ainsi', 'Resservi', 'Politique de confidentialité', 'Réglages des pubs'),
it: P('In pausa', 'Continua', 'Guarda un annuncio e servi di nuovo', 'Va bene così', 'Servito di nuovo', 'Informativa sulla privacy', 'Impostazioni annunci'),
ko: P('잠시 쉬기', '계속하기', '광고를 보고 다시 담기', '이대로 먹기', '다시 담기', '개인정보처리방침', '광고 설정'),
'zh-Hant': P('休息一下', '繼續', '看廣告，重新盛碗', '就這樣享用', '重新盛碗', '隱私權政策', '廣告設定'),
id: P('Jeda', 'Lanjutkan', 'Tonton iklan dan sajikan lagi', 'Nikmati saja', 'Disajikan lagi', 'Kebijakan privasi', 'Setelan iklan'),
ru: P('Пауза', 'Продолжить', 'Посмотреть рекламу и подать заново', 'Оставить так', 'Подано заново', 'Политика конфиденциальности', 'Настройки рекламы'),
vi: P('Tạm dừng', 'Tiếp tục', 'Xem quảng cáo và múc lại', 'Cứ thế thưởng thức', 'Múc lại', 'Chính sách quyền riêng tư', 'Cài đặt quảng cáo'),
tr: P('Duraklatıldı', 'Devam et', 'Reklam izle, yeniden servis et', 'Böyle kalsın', 'Yeniden servis', 'Gizlilik politikası', 'Reklam ayarları'),
th: P('พักสักครู่', 'เล่นต่อ', 'ดูโฆษณาแล้วตักใหม่', 'กินแบบนี้เลย', 'ตักใหม่', 'นโยบายความเป็นส่วนตัว', 'การตั้งค่าโฆษณา'),
ar: P('استراحة', 'متابعة', 'شاهد إعلانًا واسكب من جديد', 'استمتع بها كما هي', 'سُكبت من جديد', 'سياسة الخصوصية', 'إعدادات الإعلانات'),
hi: P('थोड़ा आराम', 'जारी रखें', 'विज्ञापन देखकर फिर से परोसें', 'ऐसे ही खाएँ', 'फिर से परोसा', 'निजता नीति', 'विज्ञापन सेटिंग'),
bn: P('একটু বিরতি', 'চালিয়ে যান', 'বিজ্ঞাপন দেখে আবার পরিবেশন করুন', 'এভাবেই খান', 'আবার পরিবেশন', 'গোপনীয়তা নীতি', 'বিজ্ঞাপন সেটিংস'),
ur: P('ذرا وقفہ', 'جاری رکھیں', 'اشتہار دیکھ کر دوبارہ پیش کریں', 'ایسے ہی کھائیں', 'دوبارہ پیش کیا', 'رازداری کی پالیسی', 'اشتہار کی ترتیبات'),
sw: P('Pumzika', 'Endelea', 'Tazama tangazo, pakua tena', 'Furahia hivi hivi', 'Imepakuliwa tena', 'Sera ya faragha', 'Mipangilio ya matangazo'),
ta: P('சிறு இடைவேளை', 'தொடர்க', 'விளம்பரம் பார்த்து மீண்டும் பரிமாறு', 'இப்படியே சுவைக்க', 'மீண்டும் பரிமாறியது', 'தனியுரிமைக் கொள்கை', 'விளம்பர அமைப்புகள்'),
};
