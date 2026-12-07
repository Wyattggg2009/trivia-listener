# Trivia Listener

Trivia Listener detects spoken English trivia questions, ends the current audio clip, reads a short answer aloud, and starts a new clip.

## Run it on your computer

1. Unzip the app into a folder and open a terminal in that folder.
2. Run `python3 -m http.server 3000 --bind 127.0.0.1`. On Windows, use `py -m http.server 3000 --bind 127.0.0.1`.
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
- The app can answer offline questions about country and U.S. state capitals, all 118 chemical elements, and selected science, sports, history, and culture facts. The capital data comes from Wikidata and the periodic table comes from PubChem.
- Online lookup sends detected questions or search terms to Wikipedia or Wikidata. It tries both sources when it recognizes a question that maps to a Wikidata fact. No API key is needed.
- Question detection uses the browser’s final transcript. Give the question a brief pause and repeat it if it was missed. For general knowledge, the app may read a relevant excerpt and link to the article.
- Recording continues while the app retries temporary speech-service interruptions. If permission is denied or the selected microphone disconnects, reconnect or choose an input and start again.
- The bundled English voice generates audio in your browser without a system voice. The app falls back to your device’s text-to-speech voice if the bundled voice can’t play. Use **Test earbud audio** to confirm that sound reaches your earbuds.

## Verify answer lookup

Run `node --test` from the project folder with a current version of Node.js.
