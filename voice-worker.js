import createPico from "./vendor/pico/svoxpico.js";

const rate = 16000;
const idle = 200;
const busy = 201;
const softReset = 0x10;

async function voiceAsset(name) {
  const file = await fetch(new URL(`./vendor/pico/${name}.gz`, import.meta.url));
  if (!file.ok) throw new Error("English voice data could not be loaded");
  const bytes = new Uint8Array(await file.arrayBuffer());
  // Some static servers send these assets with Content-Encoding and the browser unpacks them.
  if (bytes[0] !== 0x1f || bytes[1] !== 0x8b) return bytes;
  const unpacked = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(unpacked).arrayBuffer());
}

async function loadVoice() {
  const voiceFiles = ["en-US_ta.bin", "en-US_lh0_sg.bin"];
  const [pico, ...resources] = await Promise.all([
    voiceAsset("svoxpico.wasm").then((wasmBinary) => createPico({ wasmBinary })),
    ...voiceFiles.map(voiceAsset),
  ]);

  const encoder = new TextEncoder();
  function allocate(size) {
    const pointer = pico._malloc(size);
    if (!pointer) throw new Error("Pico could not allocate memory");
    return pointer;
  }
  function writeString(text) {
    const bytes = encoder.encode(`${text}\0`);
    const pointer = allocate(bytes.length);
    pico.HEAPU8.set(bytes, pointer);
    return { pointer, length: bytes.length };
  }
  function check(status) {
    if (status < 0) throw new Error(`Pico synthesis failed (${status})`);
  }

  const memorySize = 2500000;
  const memory = allocate(memorySize);
  const pointer = allocate(4);
  check(pico._pico_initialize(memory, memorySize, pointer));
  const system = pico.HEAP32[pointer / 4];
  const voice = writeString("Trivia").pointer;
  check(pico._pico_createVoiceDefinition(system, voice));
  const resourceName = allocate(32);
  for (let index = 0; index < voiceFiles.length; index += 1) {
    const path = `/${voiceFiles[index]}`;
    pico.FS.writeFile(path, resources[index]);
    const name = writeString(path).pointer;
    check(pico._pico_loadResource(system, name, pointer));
    check(pico._pico_getResourceName(system, pico.HEAP32[pointer / 4], resourceName));
    check(pico._pico_addResourceToVoiceDefinition(system, voice, resourceName));
    pico._free(name);
    pico.FS.unlink(path);
  }
  check(pico._pico_newEngine(system, voice, pointer));
  const engine = pico.HEAP32[pointer / 4];
  pico._free(resourceName);
  pico._free(voice);
  pico._free(pointer);

  const blockSize = 16384;
  const block = allocate(blockSize);
  const count = allocate(2);
  const type = allocate(2);

  return (text) => {
    const safeText = text.replace(/[<>&\u0000-\u001f]/g, " ").trim().slice(0, 320);
    if (!safeText) throw new Error("There is no text to read");
    const input = writeString(`<speed level="132">${safeText}</speed>`);
    const blocks = [];
    let totalSamples = 0;
    try {
      check(pico._pico_resetEngine(engine, softReset));
      for (let offset = 0; offset < input.length;) {
        check(pico._pico_putTextUtf8(engine, input.pointer + offset, input.length - offset, count));
        const written = pico.HEAP16[count / 2];
        if (written <= 0) throw new Error("Pico was unable to accept speech text");
        offset += written;
        for (let status = busy; status === busy;) {
          status = pico._pico_getData(engine, block, blockSize, count, type);
          if (status !== idle && status !== busy) throw new Error(`Pico could not generate audio (${status})`);
          const samples = pico.HEAP16[count / 2] / 2;
          if (samples > 0) {
            blocks.push(pico.HEAP16.slice(block / 2, block / 2 + samples));
            totalSamples += samples;
          }
          if (totalSamples > rate * 30) throw new Error("Synthesized speech is too long");
        }
      }

      const output = new Int16Array(totalSamples);
      let offset = 0;
      for (const samples of blocks) {
        output.set(samples, offset);
        offset += samples.length;
      }
      const first = output.findIndex((sample) => Math.abs(sample) > 120);
      if (first < 0) throw new Error("Synthesized speech was silent");
      const last = output.findLastIndex((sample) => Math.abs(sample) > 120);
      return output.slice(Math.max(0, first - 320), last + 560);
    } finally {
      pico._free(input.pointer);
    }
  };
}

const warmVoice = loadVoice();
warmVoice.catch(() => { /* A request reports initialization failures to the player. */ });

self.onmessage = async ({ data: { id, text } }) => {
  try {
    const synthesize = await warmVoice;
    const samples = synthesize(text);
    self.postMessage({ id, samples, rate }, [samples.buffer]);
  } catch (error) {
    self.postMessage({ id, error: error.message });
  }
};
