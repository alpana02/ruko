/* UI text, speech locales, demo call script and sample descriptions. */
(function (root) {
  'use strict';

  const SPEECH_LOCALE = { hi: 'hi-IN', en: 'en-IN', or: 'or-IN', bn: 'bn-IN', ta: 'ta-IN' };

  const UI = {
    hi: {
      settings: 'सेटिंग',
      homeLead: 'कोई अनजान कॉल आई है? रुको से पूछिए।',
      liveTitle: 'कॉल चल रही है',
      liveSub: 'फ़ोन स्पीकर पर रखिए, रुको साथ में सुनेगा',
      describeTitle: 'कॉल के बाद पूछिए',
      describeSub: 'बोलकर बताइए क्या हुआ',
      noSpeech: 'इस ब्राउज़र में आवाज़ पहचान नहीं है। Chrome में खोलिए, या "डेमो कॉल" आज़माइए।',
      liveLead: 'कॉल को स्पीकर पर रखिए और इस फ़ोन या टैबलेट को पास में रखिए।',
      liveIdle: 'सुनना शुरू करने के लिए नीचे दबाइए',
      liveListening: 'रुको सुन रहा है…',
      liveSafe: 'अभी तक कुछ गलत नहीं सुना',
      liveSuspicious: 'सावधान, कुछ बातें संदिग्ध हैं',
      liveScam: 'फ्रॉड कॉल!',
      alarmTitle: 'रुको! फ़ोन काट दो',
      startListening: '🎧 सुनना शुरू करें',
      stopListening: '⏹ कॉल खत्म, सुनना बंद करें',
      demoCall: '▶ डेमो कॉल चलाएँ',
      back: '← वापस',
      privacyNote: 'रुको आवाज़ रिकॉर्ड या सेव नहीं करता। सब कुछ इसी फ़ोन पर रहता है।',
      describeLead: 'बटन दबाइए और बताइए कॉल पर क्या कहा गया।',
      tapToSpeak: 'बोलने के लिए दबाइए',
      listening: 'बोलिए… बोलकर दोबारा दबाइए',
      checkNow: 'जाँच कीजिए',
      tryExamples: 'उदाहरण आज़माइए',
      hearAgain: '🔊 फिर से सुनिए',
      tellFamily: '💬 घर वालों को बताइए',
      call1930: '📞 1930 पर शिकायत',
      askAgain: '↺ फिर से पूछिए',
      settingsTitle: 'सेटिंग',
      settingsLead: 'यह घर का कोई सदस्य एक बार भर दे।',
      elderName: 'बुज़ुर्ग का नाम',
      familyName: 'घर वाले का नाम',
      familyPhone: 'घर वाले का WhatsApp नंबर',
      save: 'सेव करें',
      saved: 'सेव हो गया',
      noFamily: 'पहले सेटिंग में घर वाले का नंबर डालिए',
      verdictScam: 'यह फ्रॉड है',
      verdictSuspicious: 'सावधान रहिए',
      verdictSafe: 'यह ठीक लग रहा है',
      risk: 'खतरा',
      engineRules: 'जाँच: रुको के नियम (AI key सेट नहीं है)',
      engineAi: 'जाँच: AI + रुको के नियम',
      aiReady: 'AI: चालू',
      aiMissing: 'AI: key not set. रुको अपने नियमों से जाँच कर रहा है।',
      checking: 'जाँच हो रही है…'
    },
    en: {
      settings: 'Settings',
      homeLead: 'Got a strange call? Ask Ruko.',
      liveTitle: 'A call is going on',
      liveSub: 'Put the phone on speaker, Ruko listens along',
      describeTitle: 'Ask after the call',
      describeSub: 'Just say what happened',
      noSpeech: 'This browser has no speech recognition. Open in Chrome, or try the demo call.',
      liveLead: 'Put the call on speaker and keep this phone or tablet close by.',
      liveIdle: 'Press below to start listening',
      liveListening: 'Ruko is listening…',
      liveSafe: 'Nothing worrying heard so far',
      liveSuspicious: 'Careful, some things sound suspicious',
      liveScam: 'Scam call!',
      alarmTitle: 'Ruko! Cut the call',
      startListening: '🎧 Start listening',
      stopListening: '⏹ Call over, stop listening',
      demoCall: '▶ Play a demo call',
      back: '← Back',
      privacyNote: 'Ruko never records or stores audio. Everything stays on this device.',
      describeLead: 'Press the button and tell Ruko what the caller said.',
      tapToSpeak: 'Tap to speak',
      listening: 'Speak now… tap again when done',
      checkNow: 'Check now',
      tryExamples: 'Try an example',
      hearAgain: '🔊 Hear again',
      tellFamily: '💬 Tell family',
      call1930: '📞 Report on 1930',
      askAgain: '↺ Ask again',
      settingsTitle: 'Settings',
      settingsLead: 'A family member can fill this in once.',
      elderName: "Elder's name",
      familyName: "Family member's name",
      familyPhone: "Family member's WhatsApp number",
      save: 'Save',
      saved: 'Saved',
      noFamily: 'Add a family number in Settings first',
      verdictScam: 'This is a scam',
      verdictSuspicious: 'Be careful',
      verdictSafe: 'This looks okay',
      risk: 'Risk',
      engineRules: 'Checked with Ruko rules (AI key not set)',
      engineAi: 'Checked with AI + Ruko rules',
      aiReady: 'AI: ready',
      aiMissing: 'AI: key not set. Ruko is using its built-in rules.',
      checking: 'Checking…'
    }
  };

  // Verdict titles in every supported language; other UI text falls back to English.
  const VERDICT_TITLES = {
    or: { verdictScam: 'ଏହା ଠକେଇ', verdictSuspicious: 'ସାବଧାନ ରୁହନ୍ତୁ', verdictSafe: 'ଏହା ଠିକ୍ ଲାଗୁଛି', alarmTitle: 'ରୁହନ୍ତୁ! ଫୋନ୍ କାଟନ୍ତୁ' },
    bn: { verdictScam: 'এটা প্রতারণা', verdictSuspicious: 'সাবধান থাকুন', verdictSafe: 'এটা ঠিক মনে হচ্ছে', alarmTitle: 'থামুন! ফোন কাটুন' },
    ta: { verdictScam: 'இது மோசடி', verdictSuspicious: 'கவனமாக இருங்கள்', verdictSafe: 'இது சரியாகத் தெரிகிறது', alarmTitle: 'நில்லுங்கள்! அழைப்பைத் துண்டியுங்கள்' }
  };

  function t(lang, key) {
    const own = (UI[lang] && UI[lang][key]) || (VERDICT_TITLES[lang] && VERDICT_TITLES[lang][key]);
    return own || UI.en[key] || key;
  }

  // A scripted "digital arrest" call, used by the demo button so the app can be shown without a live call.
  const DEMO_CALL = {
    hi: [
      'नमस्ते, मैं मुंबई क्राइम ब्रांच से इंस्पेक्टर राजेश शर्मा बोल रहा हूँ।',
      'आपके आधार कार्ड से एक पार्सल भेजा गया है जिसमें ड्रग्स मिले हैं।',
      'आपके नाम पर मनी लॉन्ड्रिंग का केस है, सीबीआई आपका अरेस्ट वारंट निकाल रही है।',
      'आपको अभी वीडियो कॉल पर रहना होगा, फ़ोन मत काटिए।',
      'यह बात किसी को मत बताइए, घर वालों को भी नहीं।',
      'जाँच के लिए अपने सारे पैसे इस सेफ अकाउंट में तुरंत ट्रांसफर कीजिए।'
    ],
    en: [
      'Hello, this is Inspector Rajesh Sharma from Mumbai Crime Branch.',
      'A parcel sent using your Aadhaar card was caught with drugs.',
      'There is a money laundering case in your name and the CBI is issuing an arrest warrant.',
      'You must stay on this video call, do not cut the phone.',
      "Don't tell anyone about this, not even your family.",
      'For verification, transfer all your money to this safe account immediately.'
    ]
  };

  const SAMPLES = {
    hi: [
      'कोई सीबीआई से बोल रहा था, बोला मेरे नाम पर पार्सल में ड्रग्स मिले हैं, वीडियो कॉल पर रहो और पैसे ट्रांसफर करो।',
      'बैंक से फ़ोन आया, बोले केवाईसी अपडेट करना है वरना खाता बंद हो जाएगा, ओटीपी बताइए।',
      'मेरे बैंक के ब्रांच मैनेजर ने लॉकर की अपॉइंटमेंट पक्की करने के लिए फ़ोन किया, कुछ नहीं माँगा।'
    ],
    en: [
      'Someone said he is from CBI, a parcel in my name had drugs, stay on video call and transfer money.',
      'Bank called, said KYC update is pending or my account will be blocked, asked me to tell the OTP.',
      'My bank branch manager called to confirm my locker appointment, he did not ask for anything.'
    ]
  };

  root.RukoI18n = {
    SPEECH_LOCALE: SPEECH_LOCALE,
    t: t,
    demoCall: function (lang) { return DEMO_CALL[lang] || DEMO_CALL.en; },
    samples: function (lang) { return SAMPLES[lang] || SAMPLES.en; }
  };
})(self);
