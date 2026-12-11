# Trivia Listener

Trivia Listener detects spoken English trivia questions, ends the current audio clip, reads a short answer aloud, and starts a new clip.

## Run it on your computer

1. Unzip the app into a folder and open a terminal in that folder.
2. Run `python3 server.py`. On Windows, use `py server.py`.
3. Open [http://localhost:3000](http://localhost:3000) in Google Chrome on the device with your mic and earbuds.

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

## Use the encyclopedia in your browser

On the hosted site, open **Encyclopedia** and choose **Load offline encyclopedia**. It contains 100,000 Simple English Wikipedia topic introductions plus 5,623 Wikidata facts and searches on your device after download. It needs about 26 MB of data the first time. **Search the full English Wikipedia and Wikidata** is in Voice and privacy settings for broader coverage; searches send question text or search terms, not recordings.

You can also ask for conversions, percent changes, discounts, tips, basic geometry, averages, medians, and school definitions without connecting to the encyclopedia. Examples: “Convert five miles to kilometers,” “What is the area of a triangle with base eight and height six?” and “What does osmosis mean?”
