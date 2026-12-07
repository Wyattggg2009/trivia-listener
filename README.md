# Trivia Listener

Trivia Listener detects spoken English trivia questions, ends the current audio clip, reads a short answer aloud, and starts a new clip.

## Run it on your computer

1. Unzip the app into a folder and open a terminal in that folder.
2. Run `python3 server.py`. On Windows, use `py server.py`.
3. Open [http://localhost:3000](http://localhost:3000) in Google Chrome on the device with your mic and earbuds.

## Chromebook / browser-only use

The frontend can also run on an HTTPS static host such as GitHub Pages, without installing Python or Node on the Chromebook. If Pages is enabled, open its published URL in Chrome. In repository Settings → Pages, select the branch to publish and its root folder (only publish a branch you have reviewed). Microphone permissions and speech support depend on the browser and device policy.

In static mode, the built-in trivia facts and optional live Wikipedia/Wikidata lookup work without a Python server. The full SQLite lookup does **not** work on static hosting; it still requires the Python server. The footer identifies which mode is active. On supported browsers, listening also requests a screen wake lock; device policies or battery conditions may deny it.

## Use it

1. Connect your earbuds and select them in your device’s audio settings. Use **Test earbud audio** to check that the sound reaches them.
2. In Chrome 135 or newer on a computer, click **Find microphones** and allow microphone access. Choose the input device you want to use. Browsers without audio-track recognition use their default microphone.
3. Click **Start listening**. Ask a question such as “What is the largest planet?” and pause at the end. The app uses the same microphone again after reading the answer.
4. Use **Stop listening** to end the session or change microphones. Play or download each completed clip from **Recordings** before closing or refreshing the tab.

Keep the page open and the device awake while listening. For a microphone-free test, type a question and click **Ask**.

## Speech, answers, and recordings

- Ask anyone you’re recording for consent before starting the mic.
- Clips remain in the tab until you clear them or close the page. Downloaded copies are saved by your browser.
- By default, your browser may process microphone audio through its speech service. **Recognize speech on this device** uses Chrome’s English language pack where supported.
- The bundled SQLite database adds 100,000 Simple English Wikipedia topics and thousands of Wikidata facts about countries, cities, film directors, and authors. Built-in trivia also covers country and U.S. state capitals, the periodic table, sports, and history.
- The app checks its database before using live Wikipedia or Wikidata. Turn off **Look up questions online** to keep answer lookup on the app server. When you run the server on your own computer, the database works offline. Browser speech recognition has its own internet and language-pack settings.
- Use **Download knowledge database** at the bottom of the app for a standard SQLite file. The snapshot sources, tables, and build instructions are in the [data notes](data/README.md).
- Question detection uses the browser’s final transcript. Give the question a brief pause and repeat it if it was missed. For general knowledge, the app may read a relevant excerpt and link to the article.
- Recording continues while the app retries temporary speech-service interruptions. If permission is denied or the selected microphone disconnects, reconnect or choose an input and start again.
- The bundled English voice generates audio in your browser without a system voice. The app falls back to your device’s text-to-speech voice if the bundled voice can’t play. Use **Test earbud audio** to confirm that sound reaches your earbuds.

## Verify answer lookup

Run `node --test` from the project folder with a current version of Node.js. Run `python3 -m unittest discover -s tests` to check the SQLite lookup.
