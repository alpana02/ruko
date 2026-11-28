'use strict';

const test = require('node:test');
const assert = require('node:assert');
const Rules = require('../public/js/rules.js');
const { combine } = require('../server.js');

test('digital arrest call in Hindi is a scam', () => {
  const r = Rules.analyze('मैं सीबीआई से बोल रहा हूँ, आपका अरेस्ट वारंट है, वीडियो कॉल पर रहिए', 'hi');
  assert.strictEqual(r.verdict, 'scam');
  assert.ok(r.score >= 60);
  assert.ok(r.flags.some((f) => f.id === 'arrest'));
});

test('OTP request alone is always a scam', () => {
  const r = Rules.analyze('bank se bol raha hoon, apna OTP batao', 'hi');
  assert.strictEqual(r.verdict, 'scam');
});

test('Hinglish romanised scam is caught', () => {
  const r = Rules.analyze('kisi ko mat batana, abhi turant paise bhejo safe account mein', 'hi');
  assert.strictEqual(r.verdict, 'scam');
});

test('English parcel scam is caught', () => {
  const r = Rules.analyze('Your FedEx parcel had drugs, customs will file a case, transfer money now', 'en');
  assert.strictEqual(r.verdict, 'scam');
});

test('genuine locker call is safe', () => {
  const r = Rules.analyze('मेरे बैंक के ब्रांच मैनेजर ने लॉकर की अपॉइंटमेंट पक्की करने के लिए फ़ोन किया, कुछ नहीं माँगा', 'hi');
  assert.strictEqual(r.verdict, 'safe');
  assert.strictEqual(r.reason, '');
});

test('police mention alone is not a scam', () => {
  const r = Rules.analyze('police station se call aaya ki aapka khoya hua purse mil gaya hai', 'hi');
  assert.notStrictEqual(r.verdict, 'scam');
});

test('KYC block threat with urgency is suspicious or worse', () => {
  const r = Rules.analyze('KYC update nahi kiya to aaj raat account block ho jayega', 'hi');
  assert.ok(['suspicious', 'scam'].includes(r.verdict));
});

test('advice comes in the chosen language', () => {
  const r = Rules.analyze('apna otp batao', 'ta');
  assert.match(r.advice, /மோசடி/);
});

test('score never exceeds 100', () => {
  const text = 'cbi arrest otp anydesk transfer kisi ko mat video call parcel drugs kyc turant lottery refund trading aadhaar aapka beta';
  assert.ok(Rules.analyze(text, 'en').score <= 100);
});

test('family summary includes verdict and transcript', () => {
  const r = Rules.analyze('share your OTP', 'en');
  const s = Rules.familySummary(r, 'share your OTP');
  assert.match(s, /FRAUD/);
  assert.match(s, /share your OTP/);
});

test('AI cannot downgrade a rules scam verdict', () => {
  const rules = Rules.analyze('apna OTP batao', 'hi');
  const merged = combine(rules, { verdict: 'safe', score: 5, spoken_advice: 'all fine', red_flags: [] });
  assert.strictEqual(merged.verdict, 'scam');
});

test('AI can raise a safe rules verdict', () => {
  const rules = Rules.analyze('someone called about my pension', 'en');
  const merged = combine(rules, { verdict: 'suspicious', score: 45, spoken_advice: 'Be careful.', red_flags: ['Unverified caller'] });
  assert.strictEqual(merged.verdict, 'suspicious');
  assert.strictEqual(merged.advice, 'Be careful.');
});
