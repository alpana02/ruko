/* Thin wrappers around the browser's speech recognition and speech synthesis. */
(function (root) {
  'use strict';

  const Recognition = root.SpeechRecognition || root.webkitSpeechRecognition;

  function supported() { return Boolean(Recognition); }

  /**
   * Create a listener.
   * continuous: keep listening (Live Listen) and auto-restart when the browser stops.
   * onText(finalText, interimText) fires on every update.
   */
  function createListener(opts) {
    if (!Recognition) return null;
    let rec = null;
    let active = false;
    let finalText = '';

    function build() {
      rec = new Recognition();
      rec.lang = opts.locale;
      rec.continuous = Boolean(opts.continuous);
      rec.interimResults = true;
      rec.maxAlternatives = 1;

      rec.onresult = function (event) {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i][0].transcript;
          if (event.results[i].isFinal) finalText += piece.trim() + ' ';
          else interim += piece;
        }
        opts.onText(finalText, interim);
      };

      rec.onerror = function (event) {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          active = false;
          if (opts.onError) opts.onError(event.error);
        }
      };

      rec.onend = function () {
        // Chrome stops after silence; keep going during a live call.
        if (active && opts.continuous) {
          try { rec.start(); } catch (e) { /* already starting */ }
        } else {
          active = false;
          if (opts.onEnd) opts.onEnd(finalText);
        }
      };
    }

    return {
      start: function () {
        finalText = '';
        active = true;
        build();
        try { rec.start(); } catch (e) { /* ignore double start */ }
      },
      stop: function () {
        active = false;
        if (rec) { try { rec.stop(); } catch (e) { /* ignore */ } }
      },
      isActive: function () { return active; },
      text: function () { return finalText; }
    };
  }

  function pickVoice(locale) {
    if (!root.speechSynthesis) return null;
    const voices = root.speechSynthesis.getVoices();
    const base = locale.split('-')[0];
    return voices.find(function (v) { return v.lang === locale; }) ||
      voices.find(function (v) { return v.lang && v.lang.indexOf(base) === 0; }) || null;
  }

  /** Speak text aloud. Resolves when finished (or quickly if speech is unavailable). */
  function speak(text, locale, options) {
    return new Promise(function (resolve) {
      if (!root.speechSynthesis || !text) return resolve();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = locale;
      const voice = pickVoice(locale);
      if (voice) u.voice = voice;
      u.rate = (options && options.rate) || 0.9;
      u.pitch = (options && options.pitch) || 1;
      u.onend = resolve;
      u.onerror = resolve;
      if (!(options && options.queue)) root.speechSynthesis.cancel();
      root.speechSynthesis.speak(u);
      // Safety net: some browsers never fire onend.
      setTimeout(resolve, Math.max(4000, text.length * 120));
    });
  }

  function stopSpeaking() {
    if (root.speechSynthesis) root.speechSynthesis.cancel();
  }

  // Short alarm tone made with the Web Audio API, no sound files needed.
  function alarmTone() {
    try {
      const Ctx = root.AudioContext || root.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      [0, 0.35, 0.7].forEach(function (offset) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = 880;
        gain.gain.value = 0.15;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.22);
      });
      setTimeout(function () { ctx.close(); }, 1500);
    } catch (e) { /* audio blocked */ }
  }

  if (root.speechSynthesis) root.speechSynthesis.getVoices();

  root.RukoSpeech = {
    supported: supported,
    createListener: createListener,
    speak: speak,
    stopSpeaking: stopSpeaking,
    alarmTone: alarmTone
  };
})(self);
