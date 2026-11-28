// Keyword rules (in phonetic-key space, so Latin Hinglish and Devanagari both match).
import { rx } from './normalize.js';

export const KW = {
  paid: /^(mil|mila|mile|mili|milegi|milega|milta|milte|milgaya|milgaye|milgai|gaye|diya|diye|die|dia|dedia|dediya|dediye|dedie|paid|pay|payment|received|recieved|got|gave|given|hath|cash|vachindi|vachayi|vachai|vachi|vachanu|vacindi|vachay|icharu|ichadu|ichindi|ichanu|ichharu|sikitu|sikide|siktu|sigtu|sikitide|kotaru|kotru|kotidare|kotidaru|kotiddare|kota|kote|bantu)$/,
  due: /^(banta|bante|banti|bantha|banata|bana|bani|bane|banti|hona|honi|hone|dena|deni|dene|rate|ret|reet|dihadi|dihari|diadi|dihadhi|majduri|majaduri|majdori|mazduri|majdur|kamai|kamaya|kamaye|kamayi|vage|vages|salary|selari|tankha|tankhvah|pagar|kuli|ravali|ravalsindi|ravalsi|ravalsinavi|ravalisindi|barabeku|barabekitu|barbeku|barbekitu|barabekita|sambala|sambalam|kharcha|charge|jitna|tay|fix)$/,
  advance: /^(advance|advans|edvans|advanse|edvance|adavans|edavans|adhvans|advanc|udhar|udhari|udharr|karja|karj|karza|loan|lon|apu|sala|pesgi|peshgi)$/,
  balance: /^(baki|bakaya|baki|bacha|bache|bachi|remaining|balance|belens|pending|bakiya)$/,
  boundary: /^(aur|and|mariyu|matu|mattu|lekin|par|but|phir|fir|tab|then|inka|ani)$/,
  filler: /^(rupaye|rupaya|rupay|rupee|rupees|rs|rupye|rupaiye|rupayalu|rupayi|rupe|rupiya|rupiye|rupai|ka|ki|ke|tha|thi|the|hai|hain|ho|hua|hue|gaya|gai|gayi|to|ji|sirf|bas|hi|bhi|maine|mujhe|mere|mera|ko|unhone|chuke|chuka|liye|lie|nenu|naku|nanage|nanu|unte|hoga|hogi|honge|ne|se|abhi|ab)$/,
};

export const RX = {
  work: rx('kam|kaam|kam kiya|din|dino|dihadi|dihari|sait|site|saite|saiat|pani|kelasa|kelas|cheshanu|chesanu|chesa|chesi|cheshamu|chesamu|cheshanu|madide|madidini|madidivi|madidevu|madidini|work|vork|vorked|worked|duty|dyuti|shift|majduri|roju|dina|lebar|labor|labour|mistri|chinai|putai|kheti|khet|ropai|katai'),
  question: rx('kitna|kitne|kitni|kitana|kitane|kitnaa|kya|kaun|kon|kisse|kiska|kiski|kiske|how|what|enta|enti|entha|ventha|eshtu|estu|yeshtu|eshtu barabeku|batao|bata|batana|batado|bataiye|bolo|boliye|sunao|chepu|cheppu|cheppandi|chepandi|chepu|helu|heli|helri|dikhao|tell|show|janna|pata'),
  hisab: rx('hisab|hisaab|lekha|leka|lekka|account|akaunt|balance|belens|statement|khata|lekhajokha|lena|lene|leni|ravali|barabeku|pending'),
  total: rx('sab|sabka|sabse|sabhi|sabko|kul|total|tutal|totel|motam|mottam|motham|otu|ottu|ellaru|ella|elara|anni|andari|andaru|milake|milakar|milkar|milaake|all|overall|ekunda'),
  week: rx('hafte|hafta|hapte|hapta|haftah|saptah|saptaah|week|vik|varam|vara|vaaram|is hafte'),
  share: rx('bhejo|bhej|bhejdo|bhejiye|bhejna|bhejde|send|sent|share|sher|shear|whatsapp|vatsap|vatsapp|votsap|vatsep|votsep|pampu|pampandi|pampinchu|pampandi|kalisu|kalisi|kalsi|kalisri'),
  remind: rx('yad|yaad|dilao|dilado|dilaiye|dila|remind|rimaind|reminder|gurtu|gurthu|gurtuchey|nenapisu|nenapu|nenapisi|takaja|takaza|mango|mangna|mang lo|mangiye'),
  undoWhich: rx('pichla|pichli|pichle|pichhla|picla|last|lastvala|akhri|akhiri|antim|chivari|chivaridi|kone|koneya|koneyadu|pehle vala|abhi vala|entry'),
  undoVerb: rx('hata|hatao|hatado|hatana|hataiye|hatayo|cancel|kensal|cancil|mita|mitao|mitado|delete|dilit|dilet|nikalo|nikal|nikaldo|remove|rimuv|undo|kat|kato|katdo|kaat|tiseyi|tisey|tiseyandi|tisesey|tisivey|tegedu|tegi|tegeyiri|tegedubidi|radd|rad'),
  undoAlone: rx('undo|galti se|galat likha|galat ho gaya'),
  help: rx('madad|madat|help|halp|sahayam|sahaya|sahay|kya bol|kya bolu|kya bolun|kaise|kese|samjhao|guide|emi cheppali|enu helabeku|kya kar'),
  yes: rx('han|ha|hanji|haji|ji han|haan|ha ji|han ji|sahi|thik|bilkul|yes|yas|yeah|yep|ya|ok|oke|okay|oki|okey|thikhai|avunu|aunu|avnu|aun|sare|sari|haudu|haudhu|houdu|hau|correct|karekt|right|rait|done|likh lo|likho|likhlo|likh do|save|hm|hmm|acha|achha|thek|shi|sahi hai|ji haan|kar do|kardo|ho gaya|perfect|sure'),
  no: rx('nahin|nahi|nai|na|no|nope|galat|galt|mat|kadu|ledu|vadu|vadhu|vaddu|ila|illa|beda|bedaa|tapu|tappu|vrong|rong|wrong|cancel|kensal|nako|nakko|nahi hai'),
  zero: rx('kuch nahin|kuch nahi|kuch nai|kuch bhi nahin|kuch bhi nahi|ek bhi nahin|ek bhi nahi|ek paisa nahin|ek paisa nahi|nothing|jiro|zero|shuny|shunya|emi ledu|emi raledu|emi radu|emi ivaledu|enu ila|enu illa|enu sikila|enu sigalila|nahin mila|nahi mila|kuch nahin mila|nil|abhi nahi mila|abhi nahin mila|nahin diya|nahi diya|nahin diye|nahi diye'),
  half: rx('adha|adhe|adhi|ada|half|haf|sagam|sagamu|ara roju|ardha|arda|ardh|adha din|half day|haf de'),
  full: rx('pura|pure|puri|full|ful|purti|purthi|rojanta|rojantha|dinbhar|din bhar|sara din|purna|full day|ful de|dina pura|pura dina'),
  nameWord: rx('nam|naam|name|nem|peru|hesaru|hesru'),
  dayWord: rx('din|tarikh|date|roju|tedi|dina|dino|kab|day|tarik|tariku'),
  moneyWord: rx('paisa|paise|pese|rupaye|rupye|amount|rakam|dabu|dabulu|hana|dudu|money|kitna|raqam|rakam|pesa'),
  skip: rx('chhodo|chodo|chhod|chod do|skip|nahi batana|mat pucho|vadu|vaddu|beda|next|aage|baad mein|bad men|later'),
};

export function categoryOf(key) {
  if (KW.paid.test(key)) return 'paid';
  if (KW.due.test(key)) return 'due';
  if (KW.advance.test(key)) return 'advance';
  if (KW.balance.test(key)) return 'balance';
  return null;
}

/**
 * Base intent from the sentence alone (no dialog context).
 * p: parsed sentence { kt, moneyNums, employer, fraction, days, date }
 */
export function baseIntent(p) {
  const kt = p.kt;
  const n = p.moneyNums.length;
  const has = (k) => RX[k].test(kt);
  const anyKw = (cat) => p.tokens.some((t) => !t.sep && KW[cat].test(t.key));

  if (has('help') && n === 0 && !p.employer) return 'HELP';
  if ((has('undoWhich') && has('undoVerb')) || (has('undoAlone') && !p.employer && n === 0)) return 'UNDO_LAST';
  if (has('share') && n === 0) return 'SHARE_STATEMENT';
  if (has('remind') && n === 0) return 'REMIND';

  const isQ = has('question') || p.questionMark;
  if (n === 0 && (isQ || (has('hisab') && !has('work')))) {
    if (has('week')) return 'WEEKLY_SUMMARY';
    if (has('total') && !p.employer) return 'QUERY_TOTAL';
    if (has('total') && p.employer && p.employer.match === 'new') return 'QUERY_TOTAL';
    return 'QUERY_BALANCE';
  }
  if (anyKw('advance') && n > 0) return 'LOG_ADVANCE';
  const workCue = has('work') || p.fraction != null || p.days != null || anyKw('due');
  if (workCue && (n > 0 || p.employer || p.fraction != null || p.days != null || has('zero'))) return 'LOG_WORK';
  if (anyKw('paid') && n > 0) return 'LOG_PAYMENT';
  if (n > 0 && p.employer) return 'LOG_PAYMENT';

  const short = p.wordCount <= 4;
  if (short && has('no') && !has('yes')) return 'CONFIRM_NO';
  if (short && has('yes')) return 'CONFIRM_YES';
  if (has('week') && has('question')) return 'WEEKLY_SUMMARY';
  if (has('total') && anyKw('balance')) return 'QUERY_TOTAL';
  if (p.employer && (anyKw('balance') || has('hisab'))) return 'QUERY_BALANCE';
  if (has('work')) return 'LOG_WORK';
  if (has('help')) return 'HELP';
  return 'UNKNOWN';
}
