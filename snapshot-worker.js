import { lookupSnapshot } from "./snapshot-lookup.js";

const MAX_BYTES = 180 * 1024 * 1024;
let db;
async function downloadSnapshot(url) {
  const response = await fetch(url, { credentials: "same-origin" });
  if (!response.ok || !response.body) throw new Error("Snapshot download failed");
  // Some hosts transparently decompress gzip, so inspect the first bytes.
  const reader = response.body.getReader();
  const first = await reader.read();
  if (first.done) throw new Error("Empty snapshot");
  const stream = new ReadableStream({
    start(controller) { controller.enqueue(first.value); },
    async pull(controller) {
      const next = await reader.read();
      if (next.done) controller.close(); else controller.enqueue(next.value);
    },
    cancel() { return reader.cancel(); }
  });
  const gzip = first.value[0] === 31 && first.value[1] === 139;
  const output = gzip ? stream.pipeThrough(new DecompressionStream("gzip")) : stream;
  const chunks = [];
  let size = 0;
  const decoded = output.getReader();
  try {
    while (true) {
      const {value,done} = await decoded.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw new Error("Snapshot exceeds browser memory safety limit");
      chunks.push(value);
    }
  } finally { await decoded.cancel().catch(()=>{}); }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.byteLength; }
  if (new TextDecoder().decode(bytes.subarray(0,16)) !== "SQLite format 3\0") throw new Error("Invalid SQLite snapshot");
  return bytes;
}
async function expandedSnapshot() {
  const base = new URL("./data/expanded/", import.meta.url);
  const response=await fetch(new URL("catalog.json",base),{credentials:"same-origin"});
  if(!response.ok) throw Error("Expanded catalog unavailable");
  const manifest=await response.json();
  if(!Number.isSafeInteger(manifest.rawBytes)||manifest.rawBytes<4096||manifest.rawBytes>MAX_BYTES
     ||!Array.isArray(manifest.parts)||!manifest.parts.length||manifest.parts.length>10
     ||!manifest.parts.every((part,i)=>part===`encyclopedia-${String(i).padStart(2,"0")}.part`))
    throw Error("Invalid expanded catalog");
  let index=0, input;
  const gzip=new ReadableStream({
    async pull(controller) {
      for(;;){
        if(!input){
          if(index===manifest.parts.length){controller.close();return;}
          const part=await fetch(new URL(manifest.parts[index++],base),{credentials:"same-origin"});
          if(!part.ok||!part.body)throw Error("Expanded snapshot part failed");
          input=part.body.getReader();
        }
        const next=await input.read();
        if(!next.done){controller.enqueue(next.value);return;}
        input.releaseLock();input=null;
      }
    },
    cancel(){return input?.cancel();}
  });
  const output=gzip.pipeThrough(new DecompressionStream("gzip")).getReader();
  const bytes=new Uint8Array(manifest.rawBytes);
  let offset=0;
  try{
    for(;;){
      const item=await output.read();
      if(item.done)break;
      if(offset+item.value.byteLength>bytes.length)throw Error("Expanded snapshot larger than catalog");
      bytes.set(item.value,offset);offset+=item.value.byteLength;
    }
  } finally { await output.cancel().catch(()=>{}); }
  if(offset!==bytes.length||new TextDecoder().decode(bytes.subarray(0,16))!=="SQLite format 3\0")
    throw Error("Invalid expanded snapshot");
  return bytes;
}
async function initialize(edition) {
  if (db) return;
  // The runtime is bundled locally in the static build; no third-party question requests.
  globalThis.sqlite3ApiConfig = { disable: { vfs: { opfs: true, "opfs-sahpool": true, "opfs-wl": true, kvvfs: true } } };
  const { default: init } = await import("./vendor/sqlite/index.mjs");
  const sqlite = await init();
  const bytes = edition==="expanded" ? await expandedSnapshot() : await downloadSnapshot(new URL("./data/knowledge.sqlite.gz", import.meta.url));
  const candidate = new sqlite.oo1.DB();
  try {
    const pointer = sqlite.wasm.allocFromTypedArray(bytes);
    const rc = sqlite.capi.sqlite3_deserialize(candidate.pointer, "main", pointer, bytes.byteLength, bytes.byteLength,
      sqlite.capi.SQLITE_DESERIALIZE_FREEONCLOSE | sqlite.capi.SQLITE_DESERIALIZE_READONLY);
    candidate.checkRc(rc);
    candidate.exec("PRAGMA query_only=ON; PRAGMA trusted_schema=OFF;");
    candidate.exec({sql:"SELECT rowid FROM article_index WHERE article_index MATCH ? LIMIT 1",bind:["test"]});
    db = candidate;
  } catch (error) { candidate.close(); throw error; }
}
const rows = (sql, bind=[]) => db.exec({sql,bind,rowMode:"object",returnValue:"resultRows"});
self.onmessage = async ({data}) => {
  const {id,type,question,relation,edition} = data;
  try {
    if (type === "init") {
      await initialize(edition);
      const m = Object.fromEntries(rows("SELECT key,value FROM metadata").map(r=>[r.key,r.value]));
      const info={topics:Number(m.topics),facts:Number(m.facts),snapshot:m.snapshot,mode:"browser",edition:edition==="expanded"?"expanded":"standard"};
      if (!Number.isSafeInteger(info.topics)||!Number.isSafeInteger(info.facts)) throw Error("Invalid snapshot metadata");
      self.postMessage({id,ok:true,value:info});
    } else if (type === "lookup" && db) {
      const start=performance.now();
      const result=lookupSnapshot(rows,question,relation);
      self.postMessage({id,ok:true,value:result,timingMs:performance.now()-start});
    } else throw Error("Database is not ready");
  } catch (error) { self.postMessage({id,ok:false,error:String(error.message || error)}); }
};
