# Trivia Listener

Trivia Listener Studio detects spoken English trivia questions, pauses while it answers, then listens again. It also takes typed questions and has a microphone-free practice round. The Studio is built by Goldtide / 14.

## Run it on your computer

1. Unzip the app into a folder and open a terminal in that folder.
2. Run `python3 server.py`. On Windows, use `py server.py`.
3. Open [http://localhost:3000](http://localhost:3000) in Google Chrome on the device with your mic and earbuds.

## Chromebook / browser-only use

The prepared static build runs on HTTPS hosting such as GitHub Pages without installing anything on the Chromebook. In the repository's Actions tab, select a successful **Browser knowledge verification** run and download the **trivia-listener-browser** artifact. It contains a zip with the complete static site, including the locally bundled SQLite WASM runtime. Publish the extracted site through an HTTPS static host only after reviewing it. Publishing the raw source branch alone does not include the generated runtime. The verification workflow builds and tests but never deploys.

On the website, click **Load full browser knowledge** in the footer. The compressed snapshot is downloaded from the same site, decompressed and opened read-only inside a background worker. It uses roughly 58 MB of database bytes plus temporary copies and WASM overhead. Loading is optional; **Unload database** releases the worker's memory. If loading fails, the built-in facts and optional web lookup still work. No paid API, remote database server, or cross-origin isolation is required for this in-memory mode. A page refresh requires reopening the database; browser HTTP caching may avoid another full transfer.

When a compatible browser model is already installed, optional on-device AI can offer explicitly unverified answers. It is not a replacement for a general-purpose cloud AI, and many managed or low-memory Chromebooks do not support it. Optional fourth-wall narrator commentary can be toggled in Voice and privacy settings. Leave it off for the quickest audio response.

Microphone permission and speech recognition depend on the browser and device policy. The optional screen wake lock may be denied. Obtain recording consent and use the app only where outside assistance is permitted.

## Use it

1. Connect your earbuds and select them in your device’s audio settings. Use **Test earbud audio** to check that the sound reaches them.
2. In Chrome 135 or newer on a computer, click **Find microphones** and allow microphone access. Choose the input device you want to use. Browsers without audio-track recognition use their default microphone.
3. Click **Start listening** and allow microphone access. Ask a question and pause at the end. The app resumes listening after each answer. If it heard you wrong, stop listening, choose **Edit question**, and correct the wording without using the mic.
4. Use **Stop listening** to end the session or change microphones. To record clips, opt in under **Microphone & clips** before starting. Download clips from **Recordings** before closing or refreshing; the app keeps up to the latest 30 clips or 32 MiB, whichever comes first, with a 10-minute maximum continuous clip.

Keep the page open and the device awake while listening. For a microphone-free test, type a question and click **Ask**, or try the **Practice round**. **Answer history** holds the latest 24 questions for this tab only. Short sourced answers are read out first, then spelled letter by letter. Use **Replay answer**, say “replay the answer” while listening, or tap **Spell only**. The microphone pauses for playback and resumes automatically. Use **Stop audio** to skip the rest. You can switch off automatic speech or spelling in **Voice & privacy**.

## Speech, answers, and recordings

- Ask anyone you’re recording for consent before starting the mic.
- Clips remain in the tab until you clear them or close the page. Downloaded copies are saved by your browser.
- By default, your browser may process microphone audio through its speech service. **Recognize speech on this device** uses Chrome’s English language pack where supported.
- The bundled SQLite database adds 100,000 Simple English Wikipedia topics and thousands of Wikidata facts about countries, cities, film directors, and authors. Built-in trivia also covers country and U.S. state capitals, the periodic table, sports, and history.
- The app checks its database before using live Wikipedia or Wikidata. Online lookup is off by default. Turn on **Look up questions online** to search Wikipedia/Wikidata when a built-in answer is unavailable. The loaded browser database runs on the device; the Python server remains an alternative. Browser speech recognition has its own internet and language-pack settings.
- Use **Download knowledge database** at the bottom of the app for a standard SQLite file. The snapshot sources, tables, and build instructions are in the [data notes](data/README.md).
- Question detection uses the browser’s final transcript. Give the question a brief pause and repeat it if it was missed. For general knowledge, the app may read a relevant excerpt and link to the article. Excerpts and on-device AI suggestions are explicitly marked as unverified.
- Recording continues while the app retries temporary speech-service interruptions. If permission is denied or the selected microphone disconnects, reconnect or choose an input and start again.
- The bundled English voice generates audio in your browser without a system voice. The app falls back to your device’s text-to-speech voice if the bundled voice can’t play. Use **Test earbud audio** to confirm that sound reaches your earbuds.

## Verify answer lookup

The development workflow runs Node 22 tests, Python snapshot tests, integrity verification, a static build and a real Chromium browser smoke test. On a developer machine run `node --test`, `python3 -m unittest discover -s tests` and `python3 scripts/build_browser.py`. No terminal is needed on the Chromebook.

## Math in the browser

Type or say calculations such as `what is twenty percent of fifty`, `(3 + 5) ÷ 2`, or `solve 2x + 3 = 11`. The calculator runs locally before any lookup. It supports arithmetic, fractions, decimals, percentages, powers, square roots, and linear equations in x. It does not solve open-ended word problems or nonlinear equations.

## Encyclopedia coverage

Built-in facts, unit conversions, geometry, basic statistics, and everyday math run locally. The optional standard download contains 100,000 Simple English Wikipedia topic leads and 5,623 Wikidata facts. When an expanded catalog is installed, it is a separate opt-in download. The online switch uses the full English Wikipedia and Wikidata query interfaces; this sends the question or topic text to those services, not the recordings. See [knowledge data notes](data/README.md) for coverage and licensing.
