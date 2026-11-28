'use strict';

/*
 * Ruko server.
 * Serves the web app and one API: POST /api/analyze.
 * With OPENAI_API_KEY set, it asks an OpenAI-compatible model for a verdict and
 * combines it with the rule engine. Without a key it uses the rule engine only,
 * so the app always starts and always answers.
 */

const path = require('path');
const express = require('express');
const Rules = require('./public/js/rules.js');

const PORT = Number(process.env.PORT) || 3000;
const API_KEY = (process.env.OPENAI_API_KEY || '').trim();
const BASE_URL = (process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1').replace(/\/+$/, '');
const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';
const AI_TIMEOUT_MS = 12000;

const LANG_NAMES = { hi: 'Hindi', en: 'English', or: 'Odia', bn: 'Bengali', ta: 'Tamil' };
const SEVERITY = { safe: 0, suspicious: 1, scam: 2 };

const SYSTEM_PROMPT = [
  'You are Ruko, a calm, kind scam-safety assistant for elderly people in India.',
  'You receive either a live transcript of a phone call (mode "live") or the elder\'s own description of a call or message (mode "describe").',
  'Text may be in any Indian language or a mix such as Hinglish, and may contain speech recognition errors.',
  'Known scam patterns: "digital arrest" by fake CBI, police, ED, customs, TRAI or court officials (digital arrest does not exist in Indian law);',
  'asking for OTP, PIN, CVV, UPI PIN or passwords; screen-sharing apps like AnyDesk; KYC update or account/SIM block threats;',
  'parcel or courier with drugs; lottery, prize, cashback or refund "sent by mistake"; fake investment or trading groups;',
  'a relative supposedly in trouble needing money; pressure to transfer money, stay on a video call, act urgently or keep it secret.',
  'Genuine signs: the person started the contact, nothing is asked for, a known person or branch that can be checked in person.',
  'If unsure, choose "suspicious". Never shame the user.',
  'Reply ONLY with JSON: {"verdict":"scam|suspicious|safe","score":0-100,',
  '"spoken_advice":"2 to 3 short simple sentences in the requested language and its native script telling them exactly what to do now",',
  '"red_flags":["at most 3 short labels in the requested language"]}'
].join(' ');

async function askModel(text, lang, mode) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_TIMEOUT_MS);
  try {
    const res = await fetch(BASE_URL + '/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + API_KEY },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          {
            role: 'user',
            content: 'Mode: ' + mode + '. Reply language: ' + (LANG_NAMES[lang] || 'English') + '.\nText:\n' + text
          }
        ]
      })
    });
    if (!res.ok) throw new Error('AI request failed with status ' + res.status);
    const data = await res.json();
    const content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    const parsed = JSON.parse(content || '{}');
    if (!(parsed.verdict in SEVERITY)) throw new Error('AI returned an unknown verdict');
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

// Take the more cautious of the two verdicts, so the AI can never talk the rules out of a red flag.
function combine(rules, ai) {
  const aiFlags = Array.isArray(ai.red_flags) ? ai.red_flags.slice(0, 3).map((label) => ({ id: 'ai', label: String(label) })) : [];
  const verdict = SEVERITY[ai.verdict] >= SEVERITY[rules.verdict] ? ai.verdict : rules.verdict;
  const aiScore = Number.isFinite(Number(ai.score)) ? Math.max(0, Math.min(100, Number(ai.score))) : 0;
  const advice = verdict === ai.verdict && ai.spoken_advice ? String(ai.spoken_advice) : rules.advice;
  return {
    score: Math.max(rules.score, aiScore),
    verdict,
    flags: (rules.flags.length ? rules.flags : aiFlags).slice(0, 3),
    advice,
    reason: verdict === ai.verdict && ai.spoken_advice ? '' : rules.reason,
    engine: 'ai+rules'
  };
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, ai: API_KEY ? 'ready' : 'key not set', model: API_KEY ? MODEL : null });
});

app.post('/api/analyze', async (req, res) => {
  const text = typeof req.body.text === 'string' ? req.body.text.slice(0, 8000) : '';
  const lang = Rules.LANGS.includes(req.body.lang) ? req.body.lang : 'hi';
  const mode = req.body.mode === 'live' ? 'live' : 'describe';

  if (!text.trim()) return res.status(400).json({ error: 'No text received' });

  const rules = Rules.analyze(text, lang);
  if (!API_KEY) return res.json(Object.assign({}, rules, { engine: 'rules', ai: 'key not set' }));

  try {
    const ai = await askModel(text, lang, mode);
    return res.json(combine(rules, ai));
  } catch (err) {
    console.warn('[ruko] AI unavailable, using rules:', err.message);
    return res.json(Object.assign({}, rules, { engine: 'rules', ai: 'unavailable' }));
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log('Ruko is running on http://localhost:' + PORT + ' (AI: ' + (API_KEY ? MODEL : 'key not set, using rules') + ')');
  });
}

module.exports = { app, combine };
