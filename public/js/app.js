/* Ruko app logic: screens, Live Listen, Describe, results and settings. */
(function () {
  'use strict';

  const Rules = window.RukoRules;
  const I18n = window.RukoI18n;
  const Speech = window.RukoSpeech;
  const $ = function (id) { return document.getElementById(id); };

  const SEVERITY = { safe: 0, suspicious: 1, scam: 2 };
  const AI_LIVE_INTERVAL_MS = 15000;

  const state = {
    lang: 'hi',
    aiReady: false,
    settings: { elderName: '', familyName: '', familyPhone: '' },
    live: { listener: null, running: false, demo: false, alarmed: false, transcript: '', result: null, aiTimer: null, lastAiText: '' },
    describe: { listener: null, recording: false, text: '' },
    lastResult: null,
    lastTranscript: ''
  };

  // ---------- storage (wrapped, because storage can be unavailable) ----------
  function load(key, fallback) {
    try { const v = localStorage.getItem('ruko.' + key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function save(key, value) {
    try { localStorage.setItem('ruko.' + key, JSON.stringify(value)); } catch (e) { /* ignore */ }
  }

  // ---------- helpers ----------
  function t(key) { return I18n.t(state.lang, key); }
  function locale() { return I18n.SPEECH_LOCALE[state.lang] || 'hi-IN'; }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; });
  }

  function applyTexts() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll('[data-t]').forEach(function (el) { el.textContent = t(el.getAttribute('data-t')); });
    renderSamples();
    $('aiStatus').textContent = state.aiReady ? t('aiReady') : t('aiMissing');
  }

  function show(name) {
    document.querySelectorAll('.screen').forEach(function (s) { s.classList.remove('active'); });
    $('screen-' + name).classList.add('active');
    window.scrollTo(0, 0);
  }

  function familyLink(result, transcript) {
    const phone = (state.settings.familyPhone || '').replace(/\D/g, '');
    if (!phone) return null;
    const full = phone.length === 10 ? '91' + phone : phone;
    const who = state.settings.elderName ? state.settings.elderName + ': ' : '';
    return 'https://wa.me/' + full + '?text=' + encodeURIComponent(who + Rules.familySummary(result, transcript));
  }

  function setFamilyButton(el, result, transcript) {
    const link = familyLink(result, transcript);
    if (link) {
      el.href = link;
      el.textContent = t('tellFamily') + (state.settings.familyName ? ' (' + state.settings.familyName + ')' : '');
      el.onclick = null;
    } else {
      el.removeAttribute('href');
      el.textContent = t('tellFamily');
      el.onclick = function () { alertInline(t('noFamily')); show('settings'); };
    }
  }

  function alertInline(msg) { Speech.speak(msg, locale()); }

  function renderChips(listEl, flags) {
    listEl.innerHTML = '';
    flags.forEach(function (f) {
      const li = document.createElement('li');
      li.textContent = f.label;
      listEl.appendChild(li);
    });
  }

  async function serverAnalyze(text, mode) {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text, lang: state.lang, mode: mode })
    });
    if (!res.ok) throw new Error('analyze failed');
    return res.json();
  }

  // ---------- LIVE LISTEN ----------
  function resetLive() {
    const live = state.live;
    live.alarmed = false;
    live.transcript = '';
    live.result = null;
    live.lastAiText = '';
    $('liveTranscript').innerHTML = '';
    $('liveAlarm').classList.add('hidden');
    renderChips($('liveFlags'), []);
    updateMeter({ score: 0, verdict: 'safe', flags: [] });
  }

  function updateMeter(result) {
    const fill = $('meterFill');
    fill.style.width = result.score + '%';
    fill.style.background = result.verdict === 'scam' ? 'var(--red)' : result.verdict === 'suspicious' ? 'var(--amber)' : 'var(--green)';
    $('meterLabel').textContent = result.score;
  }

  function highlight(text, matches) {
    let html = escapeHtml(text);
    Object.keys(matches || {}).forEach(function (id) {
      const word = escapeHtml(matches[id]);
      if (!word.trim()) return;
      const safe = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      html = html.replace(new RegExp(safe, 'gi'), function (m) { return '<mark>' + m + '</mark>'; });
    });
    return html;
  }

  function onLiveText(text) {
    const live = state.live;
    live.transcript = text;
    let result = Rules.analyze(text, state.lang);
    // Keep the most serious verdict seen during this call; a scam does not become safe mid-call.
    if (live.result && SEVERITY[live.result.verdict] > SEVERITY[result.verdict]) {
      result = Object.assign({}, live.result, { matches: result.matches });
    }
    live.result = result;

    const box = $('liveTranscript');
    box.innerHTML = highlight(text.slice(-600), result.matches);
    box.scrollTop = box.scrollHeight;
    updateMeter(result);
    renderChips($('liveFlags'), result.flags);

    const status = $('liveStatus');
    status.textContent = result.verdict === 'scam' ? t('liveScam') : result.verdict === 'suspicious' ? t('liveSuspicious') : (live.running ? t('liveListening') : t('liveSafe'));

    if (result.verdict === 'scam' && !live.alarmed) raiseAlarm(result);
  }

  function raiseAlarm(result) {
    const live = state.live;
    live.alarmed = true;
    $('alarmText').textContent = result.advice + (result.reason ? ' ' + result.reason : '');
    setFamilyButton($('liveFamily'), result, live.transcript);
    $('liveAlarm').classList.remove('hidden');
    const flash = $('flash');
    flash.classList.remove('on');
    void flash.offsetWidth;
    flash.classList.add('on');
    if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 800]);
    Speech.alarmTone();
    setTimeout(function () {
      Speech.speak(t('alarmTitle') + '. ' + result.advice + ' ' + (result.reason || ''), locale(), { rate: 0.95 });
    }, 900);
  }

  // Every few seconds, if an AI key is set, ask the server for a deeper read of the whole conversation.
  function startAiChecks() {
    stopAiChecks();
    if (!state.aiReady) return;
    state.live.aiTimer = setInterval(async function () {
      const live = state.live;
      const text = live.transcript.trim();
      if (!text || text === live.lastAiText) return;
      live.lastAiText = text;
      try {
        const ai = await serverAnalyze(text, 'live');
        if (live.result && SEVERITY[ai.verdict] > SEVERITY[live.result.verdict]) {
          live.result = Object.assign({}, ai, { matches: live.result.matches });
          updateMeter(live.result);
          renderChips($('liveFlags'), live.result.flags);
          if (ai.verdict === 'scam' && !live.alarmed) raiseAlarm(live.result);
        }
      } catch (e) { /* rules keep working offline */ }
    }, AI_LIVE_INTERVAL_MS);
  }
  function stopAiChecks() {
    if (state.live.aiTimer) clearInterval(state.live.aiTimer);
    state.live.aiTimer = null;
  }

  function setLiveButtons(running) {
    $('liveStart').classList.toggle('hidden', running);
    $('liveStop').classList.toggle('hidden', !running);
    $('liveDemo').classList.toggle('disabled', running);
    $('liveStatus').classList.toggle('listening', running);
  }

  function startLive() {
    resetLive();
    const live = state.live;
    live.listener = Speech.createListener({
      locale: locale(),
      continuous: true,
      onText: function (finalText, interim) { onLiveText((finalText + ' ' + interim).trim()); },
      onError: function () { $('liveStatus').textContent = t('noSpeech'); stopLive(false); }
    });
    if (!live.listener) { $('liveStatus').textContent = t('noSpeech'); return; }
    live.running = true;
    live.listener.start();
    setLiveButtons(true);
    $('liveStatus').textContent = t('liveListening');
    startAiChecks();
  }

  function stopLive(showResult) {
    const live = state.live;
    live.running = false;
    live.demo = false;
    if (live.listener) live.listener.stop();
    stopAiChecks();
    setLiveButtons(false);
    if (showResult && live.transcript.trim()) {
      showResultScreen(live.result || Rules.analyze(live.transcript, state.lang), live.transcript, 'rules');
    }
  }

  // Demo: plays a scripted scam call line by line through the same analysis path as a real call.
  async function playDemo() {
    if (state.live.running) return;
    resetLive();
    const live = state.live;
    live.running = true;
    live.demo = true;
    setLiveButtons(true);
    $('liveStatus').textContent = t('liveListening');
    let heard = '';
    const lines = I18n.demoCall(state.lang);
    for (let i = 0; i < lines.length; i++) {
      if (!live.demo) return;
      heard = (heard + ' ' + lines[i]).trim();
      onLiveText(heard);
      await Speech.speak(lines[i], locale(), { pitch: 0.7, rate: 1 });
      if (live.alarmed) break;
    }
    live.running = false;
    live.demo = false;
    setLiveButtons(false);
  }

  // ---------- DESCRIBE ----------
  function toggleDescribe() {
    const d = state.describe;
    if (d.recording) { if (d.listener) d.listener.stop(); return; }
    d.text = '';
    $('describeTranscript').textContent = '';
    $('describeCheck').classList.add('hidden');
    d.listener = Speech.createListener({
      locale: locale(),
      continuous: true,
      onText: function (finalText, interim) {
        d.text = (finalText + ' ' + interim).trim();
        $('describeTranscript').textContent = d.text;
      },
      onEnd: function () {
        d.recording = false;
        $('micBtn').classList.remove('recording');
        $('micLabel').textContent = t('tapToSpeak');
        if (d.text.trim()) checkDescription(d.text);
      },
      onError: function () { $('describeTranscript').textContent = t('noSpeech'); }
    });
    if (!d.listener) { $('describeTranscript').textContent = t('noSpeech'); return; }
    d.recording = true;
    $('micBtn').classList.add('recording');
    $('micLabel').textContent = t('listening');
    d.listener.start();
  }

  async function checkDescription(text) {
    $('describeTranscript').textContent = text;
    $('micLabel').textContent = t('checking');
    let result;
    let engine = 'rules';
    try {
      result = await serverAnalyze(text, 'describe');
      engine = result.engine || 'rules';
    } catch (e) {
      result = Rules.analyze(text, state.lang);
    }
    $('micLabel').textContent = t('tapToSpeak');
    showResultScreen(result, text, engine);
  }

  function renderSamples() {
    const list = $('sampleList');
    list.innerHTML = '';
    I18n.samples(state.lang).forEach(function (s) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = s;
      b.onclick = function () { checkDescription(s); };
      list.appendChild(b);
    });
  }

  // ---------- RESULT ----------
  function showResultScreen(result, transcript, engine) {
    state.lastResult = result;
    state.lastTranscript = transcript;
    const v = result.verdict;
    const card = $('verdictCard');
    card.className = 'verdict ' + v;
    $('verdictIcon').textContent = v === 'scam' ? '⛔' : v === 'suspicious' ? '⚠️' : '✅';
    $('verdictTitle').textContent = t(v === 'scam' ? 'verdictScam' : v === 'suspicious' ? 'verdictSuspicious' : 'verdictSafe');
    $('verdictScore').textContent = t('risk') + ': ' + result.score + '/100';
    $('verdictAdvice').textContent = result.advice + (result.reason ? ' ' + result.reason : '');
    renderChips($('verdictFlags'), result.flags || []);
    setFamilyButton($('resultFamily'), result, transcript);
    $('resultFamily').classList.toggle('hidden', v === 'safe');
    $('resultHelpline').classList.toggle('hidden', v === 'safe');
    $('engineNote').textContent = engine === 'ai+rules' ? t('engineAi') : t('engineRules');
    show('result');
    Speech.speak($('verdictTitle').textContent + '. ' + $('verdictAdvice').textContent, locale());
  }

  // ---------- SETTINGS ----------
  function openSettings() {
    $('elderName').value = state.settings.elderName;
    $('familyName').value = state.settings.familyName;
    $('familyPhone').value = state.settings.familyPhone;
    show('settings');
  }
  function saveSettings() {
    state.settings = {
      elderName: $('elderName').value.trim(),
      familyName: $('familyName').value.trim(),
      familyPhone: $('familyPhone').value.trim()
    };
    save('settings', state.settings);
    Speech.speak(t('saved'), locale());
    show('home');
  }

  // ---------- wiring ----------
  function goHome() {
    if (state.live.running) stopLive(false);
    if (state.describe.recording && state.describe.listener) state.describe.listener.stop();
    Speech.stopSpeaking();
    show('home');
  }

  async function checkAi() {
    try {
      const res = await fetch('/api/health');
      const data = await res.json();
      state.aiReady = data.ai === 'ready';
    } catch (e) { state.aiReady = false; }
    $('aiStatus').textContent = state.aiReady ? t('aiReady') : t('aiMissing');
  }

  function init() {
    state.lang = load('lang', 'hi');
    state.settings = load('settings', state.settings);
    $('langSelect').value = state.lang;
    applyTexts();
    if (!Speech.supported()) $('speechWarning').classList.remove('hidden');

    $('langSelect').onchange = function (e) { state.lang = e.target.value; save('lang', state.lang); applyTexts(); };
    $('settingsBtn').onclick = openSettings;
    $('saveSettings').onclick = saveSettings;
    $('goLive').onclick = function () { resetLive(); show('live'); Speech.speak(t('liveLead'), locale()); };
    $('goDescribe').onclick = function () { show('describe'); Speech.speak(t('describeLead'), locale()); };
    $('liveStart').onclick = startLive;
    $('liveStop').onclick = function () { stopLive(true); };
    $('liveDemo').onclick = playDemo;
    $('micBtn').onclick = toggleDescribe;
    $('describeCheck').onclick = function () { checkDescription(state.describe.text); };
    $('speakAgain').onclick = function () { Speech.speak($('verdictTitle').textContent + '. ' + $('verdictAdvice').textContent, locale()); };
    $('askAgain').onclick = function () { show('describe'); };
    document.querySelectorAll('.back').forEach(function (b) { b.onclick = goHome; });

    checkAi();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
