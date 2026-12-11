import { narrateAnswer } from "./narrator.js";
import { createBrowserSnapshot } from "./browser-snapshot.js";
import { localAIAvailability, answerWithLocalAI } from "./local-ai.js";
import { answerQuestion } from "./facts.js";
import { openKnowledgeDatabase } from "./knowledge-client.js";
import { heardReplay, resolveTranscript, normalizeQuestion } from "./speech.js";
import { spellingFor } from "./answer-audio.js";
import { audioAvailable, playVoice, prepareVoice, unlockAudio, warmSpeech } from "./voice.js";

const $ = (id) => document.getElementById(id);
const ui = {
  listener: document.querySelector(".listener"), start: $("start"), stop: $("stop"),
  status: $("mic-status"), detail: $("status-detail"), timer: $("timer"),
  micInput: $("mic-input"), microphone: $("microphone"), findMics: $("find-mics"),
  wave: $("waveform"), test: $("test-audio"), replay: $("replay"),
  question: $("question"), answer: $("answer"), source: $("source"),
  form: $("ask-form"), ask: $("ask"), typed: $("typed-question"),
  clips: $("clips"), noClips: $("no-clips"), clear: $("clear"),
  local: $("local-voice"), online: $("online"), ai: $("ai-fallback"), aiStatus: $("ai-status"), narrator: $("narrator-mode"),
  loadSnapshot: $("load-snapshot"), closeSnapshot: $("close-snapshot"),
  knowledge: $("knowledge"), knowledgeCount: $("knowledge-count"), knowledgeStatus: $("knowledge-status"),
};
const serverDatabase = openKnowledgeDatabase();
const browserDatabase = createBrowserSnapshot();
const database = {
  info: serverDatabase.info,
  async lookup(question, relation, signal) {
    if (browserDatabase.info) {
      const local = await browserDatabase.lookup(question, relation, signal);
      if (local || signal?.aborted) return local;
    }
    return serverDatabase.lookup(question, relation, signal);
  }
};
const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const mediaDevices = navigator.mediaDevices;
const chromeVersion = Number(/\bChrome\/(\d+)/.exec(navigator.userAgent)?.[1] ?? 0);
// Chrome's audio-track overload shipped on desktop before processLocally.
const trackInputAvailable = Boolean(Recognition && mediaDevices?.enumerateDevices
  && ("processLocally" in Recognition.prototype || (chromeVersion >= 135 && !/Android/.test(navigator.userAgent))));
const defaultDetail = trackInputAvailable
  ? "Connect your earbuds and select them as your audio output."
  : "This browser uses its default microphone. Use current desktop Chrome to choose a different one.";
const locale = "en-US";
const state = { phase: "idle", session: null, lookup: null, speech: null, latest: null };
const savedClips = new Map();
let clipNumber = 0;
let narrationCount = 0;
let deviceRefresh = 0;
let clipBytes = 0;
let lostClips = 0;
const maxClipBytes = 32 * 1024 * 1024;
const maxClipMs = 10 * 60 * 1000;
const history = [];
const edit = $("edit-question");
const copy = $("copy-answer");
const samples = [...document.querySelectorAll("[data-sample]")];
const recording = $("record-clips");
const readAloud = $("speak-answers");
const spellAnswers = $("spell-answers");
const spellOnly = $("spell-only");
const stopAudio = $("stop-answer-audio");

function renderHistory() {
  $("history-count").textContent = `${history.length} ${history.length === 1 ? "question" : "questions"}`;
  $("clear-history").hidden = !history.length;
  $("history-list").replaceChildren(...history.map(({question, text, kind}) => {
    const li = document.createElement("li");
    const topic = document.createElement("strong");
    const answer = document.createElement("p");
    const type = document.createElement("small");
    topic.textContent = question;
    answer.textContent = text;
    type.textContent = kind;
    li.append(topic, answer, type);
    return li;
  }));
}

edit.addEventListener("click", () => {
  ui.typed.value = ui.question.textContent.replace(/^You asked: /, "");
  ui.typed.focus();
  ui.typed.select();
});
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(ui.answer.textContent);
    $("copy-status").textContent = "Copied.";
  } catch { $("copy-status").textContent = "Clipboard unavailable. You can select and copy the answer."; }
});
$("clear-history").addEventListener("click", () => {
  history.length = 0;
  renderHistory();
});
for (const sample of samples) sample.addEventListener("click", () => {
  ui.typed.value = sample.dataset.sample;
  ui.typed.focus();
});

const deck = [
  ["What is the largest planet in our solar system?", "Jupiter."],
  ["Who painted the Mona Lisa?", "Leonardo da Vinci."],
  ["What is the chemical symbol for gold?", "Au."],
  ["What is the capital of Japan?", "Tokyo."],
  ["How many sides does an octagon have?", "Eight."],
  ["Which planet is known as the Red Planet?", "Mars."],
  ["Which ocean is the largest?", "The Pacific Ocean."],
  ["Who first walked on the Moon?", "Neil Armstrong."],
  ["What gas do plants take in for photosynthesis?", "Carbon dioxide."],
  ["What is the largest mammal?", "The blue whale."],
];
let practiceIndex = 0, correct = 0, tried = 0;
function renderPractice(revealed = false) {
  const [question, answer] = deck[practiceIndex];
  $("practice-question").textContent = question;
  $("practice-answer").hidden = !revealed;
  $("practice-answer").textContent = revealed ? answer : "";
  $("practice-reveal").hidden = revealed;
  $("practice-right").hidden = !revealed;
  $("practice-miss").hidden = !revealed;
  $("practice-next").textContent = revealed ? "Skip scoring" : "Skip";
  $("practice-score").textContent = `${correct} correct · ${tried} tried`;
}
function nextPractice() {
  practiceIndex = (practiceIndex + 1) % deck.length;
  renderPractice();
  $("practice-reveal").focus();
}
$("practice-reveal").addEventListener("click", () => { renderPractice(true); $("practice-right").focus(); });
$("practice-right").addEventListener("click", () => { correct++; tried++; nextPractice(); });
$("practice-miss").addEventListener("click", () => { tried++; nextPractice(); });
$("practice-next").addEventListener("click", nextPractice);
renderPractice();

const shape = [6, 17, 9, 25, 40, 22, 47, 30, 62, 80, 43, 26, 60, 88, 53, 95, 68, 31, 56, 76, 43, 59, 82, 54, 27, 48, 64, 31, 18, 39, 27, 13, 22, 8, 15, 6];
const bars = shape.map((level) => {
  const bar = document.createElement("i");
  bar.style.setProperty("--level", level / 100);
  bar.style.setProperty("--opacity", 0.28 + level / 160);
  ui.wave.append(bar);
  return bar;
});

function phase(name, label, detail) {
  state.phase = name;
  ui.listener.dataset.phase = name;
  ui.status.textContent = label;
  ui.detail.textContent = detail;
  const busy = name !== "idle";
  ui.start.hidden = Boolean(state.session);
  ui.start.disabled = busy;
  ui.stop.hidden = !state.session;
  ui.timer.hidden = name !== "listening";
  ui.microphone.disabled = busy;
  ui.findMics.disabled = busy;
  ui.test.disabled = busy || !audioAvailable;
  ui.replay.disabled = (busy && name !== "listening") || !audioAvailable;
  spellOnly.disabled = ui.replay.disabled;
  stopAudio.hidden = name !== "speaking";
  ui.local.disabled = busy;
  ui.typed.disabled = busy;
  ui.ask.disabled = busy;
  edit.disabled = busy;
  recording.disabled = busy;
  samples.forEach(button => { button.disabled = busy; });
  if (name !== "listening") {
    bars.forEach((bar, index) => bar.style.setProperty("--level", shape[index] / 100));
  }
}

function idle(detail = defaultDetail) {
  phase("idle", "Mic off", detail);
}

async function refreshMicrophones() {
  const request = ++deviceRefresh;
  const devices = (await mediaDevices.enumerateDevices())
    .filter(({ kind, deviceId }) => kind === "audioinput" && deviceId && deviceId !== "default");
  if (request === deviceRefresh) {
    const selected = ui.microphone.value;
    const previousLabel = ui.microphone.selectedOptions[0]?.label;
    const options = devices.map(({ label, deviceId }, index) => new Option(label || `Microphone ${index + 1}`, deviceId));
    const missing = selected && !devices.some(({ deviceId }) => deviceId === selected);
    if (missing) {
      const label = previousLabel?.replace(/ \(unavailable\)$/, "") || "Microphone";
      const unavailable = new Option(`${label} (unavailable)`, selected);
      unavailable.disabled = true;
      options.push(unavailable);
    }
    ui.microphone.replaceChildren(new Option("Default microphone", ""), ...options);
    ui.microphone.value = selected;
  }
  return devices.some(({ label }) => label);
}

async function findMicrophones() {
  if (state.phase !== "idle") return;
  phase("devices", "Finding mics", "Allow microphone access to see your devices.");
  let stream;
  let detail;
  try {
    if (!await refreshMicrophones()) {
      stream = await mediaDevices.getUserMedia({ audio: true });
      await refreshMicrophones();
    }
    detail = "Choose your input device, then start listening.";
  } catch (error) {
    detail = error.name === "NotAllowedError"
      ? "Allow microphone access in your browser to choose a device."
      : "Microphones couldn’t be listed. Check your audio input devices.";
  } finally {
    stream?.getTracks().forEach((track) => track.stop());
    idle(detail);
    ui.findMics.focus();
  }
}

function elapsed(ms) {
  const wholeSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(wholeSeconds / 60);
  return `${minutes}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

function addClip(segment) {
  const blob = new Blob(segment.chunks, { type: segment.recorder.mimeType || segment.chunks[0]?.type });
  if (!blob.size) return;
  while (savedClips.size && (clipBytes + blob.size > maxClipBytes || savedClips.size >= 30)) {
    const number = Math.min(...savedClips.keys());
    const older = savedClips.get(number);
    older.row.querySelector("audio").pause();
    URL.revokeObjectURL(older.url);
    older.row.remove();
    savedClips.delete(number);
    clipBytes -= older.size;
    lostClips++;
  }
  const suffix = blob.type.includes("mp4") ? "m4a" : blob.type.includes("ogg") ? "ogg" : "webm";
  const url = URL.createObjectURL(blob);
  const row = document.createElement("li");
  row.className = "clip";
  const summary = document.createElement("div");
  const heading = document.createElement("strong");
  const label = `Clip ${segment.number}`;
  heading.textContent = `${label} · ${elapsed(segment.duration)}`;
  const detail = document.createElement("p");
  detail.textContent = segment.question || "Stopped listening";
  summary.append(heading, detail);

  const audio = document.createElement("audio");
  audio.controls = true;
  audio.preload = "metadata";
  audio.src = url;
  audio.setAttribute("aria-label", label);
  const download = document.createElement("a");
  download.href = url;
  download.download = `trivia-clip-${segment.number}.${suffix}`;
  download.textContent = "Download";
  download.setAttribute("aria-label", `Download ${label.toLowerCase()}`);
  row.append(summary, audio, download);
  const older = [...savedClips.entries()].sort(([a], [b]) => b - a)
    .find(([number]) => number < segment.number);
  ui.clips.insertBefore(row, older?.[1].row ?? null);
  savedClips.set(segment.number, { row, url, size: blob.size });
  clipBytes += blob.size;
  $("clip-count").textContent = `${savedClips.size} saved${lostClips ? " · oldest removed" : ""}`;
  ui.noClips.hidden = true;
  ui.clear.hidden = false;
}

function stopRecognition(segment) {
  clearTimeout(segment.retry);
  segment.retry = null;
  clearTimeout(segment.startup);
  const recognizer = segment.recognition;
  segment.recognition = null;
  if (recognizer) {
    try { recognizer.abort(); } catch { /* Recognition already ended. */ }
  }
}

function closeSegment(session, question = "") {
  const segment = session.segment;
  if (!segment) return;
  session.segment = null;
  segment.question = question;
  segment.duration = performance.now() - segment.startedAt;
  cancelAnimationFrame(segment.frame);
  stopRecognition(segment);
  clearTimeout(segment.recordLimit);
  if (segment.recorder && segment.recorder.state !== "inactive") segment.recorder.stop();
  session.track.enabled = false;
}

async function keepScreenAwake(session) {
  if (!navigator.wakeLock?.request || document.visibilityState !== "visible"
    || state.session !== session || session.wakePending || (session.wakeLock && !session.wakeLock.released)) return;
  session.wakePending = true;
  try {
    const lock = await navigator.wakeLock.request("screen");
    if (state.session !== session || document.visibilityState !== "visible") {
      await lock.release();
      return;
    }
    session.wakeLock = lock;
    lock.addEventListener("release", () => {
      if (session.wakeLock === lock) session.wakeLock = null;
    }, { once: true });
  } catch { /* Optional: device or browser policy may deny the wake lock. */ }
  finally { session.wakePending = false; }
}

function stopListening(detail = "Listening stopped. The microphone is off.") {
  const session = state.session;
  if (!session) return;
  state.session = null;
  if (session.wakeLock) void session.wakeLock.release().catch(() => {});
  closeSegment(session);
  session.input?.disconnect();
  session.stream?.getTracks().forEach((track) => track.stop());
  const lookup = state.lookup;
  state.lookup = null;
  lookup?.abort();
  state.speech?.abort();
  if (state.phase === "thinking" && !state.latest) {
    showAnswer(ui.question.textContent, { text: "Question cancelled." });
  }
  idle(detail);
  ui.start.focus();
}

async function speak(text, spelling = null, aside = "") {
  const playback = new AbortController();
  state.speech = playback;
  const signal = playback.signal;
  try {
    // Queue the opening answer first. Prepare the spelling while the answer plays.
    const first = playVoice(text, signal);
    const next = spelling ? warmSpeech(spelling, signal) : null;
    const played = await first;
    if (spelling && !signal.aborted) {
      ui.status.textContent = "Spelling answer";
      await playVoice(spelling, signal, next);
    }
    if (aside && !signal.aborted) await playVoice(aside, signal);
    return { played, skipped: signal.aborted };
  } catch {
    return { played: false, skipped: signal.aborted };
  } finally {
    if (state.speech === playback) state.speech = null;
  }
}

stopAudio.addEventListener("click", () => state.speech?.abort());

function showAnswer(question, result) {
  $("copy-status").textContent = "";
  $("answer-kind").textContent = !result ? "SEARCHING"
    : result.excerpt ? "SOURCE CONTEXT · NOT VERIFIED"
    : result.kind ?? (result.label === "Calculator" ? "CALCULATED ON THIS DEVICE" : result.label ? "DIRECT MATCH" : "NO VERIFIED ANSWER");
  copy.hidden = !result?.spoken;
  edit.hidden = !result;
  ui.question.textContent = `You asked: ${question.replace(/^You asked: /, "")}`;
  ui.question.hidden = false;
  ui.answer.textContent = result?.text ?? "Looking up the answer…";
  ui.answer.classList.toggle("empty", !result);
  ui.source.hidden = !result?.url;
  if (result?.url) {
    ui.source.href = result.url;
    ui.source.textContent = result.excerpt ? `Read the ${result.label} article ↗` : `Source on ${result.label} ↗`;
  } else {
    ui.source.removeAttribute("href");
  }
  const spelling = spellingFor(result);
  $("answer-spelling").hidden = !spelling;
  $("answer-spelling").textContent = spelling ? "Spelling: " + spelling.shown : "";
  $("answer-detail").hidden = !result?.detail;
  $("answer-detail").textContent = result?.detail ?? "";
  ui.replay.hidden = !result?.spoken;
  spellOnly.hidden = !spelling;
  state.latest = result?.spoken ? { result, spelling } : null;
}

async function respond(question, session = null) {
  if (session) closeSegment(session, question);
  const controller = new AbortController();
  state.lookup = controller;
  const searchTimeout = new AbortController();
  const timeout = setTimeout(() => searchTimeout.abort(), 5400);
  const searchSignal = AbortSignal.any([controller.signal, searchTimeout.signal]);
  phase("thinking", "Finding answer", session ? "The mic is paused while the answer loads." : "Looking up your typed question.");
  showAnswer(question);
  const online = ui.online.checked;
  let result;
  let failed = false;
  try {
    result = await answerQuestion(normalizeQuestion(question), { online, signal: searchSignal, database });
  } catch {
    failed = true;
  } finally {
    clearTimeout(timeout);
  }
  if (state.lookup !== controller) return;
  if (!result && ui.ai.checked && !controller.signal.aborted) {
    ui.detail.textContent = "Trying the on-device AI model. Its answer may be wrong.";
    const aiSignal = AbortSignal.any([controller.signal, AbortSignal.timeout(7000)]);
    const guess = await answerWithLocalAI(question, { signal: aiSignal });
    if (guess) result = { ...guess, kind: "ON-DEVICE AI · UNVERIFIED" };
  }
  result ??= { text: failed ? (searchTimeout.signal.aborted ? "Search timed out. Try repeating the question." : "Search unavailable. Check your connection or try rephrasing.") : online ? "No reliable match. Try repeating the question with the subject or another clue." : "No match in the available offline facts. Enable online lookup for more coverage.", spoken: "No reliable match. Please rephrase." };
  if (state.lookup !== controller) return;
  result = { ...result, spoken: result.spoken ?? result.text };
  if (result.excerpt) {
    result = { ...result, text: `Source context (not a confirmed short answer): ${result.text}`, spoken: `Possible answer context: ${result.spoken}` };
  }
  showAnswer(question, result);
  history.unshift({question, text: result.text, kind: $("answer-kind").textContent});
  if (history.length > 24) history.pop();
  renderHistory();
  if (!readAloud.checked) {
    state.lookup = null;
    if (session) startSegment(session, "Answer on screen. Listening for the next question.");
    else idle("Answer on screen. Automatic audio is off.");
    return;
  }
  phase("speaking", "Reading answer", session ? "The mic stays paused while the answer plays." : "Playing through your device’s selected audio output.");
  const aside = ui.narrator.checked ? narrateAnswer({ ...result, spoken: "" }, narrationCount++).trim() : "";
  const { played, skipped } = await speak(result.spoken, spellAnswers.checked ? state.latest?.spelling?.spoken : null, aside);
  if (session && (played || skipped)) await new Promise(resolve => setTimeout(resolve, 80));
  if (state.lookup !== controller) return;
  state.lookup = null;
  if (session) {
    startSegment(session, played || skipped ? "" : "Listening again. Audio playback failed. Check your device’s voice and audio settings.");
  } else {
    idle(skipped ? "Playback stopped. The answer is on screen." : played ? defaultDetail : "Audio playback failed. The answer is on screen.");
  }
}

function watchWave(session, segment) {
  const analyser = session.analyser;
  const samples = analyser && new Float32Array(analyser.fftSize);
  let lastDraw = -Infinity;
  function frame(now) {
    if (session.segment !== segment) return;
    if (now - lastDraw >= 75) {
      ui.timer.textContent = elapsed(now - segment.startedAt);
      if (analyser) {
        analyser.getFloatTimeDomainData(samples);
        const energy = samples.reduce((total, sample) => total + sample * sample, 0);
        const volume = Math.min(1, Math.sqrt(energy / samples.length) * 9);
        bars.forEach((bar, index) => {
          const shimmer = 0.75 + Math.sin(index * 1.4 + now * 0.006) * 0.25;
          const height = 0.045 + (shape[index] / 100) * volume * shimmer;
          bar.style.setProperty("--level", height);
        });
      }
      lastDraw = now;
    }
    segment.frame = requestAnimationFrame(frame);
  }
  segment.frame = requestAnimationFrame(frame);
}

function recognize(session, segment) {
  clearTimeout(segment.retry);
  segment.retry = null;
  const recognizer = new Recognition();
  const current = () => session.segment === segment && segment.recognition === recognizer;
  segment.recognition = recognizer;
  const startedAt = performance.now();
  recognizer.lang = locale;
  recognizer.continuous = true;
  recognizer.interimResults = false;
  recognizer.maxAlternatives = 3;
  if ("processLocally" in recognizer) recognizer.processLocally = session.local;

  function reconnect(interrupted = false) {
    if (!current()) return;
    const brief = performance.now() - startedAt < 1500;
    segment.retryCount = interrupted || brief ? Math.min(segment.retryCount + 1, 6) : 0;
    stopRecognition(segment);
    if (interrupted || segment.retryCount > 1) {
      ui.status.textContent = "Reconnecting";
      ui.detail.textContent = segment.retryCount >= 4 && !session.local
        ? "Still retrying. If it keeps dropping, try on-device recognition in Chrome."
        : "Retrying question detection…";
    }
    const delay = segment.retryCount ? Math.min(4800, 150 * 2 ** (segment.retryCount - 1)) : 65;
    segment.retry = setTimeout(() => {
      if (session.segment === segment) recognize(session, segment);
    }, delay);
  }

  recognizer.onstart = () => {
    if (!current()) return;
    clearTimeout(segment.startup);
    if (ui.status.textContent !== "Listening") {
      ui.status.textContent = "Listening";
      ui.detail.textContent = segment.detail;
    }
  };
  recognizer.onresult = (event) => {
    if (!current()) return;
    segment.retryCount = 0;
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (!result.isFinal) continue;
      const transcript = result[0]?.transcript;
      if (heardReplay(transcript)) {
        if (state.latest) {
          void replayLatest();
          return;
        }
        continue;
      }
      const now = performance.now();
      const pending = segment.pending;
      const alternatives = Array.from(result).slice(0, 3);
      const match = resolveTranscript(alternatives, pending && now - pending.updatedAt < 5200 ? pending.text : "");
      if (match?.question) {
        void respond(match.question, session);
        return;
      }
      segment.pending = match?.fragment ? { text: match.fragment, updatedAt: now } : null;
    }
  };
  recognizer.onerror = (event) => {
    if (!current()) return;
    if (event.error === "no-speech" || event.error === "aborted") {
      reconnect();
      return;
    }
    if (event.error === "network" || (event.error === "audio-capture" && session.track.readyState === "live")) {
      reconnect(true);
      return;
    }
    const messages = {
      "not-allowed": "Speech recognition was blocked. Allow microphone access in your browser.",
      "service-not-allowed": "Your browser’s speech service is unavailable. Try Chrome or on-device recognition.",
      "audio-capture": "The browser couldn’t access your microphone. Check your input device.",
      "language-not-supported": "This browser couldn’t start English speech recognition.",
    };
    stopListening(messages[event.error] ?? "Speech recognition stopped. Start listening to try again.");
  };
  recognizer.onend = () => reconnect();
  segment.startup = setTimeout(() => reconnect(true), 5500);
  try {
    if (session.useTrack) recognizer.start(session.track);
    else recognizer.start();
  } catch (error) {
    if (session.useTrack && ["TypeError", "NotSupportedError"].includes(error.name)) {
      if (session.deviceId) {
        stopListening("This browser couldn’t use the selected microphone for speech recognition. Try current desktop Chrome.");
      } else {
        session.useTrack = false;
        reconnect(true);
      }
    } else if (["InvalidStateError", "AbortError", "NetworkError"].includes(error.name)) {
      reconnect(true);
    } else {
      stopListening("Speech recognition couldn’t start. Check browser support and microphone access.");
    }
  }
}

function startSegment(session, detail = "") {
  try {
    session.track.enabled = true;
    const recorder = session.record ? new MediaRecorder(session.stream, { audioBitsPerSecond: 32000 }) : null;
    const segment = {
      recorder, number: recorder ? ++clipNumber : 0, chunks: [], startedAt: performance.now(), duration: 0, retryCount: 0,
      detail: detail || (recorder ? "Recording clips and checking for questions." : "Checking for questions. Audio clips aren’t being saved."),
    };
    session.segment = segment;
    if (recorder) {
      segment.recordLimit = setTimeout(() => stopListening("Clip limit reached. Download your clip before recording again."), maxClipMs);
      recorder.ondataavailable = ({ data }) => {
        if (data.size) segment.chunks.push(data);
      };
      recorder.onstop = () => addClip(segment);
      recorder.onerror = () => {
        if (session.segment === segment) stopListening("Audio recording failed. Check your microphone and try again.");
      };
      recorder.start(1000);
    }
    ui.timer.textContent = "0:00";
    phase("listening", "Starting detection", "Starting speech recognition…");
    watchWave(session, segment);
    recognize(session, segment);
  } catch {
    stopListening("Audio recording couldn’t start. Check your microphone and try again.");
  }
}

async function prepareLocalVoice(session) {
  if (!Recognition.available || !Recognition.install || !("processLocally" in Recognition.prototype)) {
    throw new Error("On-device speech recognition needs a supported version of Chrome.");
  }
  const options = { langs: [locale], processLocally: true };
  const availability = await Recognition.available(options);
  if (state.session !== session) return;
  if (availability === "available") return;
  if (availability === "unavailable") throw new Error("Chrome doesn’t have an on-device English speech pack here.");
  ui.detail.textContent = "Preparing Chrome’s on-device English speech pack.";
  if (!await Recognition.install(options)) throw new Error("Chrome couldn’t install the English speech pack.");
}

async function startListening() {
  if (state.phase !== "idle") return;
  if (!Recognition || !mediaDevices?.getUserMedia || (recording.checked && !window.MediaRecorder)) {
    idle("Microphone listening requires Chrome on a secure page. You can still type questions below.");
    return;
  }
  const deviceId = trackInputAvailable ? ui.microphone.value : "";
  const session = { record: recording.checked, local: ui.local.checked, deviceId, useTrack: trackInputAvailable, context: unlockAudio() };
  state.session = session;
  phase("starting", "Starting", "Allow microphone access when your browser asks.");
  ui.stop.focus();
  try {
    if (session.local) await prepareLocalVoice(session);
    if (state.session !== session) return;
    ui.detail.textContent = "Allow microphone access when your browser asks.";
    const audio = { echoCancellation: true, noiseSuppression: true, autoGainControl: true };
    if (session.deviceId) audio.deviceId = { exact: session.deviceId };
    const stream = await mediaDevices.getUserMedia({ audio });
    if (state.session !== session) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    session.stream = stream;
    session.track = stream.getAudioTracks()[0];
    if (trackInputAvailable) void refreshMicrophones().catch(() => {});
    session.track.addEventListener("ended", () => {
      if (state.session === session) stopListening("The microphone disconnected. Reconnect it or choose another input.");
    });
    if (session.context) {
      try {
        session.analyser = session.context.createAnalyser();
        session.analyser.fftSize = 256;
        session.input = session.context.createMediaStreamSource(stream);
        session.input.connect(session.analyser);
      } catch {
        session.analyser = null;
      }
    }
    startSegment(session);
    if (state.session === session) void keepScreenAwake(session);
  } catch (error) {
    if (state.session !== session) return;
    if (error.name === "NotAllowedError") {
      stopListening("Microphone access was denied. Allow it in your browser and try again.");
    } else if (error.name === "NotFoundError" || error.name === "OverconstrainedError") {
      stopListening(session.deviceId
        ? "The selected microphone is unavailable. Reconnect it or choose another input."
        : "No microphone was found. Connect or enable one, then try again.");
    } else {
      stopListening(session.stream || !session.local ? "The microphone couldn’t start. Check your input device." : error.message);
    }
  }
}

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && state.session?.stream) void keepScreenAwake(state.session);
});
ui.start.addEventListener("click", startListening);
ui.stop.addEventListener("click", () => stopListening());
window.addEventListener("online", () => {
  const session = state.session;
  if (session?.segment?.retry) recognize(session, session.segment);
});
ui.micInput.hidden = !trackInputAvailable;
if (trackInputAvailable) {
  ui.findMics.addEventListener("click", findMicrophones);
  const updateDevices = () => { void refreshMicrophones().catch(() => {}); };
  mediaDevices.addEventListener("devicechange", updateDevices);
  updateDevices();
}
ui.test.addEventListener("click", async () => {
  unlockAudio();
  phase("speaking", "Testing audio", "Listen for the test message in your earbuds.");
  const { played, skipped } = await speak("Trivia Listener audio test.");
  idle(skipped ? "Audio test stopped." : played ? "Test complete. Start listening when you’re ready." : "The test didn’t play. Check your device’s voice and audio settings.");
  ui.test.focus();
});
ui.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const typed = ui.typed.value.trim();
  if (state.phase === "idle" && typed) {
    unlockAudio();
    void respond(typed);
  }
});
async function replayLatest(onlySpelling = false) {
  if (!state.latest || !["idle", "listening"].includes(state.phase)) return;
  const { result, spelling } = state.latest;
  if (onlySpelling && !spelling) return;
  const session = state.session;
  if (session) closeSegment(session);
  unlockAudio();
  phase("speaking", onlySpelling ? "Spelling answer" : "Replaying answer",
    session ? "The mic is paused for playback. Listening resumes when audio stops." : "Playing through your selected audio output.");
  const { played, skipped } = await speak(
    onlySpelling ? spelling.spoken : result.spoken,
    !onlySpelling && spellAnswers.checked ? spelling?.spoken : null,
  );
  if (session) {
    if (state.session !== session) return;
    if (played || skipped) await new Promise(resolve => setTimeout(resolve, 80));
    if (state.session === session) startSegment(session, "Listening again.");
  } else {
    idle(skipped ? "Playback stopped." : played ? defaultDetail : "Audio playback failed. The answer is on screen.");
  }
}

ui.replay.addEventListener("click", () => void replayLatest());
spellOnly.addEventListener("click", () => void replayLatest(true));
ui.clear.addEventListener("click", () => {
  for (const { url, row } of savedClips.values()) {
    row.querySelector("audio").pause();
    URL.revokeObjectURL(url);
  }
  savedClips.clear();
  clipBytes = 0;
  lostClips = 0;
  $("clip-count").textContent = "0 clips";
  ui.clips.replaceChildren();
  ui.clear.hidden = true;
  ui.noClips.hidden = false;
});

idle();
prepareVoice();
localAIAvailability().then((availability) => {
  ui.ai.disabled = availability !== "available";
  ui.aiStatus.textContent = availability === "available"
    ? "Optional local AI is ready. It uses question text only and may give incorrect answers. It does not verify sources."
    : availability === "downloadable" || availability === "downloading"
      ? "This browser model is not installed or ready. No automatic download is started. Normal fact lookup still works."
      : "On-device AI is not supported on this browser or device. Normal fact lookup still works.";
});
const formatCount = new Intl.NumberFormat("en-US");
let snapshotAttempt = 0;
const expandedButton = $("load-expanded");
let expandedCatalog = null;
fetch(new URL("./data/expanded/catalog.json", document.baseURI),{credentials:"same-origin"})
  .then(r=>r.ok&&r.headers.get("content-type")?.includes("application/json")?r.json():null)
  .then(m=>{
    if(!Number.isSafeInteger(m?.topics)||m.topics<=100000||!Number.isSafeInteger(m.compressedBytes))return;
    expandedCatalog=m;
    expandedButton.textContent=`Load expanded encyclopedia (${formatCount.format(m.topics)} topics · ${Math.ceil(m.compressedBytes/1e6)} MB)`;
    if(!ui.loadSnapshot.disabled) expandedButton.hidden=false;
  }).catch(()=>{});
function showDatabase(info) {
  ui.knowledgeStatus.textContent = info.mode === "browser"
    ? `Full SQLite knowledge loaded on this device. ${info.edition === "expanded" ? "Expanded encyclopedia is active." : "Standard encyclopedia is active."}`
    : "Full server knowledge database connected.";
  ui.knowledgeCount.textContent = `${formatCount.format(info.topics)} topics and ${formatCount.format(info.facts)} facts`;
  ui.knowledge.hidden = false;
  const download=ui.knowledge.querySelector("a");
  download.hidden=info.edition==="expanded";
  download.href = info.mode === "browser" ? "data/knowledge.sqlite.gz" : "knowledge.sqlite";
  $("knowledge-attribution").hidden=false;
  ui.knowledge.querySelector("a").textContent = info.mode === "browser" ? "Download compressed knowledge database" : "Download knowledge database";
  ui.loadSnapshot.hidden = true;
  ui.closeSnapshot.hidden = info.mode !== "browser";
  expandedButton.disabled=false;
  expandedButton.hidden=!expandedCatalog||info.edition==="expanded";
}
function basicMode(message = "Built-in facts and optional web lookup are available. Load the full database to search locally.") {
  ui.knowledgeStatus.textContent = message;
  ui.knowledge.hidden = true;
  ui.loadSnapshot.hidden = false;
  ui.loadSnapshot.disabled = false;
  ui.closeSnapshot.hidden = true;
  expandedButton.disabled = false;
  expandedButton.hidden = !expandedCatalog;
}
database.info.then(info => info ? showDatabase(info) : basicMode());
async function loadEncyclopedia(edition) {
  const attempt = ++snapshotAttempt;
  browserDatabase.close();
  ui.loadSnapshot.disabled = true;
  expandedButton.disabled=true;
  ui.closeSnapshot.hidden = false;
  ui.knowledge.hidden = true;
  ui.knowledgeStatus.textContent = edition==="expanded"
    ? "Downloading the expanded encyclopedia. Keep this tab open; you can still ask questions."
    : "Downloading the standard encyclopedia. You can still ask questions.";
  const info = await browserDatabase.open(edition);
  if (attempt !== snapshotAttempt) return;
  if (info) showDatabase(info);
  else basicMode("The encyclopedia couldn’t open. Try the standard edition or check your connection and device memory.");
}
ui.loadSnapshot.addEventListener("click",()=>void loadEncyclopedia("standard"));
expandedButton.addEventListener("click",()=>void loadEncyclopedia("expanded"));
ui.closeSnapshot.addEventListener("click", () => {
  snapshotAttempt++;
  browserDatabase.close();
  basicMode("Database unloaded. Built-in and web answers are still available.");
});
window.addEventListener("pagehide", event => { if (state.session) stopListening(); if (!event.persisted) browserDatabase.close(); });
