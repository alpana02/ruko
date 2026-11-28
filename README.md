# Ruko! A voice-first scam check for India's elders

**Track:** Everyday access for all · India Runs on Voice (Scaler × Wispr Flow)

Ruko ("Stop!" in Hindi) listens to a phone call on speaker and warns an elderly person **while the scammer is still talking**. It flags "digital arrest", OTP, KYC, parcel and other phone scams, speaks the warning aloud in the elder's language, and puts a one-tap WhatsApp alert to family and the 1930 cyber fraud helpline on screen.

| Home | Live Listen alarm | Describe result |
|---|---|---|
| ![Home](docs/home.png) | ![Live](docs/live.png) | ![Result](docs/safe.png) |

## Why voice first

- The scam comes in by voice, so the defence works by voice. The elder never has to type or read.
- In a panic there is no time for forms. Speaking takes seconds.
- A calm voice saying "ye fraud hai" in their own language breaks the hold of the scary voice on the line.

## Two modes

1. **Live Listen** (during a call). The elder puts the call on speaker and keeps a second device (family tablet, old phone, laptop) nearby. Ruko transcribes continuously and a **risk meter** rises with each red flag. When it crosses the threshold, the screen flashes, an alarm sounds, the phone vibrates and Ruko says aloud "Ruko! Phone kaat do". Family alert and 1930 buttons appear at once.
2. **Describe** (after a call or an SMS). The elder taps the mic and says what happened. Ruko answers aloud with a red, amber or green verdict, the reasons, and the same family and 1930 buttons.

A **Demo call** button plays a scripted digital arrest call through the same pipeline, so the app can be tried with no phone call and no microphone.

> Phone operating systems do not let apps hear call audio, which is why Live Listen uses speakerphone and a second device. The roadmap adds a conference-call version: the elder merges a Ruko number into the call (via Exotel or Twilio), which works on a single phone, even a basic feature phone.

## How it works

- **Speech to text:** the browser Web Speech API (`hi-IN`, `en-IN`, `or-IN`, `bn-IN`, `ta-IN`), continuous with interim results, auto-restarting during a call.
- **Rule engine** (`public/js/rules.js`): 15 weighted scam categories with patterns in Devanagari, romanised Hinglish, English, Odia, Bengali and Tamil, plus bonuses for known scam combinations (authority + arrest, money + secrecy). OTP or screen-sharing requests are always a scam. It runs on the device, so Live Listen reacts instantly and works with no key and no network.
- **AI layer (optional):** with `OPENAI_API_KEY` set, the server also asks an OpenAI-compatible model for a verdict every 15 seconds during Live Listen and on every Describe check. The server keeps the **more cautious** of the AI and rule verdicts, so the AI can never talk the rules out of a red flag.
- **Text to speech:** the browser Speech Synthesis API speaks every verdict in the selected language.
- **Privacy:** no audio is recorded or stored. Transcripts stay in the browser, except the text sent for AI analysis when a key is set.

## Run it

```bash
docker compose up --build
```

Open **http://localhost:3000** in Chrome. Speech recognition needs Chrome or Edge on `localhost` or HTTPS.

The app starts and works fully **without a .env file or any API key** (it uses the built-in rules and shows "AI: key not set"). To enable AI analysis:

```bash
cp .env.example .env   # then add your key
docker compose up --build
```

Without Docker: `npm install && npm start`.

## Try it in 30 seconds

1. Open the app, tap **कॉल चल रही है / A call is going on**.
2. Tap **▶ डेमो कॉल चलाएँ / Play a demo call**. Watch the meter climb and the alarm fire.
3. Go back, tap **कॉल के बाद पूछिए / Ask after the call**, open **उदाहरण आज़माइए / Try an example** and try the scam and the safe samples.
4. In **Settings**, add a family WhatsApp number to make the family alert button live.

## Tests

```bash
npm install && npm test
```

12 tests cover Hindi, Hinglish and English scams, a genuine call staying safe, language-specific advice, and the rule that AI cannot downgrade a scam verdict.

## Project structure

```
server.js            Express server, /api/analyze and /api/health, AI + rules merge
public/index.html    Screens: home, live, describe, result, settings
public/styles.css    Large-type, high-contrast UI for elders
public/js/rules.js   Scam rule engine (shared by browser and server)
public/js/speech.js  Speech recognition, speech synthesis, alarm tone
public/js/i18n.js    UI text, demo call script, sample descriptions
public/js/app.js     App logic for both modes
tests/               Unit tests (node --test)
```

## Built by voice

The code for this project was dictated using Wispr Flow.

## License

MIT
