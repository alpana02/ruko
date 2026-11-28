/*
 * Ruko scam rule engine.
 * Works in the browser (window.RukoRules) and in Node (module.exports),
 * so Live Listen can score speech instantly on the device and the server
 * can fall back to the same rules when no AI key is set.
 */
(function (root) {
  'use strict';

  const LANGS = ['hi', 'en', 'or', 'bn', 'ta'];

  // Each category has a weight, a short label per language and match patterns.
  // Latin patterns use \b word boundaries; Indic script patterns are plain substrings
  // because \b does not work with Devanagari, Odia, Bengali or Tamil characters.
  const CATEGORIES = [
    {
      id: 'otp', weight: 45, critical: true,
      label: { hi: 'OTP / PIN माँगा', en: 'Asked for OTP / PIN', or: 'OTP / PIN ମାଗିଲା', bn: 'OTP / PIN চাইল', ta: 'OTP / PIN கேட்டார்' },
      patterns: ['\\botp\\b', 'ओटीपी', 'ओ टी पी', '\\bupi pin\\b', '\\bpin\\b', 'पिन नंबर', '\\bcvv\\b', 'सीवीवी', '\\bpassword\\b', 'पासवर्ड', 'ଓଟିପି', 'ওটিপি', 'ஓடிபி', 'वेरिफिकेशन कोड', 'verification code']
    },
    {
      id: 'remote', weight: 45, critical: true,
      label: { hi: 'फ़ोन चलाने वाला ऐप', en: 'Screen-sharing app', or: 'ସ୍କ୍ରିନ ସେୟାର ଆପ୍', bn: 'স্ক্রিন শেয়ার অ্যাপ', ta: 'திரை பகிர்வு செயலி' },
      patterns: ['anydesk', 'any desk', 'एनीडेस्क', 'एनी डेस्क', 'teamviewer', 'team viewer', 'टीमव्यूअर', 'screen share', 'स्क्रीन शेयर', 'quick support', '\\bapk\\b', 'एपीके']
    },
    {
      id: 'arrest', weight: 40,
      label: { hi: 'गिरफ़्तारी की धमकी', en: 'Arrest threat', or: 'ଗିରଫ ଧମକ', bn: 'গ্রেফতারের হুমকি', ta: 'கைது மிரட்டல்' },
      patterns: ['arrest', 'अरेस्ट', 'गिरफ्तार', 'गिरफ़्तार', 'giraftar', 'warrant', 'वारंट', '\\bjail\\b', 'जेल', 'एफआईआर', '\\bfir\\b', 'ଗିରଫ', 'গ্রেফতার', 'গ্রেপ্তার', 'கைது']
    },
    {
      id: 'money', weight: 30,
      label: { hi: 'पैसे भेजने का दबाव', en: 'Pressure to send money', or: 'ଟଙ୍କା ପଠାଇବାକୁ ଚାପ', bn: 'টাকা পাঠানোর চাপ', ta: 'பணம் அனுப்ப அழுத்தம்' },
      patterns: ['transfer', 'ट्रांसफर', 'ट्रांसफ़र', 'paise bhej', 'paisa bhej', 'पैसे भेज', 'पैसा भेज', '\\brtgs\\b', 'आरटीजीएस', '\\bneft\\b', 'safe account', 'सेफ अकाउंट', 'सुरक्षित खाते', 'जमा कर', 'jama kar', 'एफडी तोड़', 'ଟଙ୍କା ପଠା', 'টাকা পাঠা', 'பணம் அனுப்ப']
    },
    {
      id: 'secrecy', weight: 25,
      label: { hi: 'किसी को मत बताना', en: 'Told to keep it secret', or: 'କାହାକୁ ନ କହିବାକୁ', bn: 'গোপন রাখতে বলল', ta: 'ரகசியமாக வைக்கச் சொன்னார்' },
      patterns: ['kisi ko mat', 'kisi ko na', 'किसी को मत', 'किसी को ना', 'किसी को न ', "don't tell", 'do not tell', 'dont tell', 'keep it secret', 'गुप्त रख', 'घर वालों को मत', 'घरवालों को मत', 'family ko mat', 'କାହାକୁ କୁହ ନାହିଁ', 'কাউকে বলবেন না','யாரிடமும் சொல்ல']
    },
    {
      id: 'stayonline', weight: 25,
      label: { hi: 'कॉल पर बने रहने को कहा', en: 'Told to stay on the call', or: 'କଲରେ ରହିବାକୁ କହିଲା', bn: 'কলে থাকতে বলল', ta: 'அழைப்பில் இருக்கச் சொன்னார்' },
      patterns: ['video call', 'वीडियो कॉल', 'विडियो कॉल', 'वीडियो कॉल', 'call mat kaat', 'phone mat kaat', 'कॉल मत काट', 'फोन मत काट', 'फ़ोन मत काट', 'line pe raho', 'लाइन पर रह', 'कैमरा ऑन', 'camera on', 'skype', 'स्काइप']
    },
    {
      id: 'authority', weight: 20,
      label: { hi: 'पुलिस / सरकारी अफ़सर बनकर', en: 'Posing as police / officials', or: 'ପୋଲିସ ସାଜି', bn: 'পুলিশ সেজে', ta: 'காவல்துறை போல நடித்து' },
      patterns: ['\\bcbi\\b', 'सीबीआई', 'सी बी आई', 'police', 'पुलिस', 'enforcement directorate', 'प्रवर्तन निदेशालय', 'customs', 'कस्टम', '\\btrai\\b', 'ट्राई', '\\brbi\\b', 'आरबीआई', 'narcotics', 'नारकोटिक्स', 'crime branch', 'क्राइम ब्रांच', 'cyber cell', 'साइबर सेल', 'income tax', 'इनकम टैक्स', 'ପୋଲିସ', 'পুলিশ', 'போலீஸ்', 'காவல்']
    },
    {
      id: 'parcel', weight: 25,
      label: { hi: 'पार्सल / ड्रग्स का डर', en: 'Parcel or drugs scare', or: 'ପାର୍ସଲ ଡର', bn: 'পার্সেলের ভয়', ta: 'பார்சல் பயம்' },
      patterns: ['parcel', 'पार्सल', 'courier', 'कूरियर', 'कुरियर', 'fedex', 'फेडेक्स', 'drugs', 'ड्रग्स', 'ड्रग', 'money laundering', 'मनी लॉन्ड्रिंग', 'hawala', 'हवाला', 'ପାର୍ସଲ', 'পার্সেল', 'பார்சல்']
    },
    {
      id: 'kyc', weight: 20,
      label: { hi: 'खाता / सिम बंद होने का डर', en: 'Account or SIM block scare', or: 'ଖାତା ବନ୍ଦ ଡର', bn: 'অ্যাকাউন্ট বন্ধের ভয়', ta: 'கணக்கு முடக்கம் பயம்' },
      patterns: ['\\bkyc\\b', 'केवाईसी', 'के वाई सी', 'account block', 'अकाउंट ब्लॉक', 'खाता बंद', 'khata band', 'sim band', 'सिम बंद', 'sim block', 'सिम ब्लॉक', 'बिजली कट', 'bijli kat', 'account freeze', 'फ्रीज']
    },
    {
      id: 'urgency', weight: 15,
      label: { hi: 'जल्दी करने का दबाव', en: 'Rushing you', or: 'ଶୀଘ୍ର କରିବାକୁ ଚାପ', bn: 'তাড়াহুড়োর চাপ', ta: 'அவசரப்படுத்தல்' },
      patterns: ['turant', 'तुरंत', 'abhi ke abhi', 'अभी के अभी', 'jaldi', 'जल्दी', 'immediately', 'urgent', 'दो घंटे', '2 ghante', 'aaj raat', 'आज रात', 'last chance']
    },
    {
      id: 'prize', weight: 25,
      label: { hi: 'लॉटरी / इनाम का लालच', en: 'Lottery or prize bait', or: 'ଲଟେରି ଲୋଭ', bn: 'লটারির লোভ', ta: 'லாட்டரி ஆசை' },
      patterns: ['lottery', 'लॉटरी', 'lucky draw', 'लकी ड्रॉ', '\\bprize\\b', 'इनाम', 'inaam', '\\bkbc\\b', 'केबीसी', 'cashback', 'कैशबैक']
    },
    {
      id: 'refund', weight: 20,
      label: { hi: '"गलती से पैसे भेजे"', en: '"Sent money by mistake"', or: 'ଭୁଲରେ ଟଙ୍କା', bn: 'ভুল করে টাকা', ta: 'தவறுதலாக பணம்' },
      patterns: ['galti se', 'गलती से', 'ग़लती से', 'by mistake', 'refund', 'रिफंड', 'wapas bhej', 'वापस भेज']
    },
    {
      id: 'invest', weight: 20,
      label: { hi: 'मोटे मुनाफ़े का वादा', en: 'Too-good returns', or: 'ବଡ଼ ଲାଭ ପ୍ରତିଶ୍ରୁତି', bn: 'বড় লাভের প্রতিশ্রুতি', ta: 'அதிக லாப வாக்குறுதி' },
      patterns: ['trading', 'ट्रेडिंग', 'double', 'डबल', 'guaranteed return', 'गारंटी', 'telegram', 'टेलीग्राम', 'crypto', 'क्रिप्टो']
    },
    {
      id: 'relative', weight: 25,
      label: { hi: 'रिश्तेदार मुसीबत में', en: 'Relative "in trouble"', or: 'ସମ୍ପର୍କୀୟ ବିପଦରେ', bn: 'আত্মীয় বিপদে', ta: 'உறவினர் சிக்கலில்' },
      patterns: ['aapka beta', 'आपका बेटा', 'आपके बेटे', 'aapki beti', 'आपकी बेटी', 'beta pakda', 'बेटा पकड़', 'accident', 'एक्सीडेंट']
    },
    {
      id: 'aadhaar', weight: 15,
      label: { hi: 'आधार / पैन का दुरुपयोग', en: 'Aadhaar / PAN misuse claim', or: 'ଆଧାର ଅପବ୍ୟବହାର', bn: 'আধার অপব্যবহার', ta: 'ஆதார் தவறான பயன்பாடு' },
      patterns: ['aadhaar', 'aadhar', 'आधार', 'pan card', 'पैन कार्ड', 'ଆଧାର', 'আধার', 'ஆதார்']
    }
  ];

  // Pairs that together are a known scam script get a bonus.
  const COMBOS = [
    { ids: ['authority', 'arrest'], bonus: 15 },
    { ids: ['money', 'secrecy'], bonus: 10 },
    { ids: ['parcel', 'authority'], bonus: 10 },
    { ids: ['stayonline', 'authority'], bonus: 10 }
  ];

  const THRESHOLDS = { scam: 60, suspicious: 30 };

  const ADVICE = {
    scam: {
      hi: 'रुकिए! यह फ्रॉड है। फ़ोन तुरंत काट दीजिए। कोई पैसा या कोड मत दीजिए।',
      en: 'Stop! This is a scam. Cut the call now. Do not share any money or codes.',
      or: 'ରୁହନ୍ତୁ! ଏହା ଠକେଇ। ଫୋନ୍ ଏବେ କାଟି ଦିଅନ୍ତୁ। କୌଣସି ଟଙ୍କା କିମ୍ବା କୋଡ୍ ଦିଅନ୍ତୁ ନାହିଁ।',
      bn: 'থামুন! এটা প্রতারণা। এখনই ফোন কেটে দিন। কোনো টাকা বা কোড দেবেন না।',
      ta: 'நில்லுங்கள்! இது மோசடி. உடனே அழைப்பைத் துண்டியுங்கள். பணமோ குறியீடோ கொடுக்காதீர்கள்.'
    },
    suspicious: {
      hi: 'सावधान रहिए। यह कॉल संदिग्ध लग रही है। कुछ भी करने से पहले घर वालों से बात कीजिए।',
      en: 'Be careful. This call looks suspicious. Talk to your family before doing anything.',
      or: 'ସାବଧାନ ରୁହନ୍ତୁ। ଏହି କଲ୍ ସନ୍ଦେହଜନକ। କିଛି କରିବା ପୂର୍ବରୁ ଘର ଲୋକଙ୍କ ସହ କଥା ହୁଅନ୍ତୁ।',
      bn: 'সাবধান থাকুন। এই কলটি সন্দেহজনক। কিছু করার আগে বাড়ির লোকের সাথে কথা বলুন।',
      ta: 'கவனமாக இருங்கள். இந்த அழைப்பு சந்தேகமாக உள்ளது. எதையும் செய்யும் முன் குடும்பத்தினரிடம் பேசுங்கள்.'
    },
    safe: {
      hi: 'यह कॉल ठीक लग रही है। फिर भी कभी किसी को OTP या पैसे मत दीजिए।',
      en: 'This call looks okay. Still, never share an OTP or send money to a caller.',
      or: 'ଏହି କଲ୍ ଠିକ୍ ଲାଗୁଛି। ତଥାପି କାହାକୁ OTP କିମ୍ବା ଟଙ୍କା ଦିଅନ୍ତୁ ନାହିଁ।',
      bn: 'এই কলটি ঠিক মনে হচ্ছে। তবু কাউকে OTP বা টাকা দেবেন না।',
      ta: 'இந்த அழைப்பு சரியாகத் தெரிகிறது. இருந்தாலும் யாருக்கும் OTP அல்லது பணம் கொடுக்காதீர்கள்.'
    }
  };

  // One extra spoken sentence that explains the strongest red flag.
  const REASONS = {
    otp: { hi: 'कोई भी बैंक या सरकारी अफ़सर OTP या PIN नहीं माँगता।', en: 'No bank or official ever asks for your OTP or PIN.' },
    remote: { hi: 'ऐसे ऐप से कोई और आपका फ़ोन और बैंक चला सकता है।', en: 'Apps like this let a stranger control your phone and bank.' },
    arrest: { hi: 'भारत के कानून में डिजिटल अरेस्ट जैसा कुछ नहीं होता।', en: 'There is no such thing as a digital arrest under Indian law.' },
    money: { hi: 'असली पुलिस या बैंक कभी पैसे ट्रांसफर करने को नहीं कहते।', en: 'Real police or banks never ask you to transfer money.' },
    secrecy: { hi: 'जो कहे किसी को मत बताना, वही धोखेबाज़ होता है।', en: 'Anyone who says keep it secret is the one cheating you.' },
    stayonline: { hi: 'पुलिस कभी वीडियो कॉल पर रोक कर नहीं रखती।', en: 'Police never keep anyone on a video call.' },
    parcel: { hi: 'पार्सल में ड्रग्स वाली कॉल एक जाना-माना फ्रॉड है।', en: 'The parcel-with-drugs call is a well-known scam.' },
    kyc: { hi: 'बैंक कभी फ़ोन पर KYC के लिए धमकी नहीं देता।', en: 'Banks never threaten to block accounts over the phone.' },
    prize: { hi: 'जिस इनाम के लिए पहले पैसे देने पड़ें, वह फ्रॉड है।', en: 'A prize that needs a payment first is a scam.' },
    refund: { hi: 'गलती से पैसे भेजने वाली कहानी पैसे ठगने की चाल है।', en: 'The "sent by mistake" story is a trick to take your money.' },
    invest: { hi: 'पक्के मुनाफ़े का वादा करने वाले ठग होते हैं।', en: 'Guaranteed big returns are a classic fraud.' },
    relative: { hi: 'पहले खुद अपने बच्चे को फ़ोन करके पक्का कीजिए।', en: 'Call your family member yourself first to check.' }
  };

  const compiled = CATEGORIES.map(function (cat) {
    return {
      cat: cat,
      regexes: cat.patterns.map(function (p) { return new RegExp(p, 'i'); })
    };
  });

  function normalise(text) {
    return String(text || '').toLowerCase().replace(/\s+/g, ' ');
  }

  function pickLang(lang) {
    return LANGS.indexOf(lang) >= 0 ? lang : 'en';
  }

  /**
   * Score a transcript or description.
   * @param {string} text  what the caller said, or the elder's description
   * @param {string} lang  one of hi, en, or, bn, ta
   * @returns {{score:number, verdict:string, flags:Array, advice:string, reason:string, matches:Object}}
   */
  function analyze(text, lang) {
    const l = pickLang(lang);
    const t = normalise(text);
    const hits = [];
    const matches = {};

    compiled.forEach(function (entry) {
      for (let i = 0; i < entry.regexes.length; i++) {
        const m = t.match(entry.regexes[i]);
        if (m) {
          hits.push(entry.cat);
          matches[entry.cat.id] = m[0];
          break;
        }
      }
    });

    const ids = hits.map(function (c) { return c.id; });
    let score = hits.reduce(function (sum, c) { return sum + c.weight; }, 0);
    COMBOS.forEach(function (combo) {
      if (combo.ids.every(function (id) { return ids.indexOf(id) >= 0; })) score += combo.bonus;
    });
    score = Math.min(100, score);

    let verdict = 'safe';
    if (score >= THRESHOLDS.scam || hits.some(function (c) { return c.critical; })) verdict = 'scam';
    else if (score >= THRESHOLDS.suspicious) verdict = 'suspicious';
    if (verdict === 'scam') score = Math.max(score, THRESHOLDS.scam);

    // Strongest flags first, at most three.
    const sorted = hits.slice().sort(function (a, b) { return b.weight - a.weight; });
    const flags = sorted.slice(0, 3).map(function (c) {
      return { id: c.id, label: c.label[l] || c.label.en };
    });

    let reason = '';
    for (let i = 0; i < sorted.length; i++) {
      const r = REASONS[sorted[i].id];
      if (r) { reason = r[l] || r.en; break; }
    }

    return {
      score: score,
      verdict: verdict,
      flags: flags,
      advice: ADVICE[verdict][l],
      reason: verdict === 'safe' ? '' : reason,
      matches: matches
    };
  }

  function familySummary(result, transcript) {
    const flagText = result.flags.map(function (f) { return f.id; }).join(', ') || 'none';
    const snippet = String(transcript || '').trim().slice(0, 160);
    return 'Ruko alert: ek ' + (result.verdict === 'scam' ? 'FRAUD' : 'suspicious') +
      ' call aaya (risk ' + result.score + '/100, flags: ' + flagText + '). "' + snippet +
      '" Please abhi call karein.';
  }

  const api = {
    LANGS: LANGS,
    CATEGORIES: CATEGORIES,
    THRESHOLDS: THRESHOLDS,
    ADVICE: ADVICE,
    analyze: analyze,
    familySummary: familySummary
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.RukoRules = api;
})(typeof self !== 'undefined' ? self : this);
