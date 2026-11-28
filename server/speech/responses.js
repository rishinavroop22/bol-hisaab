// Spoken replies. Hindi is Hinglish in Latin script (most reliable across TTS voices);
// Telugu and Kannada use native script for te-IN / kn-IN voices.
// NOTE for the team: Telugu and Kannada lines should be checked by a native speaker.
import { daysBetween } from '../nlu/dates.js';

export const LANGS = {
  hi: { code: 'hi-IN', name: 'हिंदी', english: 'Hindi' },
  te: { code: 'te-IN', name: 'తెలుగు', english: 'Telugu' },
  kn: { code: 'kn-IN', name: 'ಕನ್ನಡ', english: 'Kannada' },
};

export function amt(n) {
  return Math.round(Number(n) || 0).toLocaleString('en-IN');
}

const WEEKDAYS = {
  hi: ['Ravivar', 'Somvar', 'Mangalvar', 'Budhvar', 'Guruvar', 'Shukravar', 'Shanivar'],
  te: ['ఆదివారం', 'సోమవారం', 'మంగళవారం', 'బుధవారం', 'గురువారం', 'శుక్రవారం', 'శనివారం'],
  kn: ['ಭಾನುವಾರ', 'ಸೋಮವಾರ', 'ಮಂಗಳವಾರ', 'ಬುಧವಾರ', 'ಗುರುವಾರ', 'ಶುಕ್ರವಾರ', 'ಶನಿವಾರ'],
};

const T = {
  hi: {
    today: 'aaj', yesterday: 'kal', dby: 'parson', dateN: (d, wd) => `${wd}, ${d} tarikh`,
    full: 'poora din', half: 'aadha din', days: (n) => `${n} din`,
    readWork: (x) => `${x.newName ? `Naya naam, ${x.emp}. ` : ''}${x.emp}, ${x.date}, ${x.day}${x.wage ? `, roz ke ${x.wage} ke hisaab se` : ''}. ${x.due} mein se ${x.paid} mila, ${x.rest}. Sahi hai?`,
    restOwed: (b) => `${b} baaki`, restZero: 'poora mil gaya', restOver: (b) => `${b} zyada mila`,
    readPayment: (x) => `${x.newName ? `Naya naam, ${x.emp}. ` : ''}${x.emp} se ${x.date} ${x.amount} rupaye mile. Sahi hai?`,
    readAdvance: (x) => `${x.newName ? `Naya naam, ${x.emp}. ` : ''}${x.emp} se ${x.date} ${x.amount} rupaye advance liya. Sahi hai?`,
    askEmployer: { work: 'Kiske yahan kaam kiya?', payment: 'Kisne paise diye?', advance: 'Kisse advance liya?', query: 'Kiska hisaab chahiye?' },
    askPaid: 'Kitna paisa mila? Kuch nahi mila to kuch nahi boliye.',
    askDue: 'Kitna banta tha? Ek din ki dihadi kitni hai?',
    askAmountPayment: 'Kitne rupaye mile?',
    askAmountAdvance: 'Kitne rupaye advance liya?',
    askAmountKind: (n) => `${n} rupaye banta tha, ya mila?`,
    askWhichAmount: 'Sahi paisa boliye. Jaise, 600 banta tha, 500 mila.',
    suggestEmployer: (e) => `${e} ke liye?`,
    similarEmployer: (e) => `${e}, wahi purane wale?`,
    which: 'Kya galat hai? Naam, din ya paisa?',
    askDate: 'Kaun sa din? Aaj, kal, ya tarikh boliye.',
    saved: 'Likh liya.',
    savedOwed: (e, b) => `${e} se ab ${b} rupaye baaki.`,
    savedZero: (e) => `${e} ka hisaab barabar.`,
    balance: (e, d, b) => (d > 0 ? `${e} se ${d} din ka ${b} rupaye baaki hai.` : `${e} se ${b} rupaye baaki hai.`),
    balanceZero: (e) => `${e} ka hisaab barabar hai. Kuch baaki nahi.`,
    balanceNeg: (e, b) => `${e} ka aap par ${b} rupaye advance baaki hai.`,
    noEmployer: (e) => `${e} ka koi hisaab nahi mila.`,
    totalItem: (e, b) => `${e} se ${b}`,
    total: (list, t) => `${list}. Kul ${t} rupaye baaki.`,
    totalNone: 'Abhi kisi ka kuch baaki nahi.',
    weekly: (x) => `Is hafte ${x.days} din kaam kiya, ${x.earned} kamaye, ${x.received} mile, ${x.pending} baaki.`,
    weeklyNone: 'Is hafte abhi koi kaam nahi likha.',
    unclear: 'Awaaz saaf nahi aayi. Phone muh ke paas rakhke dobara boliye.',
    noSpeech: 'Kuch sunai nahi diya. Button dabaake boliye.',
    slotMode: 'Chaliye, ek ek karke likhte hain.',
    overpaid: (p) => `Paise kaam se zyada likhe hain. Pakka ${p} mila?`,
    unusual: (a) => `${a} rupaye ek din ke? Pakka?`,
    unusualTotal: (a) => `${a} rupaye? Pakka?`,
    minWage: 'Yeh rate sarkari nyuntam majdoori se kam lagta hai. Aap kisi union ya helpline se pooch sakte hain.',
    undoAsk: (s) => `Pichla wala hataun? ${s}.`,
    undone: (s) => `Pichla wala hata diya: ${s}.`,
    undoNothing: 'Hatane ke liye kuch nahi hai.',
    entrySummary: (x) => `${x.emp}, ${x.date}, ${x.amount} rupaye`,
    help: "Aap bol sakte hain: Aaj Verma ji ke yahan kaam kiya, 600 banta tha, 400 mila. Ya, Verma ji se kitna lena hai?",
    share: (e) => `${e} ka hisaab taiyaar hai. WhatsApp ka hara button dabaiye.`,
    remind: (e) => `${e} ke liye yaad dilane ka sandesh taiyaar hai. Hara button dabaiye.`,
    cancelled: 'Theek hai, nahi likha.',
    nudge: (e, b, w) => `${e} ka ${b} rupaye ${w} hafte se baaki hai. Yaad dilaun?`,
    helpline: (e, h) => `${e} ka paisa ek mahine se zyada se baaki hai. Madad ke liye ${h} par call kar sakte hain.`,
    employerConfirmed: (e) => `${e} ne hisaab maan liya hai.`,
    employerDisputed: (e) => `${e} ne hisaab par sawal uthaya hai.`,
    unknown: 'Samajh nahi aaya. Madad ke liye madad boliye.',
    offlineSaved: 'Internet nahi hai. Yaad rakh liya, baad mein bhej dunga.',
    micDenied: 'Mic ki permission dijiye.',
    welcome: 'Namaste. Main Bol Hisaab hoon. Apni bhasha chuniye. Hindi, Telugu, ya Kannada.',
    askName: 'Apna naam boliye.',
    nameConfirm: (n) => `Aapka naam ${n}. Sahi hai?`,
    askState: 'Aap kis rajya mein kaam karte hain? Na batana ho to chhodo boliye.',
    ready: (n) => `Namaste ${n}. Ab button dabaake boliye, jaise: Aaj Verma ji ke yahan kaam kiya, 600 banta tha, 400 mila.`,
    error: 'Kuch gadbad hui. Dobara boliye.',
    noLlm: '',
  },
  te: {
    today: 'ఈ రోజు', yesterday: 'నిన్న', dby: 'మొన్న', dateN: (d, wd) => `${wd}, ${d}వ తేదీ`,
    full: 'పూర్తి రోజు', half: 'సగం రోజు', days: (n) => `${n} రోజులు`,
    readWork: (x) => `${x.newName ? `కొత్త పేరు, ${x.emp}. ` : ''}${x.emp}, ${x.date}, ${x.day}${x.wage ? `, రోజుకు ${x.wage} లెక్కన` : ''}. ${x.due} లో ${x.paid} వచ్చింది, ${x.rest}. సరేనా?`,
    restOwed: (b) => `${b} బాకీ`, restZero: 'మొత్తం వచ్చింది', restOver: (b) => `${b} ఎక్కువ వచ్చింది`,
    readPayment: (x) => `${x.newName ? `కొత్త పేరు, ${x.emp}. ` : ''}${x.emp} నుండి ${x.date} ${x.amount} రూపాయలు వచ్చాయి. సరేనా?`,
    readAdvance: (x) => `${x.newName ? `కొత్త పేరు, ${x.emp}. ` : ''}${x.emp} నుండి ${x.date} ${x.amount} రూపాయలు అడ్వాన్స్ తీసుకున్నారు. సరేనా?`,
    askEmployer: { work: 'ఎవరి దగ్గర పని చేశారు?', payment: 'ఎవరు డబ్బులు ఇచ్చారు?', advance: 'ఎవరి దగ్గర అడ్వాన్స్ తీసుకున్నారు?', query: 'ఎవరి లెక్క కావాలి?' },
    askPaid: 'ఎంత డబ్బు వచ్చింది? ఏమీ రాకపోతే ఏమీ లేదు అనండి.',
    askDue: 'ఎంత రావాలి? రోజు కూలీ ఎంత?',
    askAmountPayment: 'ఎన్ని రూపాయలు వచ్చాయి?',
    askAmountAdvance: 'ఎన్ని రూపాయలు అడ్వాన్స్ తీసుకున్నారు?',
    askAmountKind: (n) => `${n} రూపాయలు రావాలా, లేక వచ్చాయా?`,
    askWhichAmount: 'సరైన డబ్బు చెప్పండి. ఉదాహరణకు, 600 రావాలి, 500 వచ్చాయి.',
    suggestEmployer: (e) => `${e} కోసమేనా?`,
    similarEmployer: (e) => `${e}, పాతవారేనా?`,
    which: 'ఏది తప్పు? పేరు, రోజు, లేదా డబ్బు?',
    askDate: 'ఏ రోజు? ఈ రోజు, నిన్న, లేదా తేదీ చెప్పండి.',
    saved: 'రాసుకున్నాను.',
    savedOwed: (e, b) => `${e} నుండి ఇంకా ${b} రూపాయలు రావాలి.`,
    savedZero: (e) => `${e} లెక్క సరిపోయింది.`,
    balance: (e, d, b) => (d > 0 ? `${e} నుండి ${d} రోజుల ${b} రూపాయలు రావాలి.` : `${e} నుండి ${b} రూపాయలు రావాలి.`),
    balanceZero: (e) => `${e} లెక్క సరిపోయింది. ఏమీ బాకీ లేదు.`,
    balanceNeg: (e, b) => `${e} కి మీరు ${b} రూపాయలు అడ్వాన్స్ బాకీ ఉన్నారు.`,
    noEmployer: (e) => `${e} లెక్క ఏదీ లేదు.`,
    totalItem: (e, b) => `${e} నుండి ${b}`,
    total: (list, t) => `${list}. మొత్తం ${t} రూపాయలు రావాలి.`,
    totalNone: 'ఇప్పుడు ఎవరి దగ్గరా బాకీ లేదు.',
    weekly: (x) => `ఈ వారం ${x.days} రోజులు పని చేశారు, ${x.earned} సంపాదించారు, ${x.received} వచ్చాయి, ${x.pending} బాకీ.`,
    weeklyNone: 'ఈ వారం ఇంకా పని రాయలేదు.',
    unclear: 'మాట స్పష్టంగా వినిపించలేదు. ఫోన్ నోటి దగ్గర పెట్టి మళ్ళీ చెప్పండి.',
    noSpeech: 'ఏమీ వినిపించలేదు. బటన్ నొక్కి మాట్లాడండి.',
    slotMode: 'ఒక్కొక్కటిగా రాద్దాం.',
    overpaid: (p) => `పనికంటే ఎక్కువ డబ్బు రాశారు. నిజంగా ${p} వచ్చాయా?`,
    unusual: (a) => `ఒక్క రోజుకు ${a} రూపాయలా? నిజమేనా?`,
    unusualTotal: (a) => `${a} రూపాయలా? నిజమేనా?`,
    minWage: 'ఈ కూలీ ప్రభుత్వ కనీస వేతనం కంటే తక్కువగా ఉంది. యూనియన్ లేదా హెల్ప్‌లైన్‌ను అడగవచ్చు.',
    undoAsk: (s) => `చివరిది తీసేయాలా? ${s}.`,
    undone: (s) => `చివరిది తీసేశాను: ${s}.`,
    undoNothing: 'తీసేయడానికి ఏమీ లేదు.',
    entrySummary: (x) => `${x.emp}, ${x.date}, ${x.amount} రూపాయలు`,
    help: 'మీరు ఇలా చెప్పవచ్చు: ఈ రోజు వర్మ గారి దగ్గర పని చేశాను, 600 రావాలి, 400 వచ్చాయి. లేదా, వర్మ గారి నుండి ఎంత రావాలి?',
    share: (e) => `${e} లెక్క సిద్ధంగా ఉంది. WhatsApp పచ్చ బటన్ నొక్కండి.`,
    remind: (e) => `${e} కి గుర్తు చేసే సందేశం సిద్ధంగా ఉంది. పచ్చ బటన్ నొక్కండి.`,
    cancelled: 'సరే, రాయలేదు.',
    nudge: (e, b, w) => `${e} నుండి ${b} రూపాయలు ${w} వారాలుగా బాకీ ఉన్నాయి. గుర్తు చేయనా?`,
    helpline: (e, h) => `${e} డబ్బు నెల రోజులకు పైగా బాకీ ఉంది. సహాయం కోసం ${h} కి కాల్ చేయవచ్చు.`,
    employerConfirmed: (e) => `${e} లెక్కను ఒప్పుకున్నారు.`,
    employerDisputed: (e) => `${e} లెక్కపై అభ్యంతరం చెప్పారు.`,
    unknown: 'అర్థం కాలేదు. సహాయం కోసం సహాయం అనండి.',
    offlineSaved: 'ఇంటర్నెట్ లేదు. గుర్తుంచుకున్నాను, తర్వాత పంపుతాను.',
    micDenied: 'మైక్ అనుమతి ఇవ్వండి.',
    welcome: 'నమస్తే. నేను బోల్ హిసాబ్. మీ భాష ఎంచుకోండి.',
    askName: 'మీ పేరు చెప్పండి.',
    nameConfirm: (n) => `మీ పేరు ${n}. సరేనా?`,
    askState: 'మీరు ఏ రాష్ట్రంలో పని చేస్తారు? చెప్పకూడదనుకుంటే వద్దు అనండి.',
    ready: (n) => `నమస్తే ${n}. ఇప్పుడు బటన్ నొక్కి మాట్లాడండి.`,
    error: 'ఏదో పొరపాటు జరిగింది. మళ్ళీ చెప్పండి.',
  },
  kn: {
    today: 'ಇವತ್ತು', yesterday: 'ನಿನ್ನೆ', dby: 'ಮೊನ್ನೆ', dateN: (d, wd) => `${wd}, ${d}ನೇ ತಾರೀಕು`,
    full: 'ಪೂರ್ತಿ ದಿನ', half: 'ಅರ್ಧ ದಿನ', days: (n) => `${n} ದಿನ`,
    readWork: (x) => `${x.newName ? `ಹೊಸ ಹೆಸರು, ${x.emp}. ` : ''}${x.emp}, ${x.date}, ${x.day}${x.wage ? `, ದಿನಕ್ಕೆ ${x.wage} ಲೆಕ್ಕದಲ್ಲಿ` : ''}. ${x.due} ರಲ್ಲಿ ${x.paid} ಸಿಕ್ಕಿದೆ, ${x.rest}. ಸರಿನಾ?`,
    restOwed: (b) => `${b} ಬಾಕಿ`, restZero: 'ಪೂರ್ತಿ ಸಿಕ್ಕಿದೆ', restOver: (b) => `${b} ಹೆಚ್ಚು ಸಿಕ್ಕಿದೆ`,
    readPayment: (x) => `${x.newName ? `ಹೊಸ ಹೆಸರು, ${x.emp}. ` : ''}${x.emp} ಇಂದ ${x.date} ${x.amount} ರೂಪಾಯಿ ಸಿಕ್ಕಿದೆ. ಸರಿನಾ?`,
    readAdvance: (x) => `${x.newName ? `ಹೊಸ ಹೆಸರು, ${x.emp}. ` : ''}${x.emp} ಇಂದ ${x.date} ${x.amount} ರೂಪಾಯಿ ಅಡ್ವಾನ್ಸ್ ತೆಗೆದುಕೊಂಡಿರಿ. ಸರಿನಾ?`,
    askEmployer: { work: 'ಯಾರ ಹತ್ತಿರ ಕೆಲಸ ಮಾಡಿದಿರಿ?', payment: 'ಯಾರು ಹಣ ಕೊಟ್ಟರು?', advance: 'ಯಾರ ಹತ್ತಿರ ಅಡ್ವಾನ್ಸ್ ತೆಗೆದುಕೊಂಡಿರಿ?', query: 'ಯಾರ ಲೆಕ್ಕ ಬೇಕು?' },
    askPaid: 'ಎಷ್ಟು ಹಣ ಸಿಕ್ಕಿತು? ಏನೂ ಸಿಗದಿದ್ದರೆ ಏನೂ ಇಲ್ಲ ಅನ್ನಿ.',
    askDue: 'ಎಷ್ಟು ಬರಬೇಕಿತ್ತು? ದಿನದ ಕೂಲಿ ಎಷ್ಟು?',
    askAmountPayment: 'ಎಷ್ಟು ರೂಪಾಯಿ ಸಿಕ್ಕಿತು?',
    askAmountAdvance: 'ಎಷ್ಟು ರೂಪಾಯಿ ಅಡ್ವಾನ್ಸ್ ತೆಗೆದುಕೊಂಡಿರಿ?',
    askAmountKind: (n) => `${n} ರೂಪಾಯಿ ಬರಬೇಕಿತ್ತಾ, ಅಥವಾ ಸಿಕ್ಕಿತಾ?`,
    askWhichAmount: 'ಸರಿಯಾದ ಹಣ ಹೇಳಿ. ಉದಾಹರಣೆಗೆ, 600 ಬರಬೇಕು, 500 ಸಿಕ್ಕಿತು.',
    suggestEmployer: (e) => `${e} ಅವರಿಗಾ?`,
    similarEmployer: (e) => `${e}, ಹಳೆಯವರೇನಾ?`,
    which: 'ಯಾವುದು ತಪ್ಪು? ಹೆಸರು, ದಿನ, ಅಥವಾ ಹಣ?',
    askDate: 'ಯಾವ ದಿನ? ಇವತ್ತು, ನಿನ್ನೆ, ಅಥವಾ ತಾರೀಕು ಹೇಳಿ.',
    saved: 'ಬರೆದುಕೊಂಡೆ.',
    savedOwed: (e, b) => `${e} ಇಂದ ಇನ್ನೂ ${b} ರೂಪಾಯಿ ಬರಬೇಕು.`,
    savedZero: (e) => `${e} ಲೆಕ್ಕ ಸರಿಯಾಗಿದೆ.`,
    balance: (e, d, b) => (d > 0 ? `${e} ಇಂದ ${d} ದಿನದ ${b} ರೂಪಾಯಿ ಬರಬೇಕು.` : `${e} ಇಂದ ${b} ರೂಪಾಯಿ ಬರಬೇಕು.`),
    balanceZero: (e) => `${e} ಲೆಕ್ಕ ಸರಿಯಾಗಿದೆ. ಏನೂ ಬಾಕಿ ಇಲ್ಲ.`,
    balanceNeg: (e, b) => `${e} ಅವರಿಗೆ ನೀವು ${b} ರೂಪಾಯಿ ಅಡ್ವಾನ್ಸ್ ಬಾಕಿ ಇದ್ದೀರಿ.`,
    noEmployer: (e) => `${e} ಅವರ ಲೆಕ್ಕ ಇಲ್ಲ.`,
    totalItem: (e, b) => `${e} ಇಂದ ${b}`,
    total: (list, t) => `${list}. ಒಟ್ಟು ${t} ರೂಪಾಯಿ ಬರಬೇಕು.`,
    totalNone: 'ಈಗ ಯಾರಿಂದಲೂ ಬಾಕಿ ಇಲ್ಲ.',
    weekly: (x) => `ಈ ವಾರ ${x.days} ದಿನ ಕೆಲಸ ಮಾಡಿದಿರಿ, ${x.earned} ಗಳಿಸಿದಿರಿ, ${x.received} ಸಿಕ್ಕಿದೆ, ${x.pending} ಬಾಕಿ.`,
    weeklyNone: 'ಈ ವಾರ ಇನ್ನೂ ಕೆಲಸ ಬರೆದಿಲ್ಲ.',
    unclear: 'ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿ ಕೇಳಲಿಲ್ಲ. ಫೋನ್ ಬಾಯಿ ಹತ್ತಿರ ಇಟ್ಟು ಮತ್ತೆ ಹೇಳಿ.',
    noSpeech: 'ಏನೂ ಕೇಳಿಸಲಿಲ್ಲ. ಬಟನ್ ಒತ್ತಿ ಮಾತನಾಡಿ.',
    slotMode: 'ಒಂದೊಂದಾಗಿ ಬರೆಯೋಣ.',
    overpaid: (p) => `ಕೆಲಸಕ್ಕಿಂತ ಹೆಚ್ಚು ಹಣ ಬರೆದಿದ್ದೀರಿ. ನಿಜವಾಗಿ ${p} ಸಿಕ್ಕಿತಾ?`,
    unusual: (a) => `ಒಂದು ದಿನಕ್ಕೆ ${a} ರೂಪಾಯಿನಾ? ನಿಜವಾ?`,
    unusualTotal: (a) => `${a} ರೂಪಾಯಿನಾ? ನಿಜವಾ?`,
    minWage: 'ಈ ಕೂಲಿ ಸರ್ಕಾರದ ಕನಿಷ್ಠ ವೇತನಕ್ಕಿಂತ ಕಡಿಮೆ ಇದೆ. ಯೂನಿಯನ್ ಅಥವಾ ಸಹಾಯವಾಣಿಯನ್ನು ಕೇಳಬಹುದು.',
    undoAsk: (s) => `ಕೊನೆಯದನ್ನು ತೆಗೆಯಲಾ? ${s}.`,
    undone: (s) => `ಕೊನೆಯದನ್ನು ತೆಗೆದೆ: ${s}.`,
    undoNothing: 'ತೆಗೆಯಲು ಏನೂ ಇಲ್ಲ.',
    entrySummary: (x) => `${x.emp}, ${x.date}, ${x.amount} ರೂಪಾಯಿ`,
    help: 'ನೀವು ಹೀಗೆ ಹೇಳಬಹುದು: ಇವತ್ತು ವರ್ಮ ಅವರ ಹತ್ತಿರ ಕೆಲಸ ಮಾಡಿದೆ, 600 ಬರಬೇಕು, 400 ಸಿಕ್ಕಿತು. ಅಥವಾ, ವರ್ಮ ಅವರಿಂದ ಎಷ್ಟು ಬರಬೇಕು?',
    share: (e) => `${e} ಲೆಕ್ಕ ಸಿದ್ಧವಾಗಿದೆ. WhatsApp ಹಸಿರು ಬಟನ್ ಒತ್ತಿ.`,
    remind: (e) => `${e} ಅವರಿಗೆ ನೆನಪಿಸುವ ಸಂದೇಶ ಸಿದ್ಧವಾಗಿದೆ. ಹಸಿರು ಬಟನ್ ಒತ್ತಿ.`,
    cancelled: 'ಸರಿ, ಬರೆಯಲಿಲ್ಲ.',
    nudge: (e, b, w) => `${e} ಇಂದ ${b} ರೂಪಾಯಿ ${w} ವಾರದಿಂದ ಬಾಕಿ ಇದೆ. ನೆನಪಿಸಲಾ?`,
    helpline: (e, h) => `${e} ಹಣ ಒಂದು ತಿಂಗಳಿಗಿಂತ ಹೆಚ್ಚು ಬಾಕಿ ಇದೆ. ಸಹಾಯಕ್ಕೆ ${h} ಗೆ ಕರೆ ಮಾಡಬಹುದು.`,
    employerConfirmed: (e) => `${e} ಲೆಕ್ಕ ಒಪ್ಪಿಕೊಂಡಿದ್ದಾರೆ.`,
    employerDisputed: (e) => `${e} ಲೆಕ್ಕಕ್ಕೆ ಆಕ್ಷೇಪ ಮಾಡಿದ್ದಾರೆ.`,
    unknown: 'ಅರ್ಥ ಆಗಲಿಲ್ಲ. ಸಹಾಯಕ್ಕೆ ಸಹಾಯ ಅನ್ನಿ.',
    offlineSaved: 'ಇಂಟರ್ನೆಟ್ ಇಲ್ಲ. ನೆನಪಿಟ್ಟುಕೊಂಡೆ, ನಂತರ ಕಳಿಸುತ್ತೇನೆ.',
    micDenied: 'ಮೈಕ್ ಅನುಮತಿ ಕೊಡಿ.',
    welcome: 'ನಮಸ್ಕಾರ. ನಾನು ಬೋಲ್ ಹಿಸಾಬ್. ನಿಮ್ಮ ಭಾಷೆ ಆರಿಸಿ.',
    askName: 'ನಿಮ್ಮ ಹೆಸರು ಹೇಳಿ.',
    nameConfirm: (n) => `ನಿಮ್ಮ ಹೆಸರು ${n}. ಸರಿನಾ?`,
    askState: 'ನೀವು ಯಾವ ರಾಜ್ಯದಲ್ಲಿ ಕೆಲಸ ಮಾಡುತ್ತೀರಿ? ಹೇಳಬೇಡ ಅಂದರೆ ಬೇಡ ಅನ್ನಿ.',
    ready: (n) => `ನಮಸ್ಕಾರ ${n}. ಈಗ ಬಟನ್ ಒತ್ತಿ ಮಾತನಾಡಿ.`,
    error: 'ಏನೋ ತಪ್ಪಾಯಿತು. ಮತ್ತೆ ಹೇಳಿ.',
  },
};

export function t(lang) {
  return T[lang] || T.hi;
}

export function dateWord(lang, iso, today) {
  const L = t(lang);
  const diff = daysBetween(iso, today);
  if (diff === 0) return L.today;
  if (diff === 1) return L.yesterday;
  if (diff === 2) return L.dby;
  const wd = new Date(iso + 'T00:00:00Z').getUTCDay();
  return L.dateN(Number(iso.slice(8, 10)), (WEEKDAYS[lang] || WEEKDAYS.hi)[wd]);
}

export function dayWord(lang, df) {
  const L = t(lang);
  if (df === 0.5) return L.half;
  if (!df || df === 1) return L.full;
  return L.days(df);
}

export const empName = (e) => (e ? e.name || e.spoken || '' : '');

/** Read-back sentence for a pending entry. */
export function readBack(lang, e, today) {
  const L = t(lang);
  const emp = empName(e.employer);
  const date = dateWord(lang, e.date, today);
  const newName = e.employer && e.employer.match === 'new';
  if (e.type === 'work') {
    const bal = (e.amount_due || 0) - (e.amount_paid || 0);
    return L.readWork({
      emp, date, newName,
      day: dayWord(lang, e.day_fraction),
      wage: e.dueDefaulted ? amt(e.defaultWage) : null,
      due: amt(e.amount_due), paid: amt(e.amount_paid),
      rest: bal > 0 ? L.restOwed(amt(bal)) : bal === 0 ? L.restZero : L.restOver(amt(-bal)),
    });
  }
  if (e.type === 'payment') return L.readPayment({ emp, date, newName, amount: amt(e.amount_paid) });
  return L.readAdvance({ emp, date, newName, amount: amt(e.amount_advance) });
}

/** Short summary of a saved DB entry (for undo). */
export function entrySummary(lang, row, today) {
  const amount = row.type === 'work' ? row.amount_due : row.type === 'payment' ? row.amount_paid : row.amount_advance;
  return t(lang).entrySummary({ emp: row.employer_name || '', date: dateWord(lang, row.work_date, today), amount: amt(amount) });
}

export function questionFor(lang, slot, entry, extra = {}) {
  const L = t(lang);
  switch (slot) {
    case 'employer':
      if (extra.suggest) return L.suggestEmployer(empName(extra.suggest));
      return L.askEmployer[entry ? entry.type : 'query'] || L.askEmployer.work;
    case 'employer_confirm':
      return L.similarEmployer(entry.employer.name);
    case 'amount_due':
      return L.askDue;
    case 'amount_paid':
      return entry && entry.type === 'payment' ? L.askAmountPayment : L.askPaid;
    case 'amount_advance':
      return L.askAmountAdvance;
    case 'amount_kind':
      return L.askAmountKind(amt(extra.amount));
    case 'which_amount':
      return L.askWhichAmount;
    case 'date':
      return L.askDate;
    case 'query_employer':
      return L.askEmployer.query;
    default:
      return L.which;
  }
}

export function warningText(lang, w) {
  const L = t(lang);
  if (w.kind === 'overpaid') return L.overpaid(amt(w.paid));
  if (w.kind === 'unusual') return L.unusual(amt(w.amount));
  if (w.kind === 'unusual_total') return L.unusualTotal(amt(w.amount));
  if (w.kind === 'minwage') return L.minWage;
  return '';
}

export function balanceText(lang, name, s) {
  const L = t(lang);
  if (!s || (s.due === 0 && s.paid === 0 && s.advance === 0 && s.entries === 0)) return L.noEmployer(name);
  if (s.balance > 0) return L.balance(name, s.unpaidDays || 0, amt(s.balance));
  if (s.balance === 0) return L.balanceZero(name);
  return L.balanceNeg(name, amt(-s.balance));
}

export function totalText(lang, employers) {
  const L = t(lang);
  const owed = employers.filter((e) => e.balance > 0);
  if (!owed.length) return L.totalNone;
  const list = owed.map((e) => L.totalItem(e.name, amt(e.balance))).join(', ');
  return L.total(list, amt(owed.reduce((a, e) => a + e.balance, 0)));
}

export function weeklyText(lang, w) {
  const L = t(lang);
  if (!w || !w.days) return L.weeklyNone;
  return L.weekly({ days: w.days, earned: amt(w.earned), received: amt(w.received), pending: amt(Math.max(0, w.pending)) });
}

/** WhatsApp statement text (sent to the employer). Hinglish + English labels so anyone can read it. */
export function statementMessage(snap, url) {
  const lines = [];
  lines.push(`*Bol Hisaab - Mazdoori ka hisaab / Wage statement*`);
  lines.push(`Worker: ${snap.worker || '-'}`);
  lines.push(`Employer: ${snap.employer}`);
  lines.push('');
  for (const e of snap.entries.slice(-15)) {
    const d = e.work_date.slice(8, 10) + '/' + e.work_date.slice(5, 7);
    if (e.type === 'work') lines.push(`${d}: kaam ${e.day_fraction === 0.5 ? '½ din' : e.day_fraction + ' din'}, ₹${amt(e.amount_due)} banta, ₹${amt(e.amount_paid)} mila`);
    else if (e.type === 'payment') lines.push(`${d}: ₹${amt(e.amount_paid)} mila (payment)`);
    else lines.push(`${d}: ₹${amt(e.amount_advance)} advance`);
  }
  if (snap.entries.length > 15) lines.push(`(+${snap.entries.length - 15} more)`);
  lines.push('');
  lines.push(`Kul kaam / Total earned: ₹${amt(snap.totals.due)}`);
  lines.push(`Mila / Received: ₹${amt(snap.totals.paid)}`);
  if (snap.totals.advance) lines.push(`Advance: ₹${amt(snap.totals.advance)}`);
  lines.push(`*Baaki / Balance due: ₹${amt(snap.totals.balance)}*`);
  lines.push('');
  lines.push(`Poora hisaab dekhein aur pushti karein / View, verify & confirm: ${url}`);
  return lines.join('\n');
}

export function reminderMessage(snap, url) {
  const days = snap.totals.unpaidDays || 0;
  return (
    `Namaste ${snap.employer}, ${days > 0 ? `${days} din ka ` : ''}₹${amt(snap.totals.balance)} baaki hai. Kripya de dijiye. Dhanyavaad.\n` +
    `- ${snap.worker || ''}\n\nHisaab / Statement: ${url}`
  );
}
