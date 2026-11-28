// Short on-screen labels. The app is voice-first: screens show icons, colours and numbers,
// and only a few words in the worker's language.
export const UI = {
  hi: {
    tap: 'बटन दबाइए और बोलिए', trySaying: 'ऐसे बोलिए', weeks: (n) => `${n} ${n === 1 ? 'हफ्ता' : 'हफ्ते'}`, listening: 'सुन रहा हूँ…', thinking: 'समझ रहा हूँ…', speaking: 'बोल रहा हूँ…',
    due: 'बनता', paid: 'मिला', balance: 'बाकी', advance: 'एडवांस', total: 'कुल बाकी', week: 'इस हफ़्ते',
    earned: 'कमाई', received: 'मिला', days: 'दिन', repeat: 'दोबारा सुनें', help: 'मदद', helper: 'सहायक',
    whatsapp: 'WhatsApp पर भेजें', viewStatement: 'हिसाब देखें', yes: 'हाँ', no: 'नहीं', example: '“आज वर्मा जी के यहाँ काम किया, 600 बनता था, 400 मिला”',
    chrome: 'कृपया Chrome या Edge में खोलें', chromeSub: 'Please open Bol Hisaab in Chrome or Edge. Voice input needs the browser speech service.',
    mic: 'माइक की अनुमति दीजिए', retry: 'फिर से कोशिश करें', offline: 'इंटरनेट नहीं — एंट्री सेव रहेगी', queued: 'भेजना बाकी',
    speechDown: 'आवाज़ सेवा बंद है। सहायक स्क्रीन पर लिखकर डालें।', confirmed: 'मालिक ने माना', disputed: 'मालिक ने आपत्ति की',
    remind: 'याद दिलाएँ', helpline: 'हेल्पलाइन', newName: 'नया नाम', half: 'आधा दिन', full: 'पूरा दिन', noVoice: 'इस भाषा की आवाज़ इस फ़ोन में नहीं है, जवाब स्क्रीन पर है',
    undone: 'हटा दिया', saved: 'लिख लिया', owes: 'आप पर', today: 'आज',
  },
  te: {
    tap: 'బటన్ నొక్కి మాట్లాడండి', trySaying: 'ఇలా చెప్పండి', weeks: (n) => `${n} ${n === 1 ? 'వారం' : 'వారాలు'}`, listening: 'వింటున్నాను…', thinking: 'అర్థం చేసుకుంటున్నాను…', speaking: 'చెబుతున్నాను…',
    due: 'రావాలి', paid: 'వచ్చింది', balance: 'బాకీ', advance: 'అడ్వాన్స్', total: 'మొత్తం బాకీ', week: 'ఈ వారం',
    earned: 'సంపాదన', received: 'వచ్చింది', days: 'రోజులు', repeat: 'మళ్ళీ వినండి', help: 'సహాయం', helper: 'సహాయకుడు',
    whatsapp: 'WhatsApp లో పంపండి', viewStatement: 'లెక్క చూడండి', yes: 'అవును', no: 'కాదు', example: '“ఈ రోజు వర్మ గారి దగ్గర పని చేశాను, 600 రావాలి, 400 వచ్చాయి”',
    chrome: 'దయచేసి Chrome లేదా Edge లో తెరవండి', chromeSub: 'Please open Bol Hisaab in Chrome or Edge. Voice input needs the browser speech service.',
    mic: 'మైక్ అనుమతి ఇవ్వండి', retry: 'మళ్ళీ ప్రయత్నించండి', offline: 'ఇంటర్నెట్ లేదు — ఎంట్రీ సేవ్ అవుతుంది', queued: 'పంపాలి',
    speechDown: 'వాయిస్ సేవ పని చేయడం లేదు. సహాయక స్క్రీన్‌లో టైప్ చేయండి.', confirmed: 'యజమాని ఒప్పుకున్నారు', disputed: 'యజమాని అభ్యంతరం',
    remind: 'గుర్తు చేయండి', helpline: 'హెల్ప్‌లైన్', newName: 'కొత్త పేరు', half: 'సగం రోజు', full: 'పూర్తి రోజు', noVoice: 'ఈ ఫోన్‌లో తెలుగు వాయిస్ లేదు, సమాధానం స్క్రీన్‌పై ఉంది',
    undone: 'తీసేశాను', saved: 'రాసుకున్నాను', owes: 'మీరు ఇవ్వాలి', today: 'ఈ రోజు',
  },
  kn: {
    tap: 'ಬಟನ್ ಒತ್ತಿ ಮಾತನಾಡಿ', trySaying: 'ಹೀಗೆ ಹೇಳಿ', weeks: (n) => `${n} ವಾರ`, listening: 'ಕೇಳುತ್ತಿದ್ದೇನೆ…', thinking: 'ಅರ್ಥ ಮಾಡಿಕೊಳ್ಳುತ್ತಿದ್ದೇನೆ…', speaking: 'ಹೇಳುತ್ತಿದ್ದೇನೆ…',
    due: 'ಬರಬೇಕು', paid: 'ಸಿಕ್ಕಿದೆ', balance: 'ಬಾಕಿ', advance: 'ಅಡ್ವಾನ್ಸ್', total: 'ಒಟ್ಟು ಬಾಕಿ', week: 'ಈ ವಾರ',
    earned: 'ಗಳಿಕೆ', received: 'ಸಿಕ್ಕಿದೆ', days: 'ದಿನ', repeat: 'ಮತ್ತೆ ಕೇಳಿ', help: 'ಸಹಾಯ', helper: 'ಸಹಾಯಕ',
    whatsapp: 'WhatsApp ನಲ್ಲಿ ಕಳಿಸಿ', viewStatement: 'ಲೆಕ್ಕ ನೋಡಿ', yes: 'ಹೌದು', no: 'ಇಲ್ಲ', example: '“ಇವತ್ತು ವರ್ಮ ಅವರ ಹತ್ತಿರ ಕೆಲಸ ಮಾಡಿದೆ, 600 ಬರಬೇಕು, 400 ಸಿಕ್ಕಿತು”',
    chrome: 'ದಯವಿಟ್ಟು Chrome ಅಥವಾ Edge ನಲ್ಲಿ ತೆರೆಯಿರಿ', chromeSub: 'Please open Bol Hisaab in Chrome or Edge. Voice input needs the browser speech service.',
    mic: 'ಮೈಕ್ ಅನುಮತಿ ಕೊಡಿ', retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', offline: 'ಇಂಟರ್ನೆಟ್ ಇಲ್ಲ — ಎಂಟ್ರಿ ಉಳಿಯುತ್ತದೆ', queued: 'ಕಳಿಸಬೇಕು',
    speechDown: 'ಧ್ವನಿ ಸೇವೆ ಕೆಲಸ ಮಾಡುತ್ತಿಲ್ಲ. ಸಹಾಯಕ ಪರದೆಯಲ್ಲಿ ಟೈಪ್ ಮಾಡಿ.', confirmed: 'ಮಾಲೀಕರು ಒಪ್ಪಿದ್ದಾರೆ', disputed: 'ಮಾಲೀಕರ ಆಕ್ಷೇಪ',
    remind: 'ನೆನಪಿಸಿ', helpline: 'ಸಹಾಯವಾಣಿ', newName: 'ಹೊಸ ಹೆಸರು', half: 'ಅರ್ಧ ದಿನ', full: 'ಪೂರ್ತಿ ದಿನ', noVoice: 'ಈ ಫೋನ್‌ನಲ್ಲಿ ಕನ್ನಡ ಧ್ವನಿ ಇಲ್ಲ, ಉತ್ತರ ಪರದೆಯ ಮೇಲಿದೆ',
    undone: 'ತೆಗೆದೆ', saved: 'ಬರೆದುಕೊಂಡೆ', owes: 'ನೀವು ಕೊಡಬೇಕು', today: 'ಇವತ್ತು',
  },
};

export const ui = (lang) => UI[lang] || UI.hi;
