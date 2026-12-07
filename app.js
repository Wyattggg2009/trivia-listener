import { answerQuestion } from "./facts.js";
import { detectQuestion, normalizeQuestion } from "./speech.js";

const $ = (id) => document.getElementById(id);
const ui = {
  listener: document.querySelector(".listener"), start: $("start"), stop: $("stop"),
  status: $("mic-status"), detail: $("status-detail"), timer: $("timer"),
  wave: $("waveform"), test: $("test-audio"), replay: $("replay"),
  question: $("question"), answer: $("answer"), source: $("source"),
  form: $("ask-form"), ask: $("ask"), typed: $("typed-question"),
  clips: $("clips"), noClips: $("no-clips"), clear: $("clear"),
  local: $("local-voice"), online: $("online"),
};
const Recognition = window.SpeechRecognition ?? window.webkitSpeechRecognition;
const audioAvailable = Boolean(window.speechSynthesis && window.SpeechSynthesisUtterance);
const defaultDetail = "Connect your earbuds and select them as your audio output.";
const locale = "en-US";
const state = { phase: "idle", session: null, lookup: null, speech: null, latest: null };
const savedClips = new Map();
let clipNumber = 0;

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
  ui.test.disabled = busy || !audioAvailable;
  ui.replay.disabled = busy || !audioAvailable;
  ui.local.disabled = busy;
  ui.typed.disabled = busy;
  ui.ask.disabled = busy;
  if (name !== "listening") {
    bars.forEach((bar, index) => bar.style.setProperty("--level", shape[index] / 100));
  }
}

function idle(detail = defaultDetail) {
  phase("idle", "Mic off", detail);
}

function elapsed(ms) {
  const wholeSeconds = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(wholeSeconds / 60);
  return `${minutes}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

function addClip(segment) {
  const blob = new Blob(segment.chunks, { type: segment.recorder.mimeType || segment.chunks[0]?.type });
  if (!blob.size) return;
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
  savedClips.set(segment.number, { row, url });
  ui.noClips.hidden = true;
  ui.clear.hidden = false;
}

function closeSegment(session, question = "") {
  const segment = session.segment;
  if (!segment) return;
  session.segment = null;
  segment.question = question;
  segment.duration = performance.now() - segment.startedAt;
  clearTimeout(segment.retry);
  cancelAnimationFrame(segment.frame);
  if (segment.recognition) {
    try { segment.recognition.abort(); } catch { /* The browser already ended recognition. */ }
  }
  if (segment.recorder.state !== "inactive") segment.recorder.stop();
  session.track.enabled = false;
}

function stopListening(detail = "Listening stopped. Your clips are below.") {
  const session = state.session;
  if (!session) return;
  state.session = null;
  closeSegment(session);
  session.stream?.getTracks().forEach((track) => track.stop());
  if (session.context && session.context.state !== "closed") session.context.close().catch(() => {});
  const lookup = state.lookup;
  state.lookup = null;
  lookup?.abort();
  state.speech?.cancel();
  if (state.phase === "thinking" && !state.latest) {
    showAnswer(ui.question.textContent, { text: "Question cancelled." });
  }
  idle(detail);
  ui.start.focus();
}

function speak(text) {
  if (!audioAvailable) return Promise.resolve(false);
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = locale;
    const voices = speechSynthesis.getVoices();
    const localVoice = voices.find((voice) => voice.localService && voice.lang.replace("_", "-") === locale)
      ?? voices.find((voice) => voice.localService && voice.lang.toLowerCase().startsWith("en"));
    if (localVoice) utterance.voice = localVoice;
    const operation = { cancel: () => finish(false, true) };
    const timeout = setTimeout(operation.cancel, Math.min(33000, Math.max(10500, text.length * 93)));
    function finish(success, cancelPlayback = false) {
      if (state.speech !== operation) return;
      state.speech = null;
      clearTimeout(timeout);
      if (cancelPlayback) speechSynthesis.cancel();
      resolve(success);
    }
    utterance.onend = () => finish(true);
    utterance.onerror = () => finish(false);
    state.speech = operation;
    try { speechSynthesis.speak(utterance); } catch { finish(false); }
  });
}

function showAnswer(question, result) {
  ui.question.textContent = question;
  ui.question.hidden = false;
  ui.answer.textContent = result?.text ?? "Looking up the answer…";
  ui.answer.classList.toggle("empty", !result);
  ui.source.hidden = !result?.url;
  if (result?.url) {
    ui.source.href = result.url;
    ui.source.textContent = result.excerpt ? "Read the Wikipedia article ↗" : `Source on ${result.label} ↗`;
  } else {
    ui.source.removeAttribute("href");
  }
  ui.replay.hidden = !result?.spoken;
  state.latest = result?.spoken ?? null;
}

async function respond(question, session = null) {
  if (session) closeSegment(session, question);
  const controller = new AbortController();
  state.lookup = controller;
  const timeout = setTimeout(() => controller.abort(), 9000);
  phase("thinking", "Finding answer", session ? "The mic is paused while the answer loads." : "Looking up your typed question.");
  showAnswer(question);
  const online = ui.online.checked;
  let result;
  try {
    result = await answerQuestion(normalizeQuestion(question), { online, signal: controller.signal });
    result ??= { text: online ? "I couldn’t find a reliable answer." : "I couldn’t find that in the offline answers." };
  } catch {
    result = { text: controller.signal.aborted ? "The lookup timed out." : "The online lookup is unavailable." };
  } finally {
    clearTimeout(timeout);
  }
  if (state.lookup !== controller) return;
  result.spoken ??= result.excerpt ? `I found this on Wikipedia. ${result.text}` : result.text;
  showAnswer(question, result);
  phase("speaking", "Reading answer", session ? "The mic stays paused while the answer plays." : "Playing through your device’s selected audio output.");
  const played = await speak(result.spoken);
  if (session) await new Promise((resolve) => setTimeout(resolve, 200));
  if (state.lookup !== controller) return;
  state.lookup = null;
  if (session) {
    startSegment(session, played ? "" : "Listening again. Audio playback failed. Check your device’s voice and audio settings.");
  } else {
    idle(played ? defaultDetail : "Audio playback failed. The answer is on screen.");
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
  const recognizer = new Recognition();
  const current = () => session.segment === segment && segment.recognition === recognizer;
  segment.recognition = recognizer;
  recognizer.lang = locale;
  recognizer.continuous = true;
  recognizer.interimResults = false;
  if ("processLocally" in recognizer) recognizer.processLocally = session.local;

  recognizer.onstart = () => {
    if (!current()) return;
    segment.recognitionStarted = performance.now();
  };
  recognizer.onresult = (event) => {
    if (!current()) return;
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (!result.isFinal) continue;
      const question = detectQuestion(result[0].transcript);
      if (!question) continue;
      void respond(question, session);
      return;
    }
  };
  recognizer.onerror = (event) => {
    if (!current() || event.error === "no-speech" || event.error === "aborted") return;
    const messages = {
      "not-allowed": "Speech recognition was blocked. Allow microphone access in your browser.",
      "service-not-allowed": "Your browser’s speech service is unavailable. Try Chrome or on-device recognition.",
      "network": "The speech service could not connect. Try again or switch to on-device recognition.",
      "audio-capture": "The browser couldn’t access your microphone. Check your input device.",
      "language-not-supported": "This browser couldn’t start English speech recognition.",
    };
    stopListening(messages[event.error] ?? "Speech recognition stopped. Start listening to try again.");
  };
  recognizer.onend = () => {
    if (!current()) return;
    const fast = performance.now() - segment.recognitionStarted < 1500;
    segment.fastEnds = fast ? segment.fastEnds + 1 : 0;
    if (segment.fastEnds > 3) {
      stopListening("The speech service stopped repeatedly. Try Chrome or switch recognition mode.");
      return;
    }
    segment.recognition = null;
    segment.retry = setTimeout(() => {
      if (session.segment === segment) recognize(session, segment);
    }, 350);
  };
  segment.recognitionStarted = performance.now();
  try {
    recognizer.start(session.track);
  } catch {
    try {
      recognizer.start();
    } catch {
      stopListening("Speech recognition couldn’t start. Check browser support and microphone access.");
    }
  }
}

function startSegment(session, detail = "") {
  try {
    session.track.enabled = true;
    const recorder = new MediaRecorder(session.stream, { audioBitsPerSecond: 32000 });
    const segment = {
      recorder, number: ++clipNumber, chunks: [], startedAt: performance.now(), duration: 0, fastEnds: 0,
    };
    session.segment = segment;
    recorder.ondataavailable = ({ data }) => {
      if (data.size) segment.chunks.push(data);
    };
    recorder.onstop = () => addClip(segment);
    recorder.onerror = () => {
      if (session.segment === segment) stopListening("Audio recording failed. Check your microphone and try again.");
    };
    recorder.start(1000);
    ui.timer.textContent = "0:00";
    phase("listening", "Listening", detail || "Recording now. A spoken trivia question ends this clip.");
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
  if (!Recognition || !navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    idle("Microphone listening requires Chrome on a secure page. You can still type questions below.");
    return;
  }
  const session = { local: ui.local.checked };
  state.session = session;
  phase("starting", "Starting", "Allow microphone access when your browser asks.");
  ui.stop.focus();
  const AudioContext = window.AudioContext ?? window.webkitAudioContext;
  if (AudioContext) {
    try {
      session.context = new AudioContext();
      session.context.resume().catch(() => {});
    } catch { /* The microphone can work without a waveform. */ }
  }
  try {
    if (session.local) await prepareLocalVoice(session);
    if (state.session !== session) return;
    ui.detail.textContent = "Allow microphone access when your browser asks.";
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true },
    });
    if (state.session !== session) {
      stream.getTracks().forEach((track) => track.stop());
      return;
    }
    session.stream = stream;
    session.track = stream.getAudioTracks()[0];
    session.track.addEventListener("ended", () => {
      if (state.session === session) stopListening("The microphone disconnected. Reconnect it and start listening again.");
    });
    if (session.context) {
      try {
        session.analyser = session.context.createAnalyser();
        session.analyser.fftSize = 256;
        session.context.createMediaStreamSource(stream).connect(session.analyser);
      } catch {
        session.analyser = null;
      }
    }
    startSegment(session);
  } catch (error) {
    if (state.session !== session) return;
    if (error.name === "NotAllowedError") {
      stopListening("Microphone access was denied. Allow it in your browser and try again.");
    } else if (error.name === "NotFoundError") {
      stopListening("No microphone was found. Connect or enable one, then try again.");
    } else {
      stopListening(session.stream || !session.local ? "The microphone couldn’t start. Check your input device." : error.message);
    }
  }
}

ui.start.addEventListener("click", startListening);
ui.stop.addEventListener("click", () => stopListening());
ui.test.addEventListener("click", async () => {
  phase("speaking", "Testing audio", "Listen for the test message in your earbuds.");
  const played = await speak("Trivia Listener audio test. You’re ready to listen.");
  idle(played ? "Test complete. Start listening when you’re ready." : "The test didn’t play. Check your device’s voice and audio settings.");
  ui.test.focus();
});
ui.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const typed = ui.typed.value.trim();
  if (state.phase === "idle" && typed) void respond(typed);
});
ui.replay.addEventListener("click", async () => {
  if (!state.latest || state.phase !== "idle") return;
  phase("speaking", "Reading answer", "Playing through your device’s selected audio output.");
  const played = await speak(state.latest);
  idle(played ? defaultDetail : "Audio playback failed. Check your device’s voice and audio settings.");
  ui.replay.focus();
});
ui.clear.addEventListener("click", () => {
  for (const { url, row } of savedClips.values()) {
    row.querySelector("audio").pause();
    URL.revokeObjectURL(url);
  }
  savedClips.clear();
  ui.clips.replaceChildren();
  ui.clear.hidden = true;
  ui.noClips.hidden = false;
});

idle();
