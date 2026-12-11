const AudioContext = window.AudioContext ?? window.webkitAudioContext;
const nativeSpeech = window.speechSynthesis && window.SpeechSynthesisUtterance;
const localSpeech = Boolean(AudioContext && window.Worker && window.WebAssembly && window.DecompressionStream);
export const audioAvailable = Boolean(localSpeech || nativeSpeech);

let context;
let worker;
let nextRequest = 0;
const cache = new Map();
function remember(text, audio) {
  if (!audio || audio.samples.length > 520000) return audio;
  if (cache.size >= 8 && !cache.has(text)) cache.delete(cache.keys().next().value);
  cache.set(text, audio);
  return audio;
}

export function prepareVoice() {
  if (!localSpeech || worker) return;
  try {
    const voiceWorker = new Worker(new URL("./voice-worker.js", import.meta.url), { type: "module" });
    voiceWorker.addEventListener("error", () => {
      if (worker === voiceWorker) {
        voiceWorker.terminate();
        worker = null;
      }
    }, { once: true });
    worker = voiceWorker;
  } catch { /* Native speech remains available if the bundled voice could not start. */ }
}

export function unlockAudio() {
  if (!AudioContext) return;
  try {
    context ??= new AudioContext();
    if (context.state !== "running") void context.resume().catch(() => {});
    return context;
  } catch { /* Native speech can work without a Web Audio context. */ }
}

function synthesize(text, signal) {
  if (signal.aborted) return Promise.resolve(null);
  if (cache.has(text)) return Promise.resolve(cache.get(text));
  prepareVoice();
  if (!worker || signal.aborted) return Promise.resolve(null);
  const voiceWorker = worker;
  const id = ++nextRequest;
  return new Promise((resolve) => {
    const timeout = setTimeout(() => finish(null), 2300);
    function finish(result) {
      clearTimeout(timeout);
      voiceWorker.removeEventListener("message", receive);
      voiceWorker.removeEventListener("error", failed);
      signal.removeEventListener("abort", cancelled);
      resolve(result);
    }
    function receive({ data }) {
      if (data.id === id) finish(data.samples?.length ? remember(text, data) : null);
    }
    function failed() {
      finish(null);
    }
    function cancelled() { finish(null); }
    voiceWorker.addEventListener("message", receive);
    voiceWorker.addEventListener("error", failed);
    signal.addEventListener("abort", cancelled, { once: true });
    try { voiceWorker.postMessage({ id, text }); } catch { failed(); }
  });
}

function playSamples({ samples, rate }, signal) {
  if (context?.state !== "running" || signal.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const player = context.createBufferSource();
    const buffer = context.createBuffer(1, samples.length, rate);
    const channel = buffer.getChannelData(0);
    for (let index = 0; index < channel.length; index += 1) channel[index] = samples[index] / 32768 * 0.8;
    player.buffer = buffer;
    player.connect(context.destination);
    const timeout = setTimeout(cancel, buffer.duration * 1000 + 550);
    function finish(played) {
      clearTimeout(timeout);
      player.onended = null;
      player.disconnect();
      signal.removeEventListener("abort", cancel);
      resolve(played);
    }
    function cancel() {
      finish(false);
      try { player.stop(); } catch { /* Playback already ended. */ }
    }
    player.onended = () => finish(true);
    signal.addEventListener("abort", cancel, { once: true });
    try { player.start(); } catch { cancel(); }
  });
}

function playNative(text, signal) {
  if (!nativeSpeech || signal.aborted) return Promise.resolve(false);
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 1.32;
    const voice = speechSynthesis.getVoices()
      .find(({ localService, lang }) => localService && lang.toLowerCase().startsWith("en"));
    if (voice) utterance.voice = voice;
    let began = false;
    const startTimeout = setTimeout(cancel, 650);
    const endTimeout = setTimeout(cancel, Math.min(26000, 2000 + text.length * (/^Spelled:/.test(text) ? 125 : 70)));
    function finish(played) {
      clearTimeout(startTimeout);
      clearTimeout(endTimeout);
      utterance.onstart = utterance.onend = utterance.onerror = null;
      signal.removeEventListener("abort", cancel);
      resolve(played);
    }
    function cancel() {
      finish(false);
      speechSynthesis.cancel();
    }
    utterance.onstart = () => {
      began = true;
      clearTimeout(startTimeout);
    };
    utterance.onend = () => finish(began);
    utterance.onerror = () => finish(false);
    signal.addEventListener("abort", cancel, { once: true });
    try { speechSynthesis.speak(utterance); } catch { finish(false); }
  });
}

export function warmSpeech(text, signal) {
  return context ? synthesize(text, signal) : Promise.resolve(null);
}

export async function playVoice(text, signal, prepared) {
  if (context && !signal.aborted) {
    if (context.state !== "running") void context.resume().catch(() => {});
    const audio = await (prepared ?? synthesize(text, signal));
    if (audio && !signal.aborted) {
      try {
        if (await playSamples(audio, signal)) return true;
      } catch { /* Try the system voice if the audio device failed. */ }
    }
  }
  return playNative(text, signal);
}
