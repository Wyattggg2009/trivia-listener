// Lazy browser database client. Requests are bounded, and closing releases WASM memory.
export function createBrowserSnapshot(makeWorker = () => new Worker(new URL("./snapshot-worker.js", import.meta.url), { type: "module" })) {
  let worker, info, opening, serial = 0;
  const pending = new Map();
  const stop = () => {
    worker?.terminate();
    worker = undefined; info = undefined; opening = undefined;
    for (const finish of [...pending.values()]) finish(null);
  };
  function request(type, payload, timeout, signal) {
    if (!worker || signal?.aborted) return Promise.resolve(null);
    return new Promise(resolve => {
      const id = ++serial;
      let timer;
      const cancel = () => finish(null);
      const finish = value => {
        if (!pending.delete(id)) return;
        clearTimeout(timer); signal?.removeEventListener("abort", cancel); resolve(value);
      };
      pending.set(id,finish);
      timer=setTimeout(cancel,timeout);
      signal?.addEventListener("abort",cancel,{once:true});
      try { worker.postMessage({id,type,...payload}); } catch { finish(null); }
    });
  }
  return {
    get info() { return info; },
    open(edition = "standard") {
      if (info) return Promise.resolve(info);
      if (opening) return opening;
      try {
        worker=makeWorker();
        worker.onmessage=({data})=>pending.get(data.id)?.(data.ok ? data.value : null);
        worker.onerror=stop;
      } catch { return Promise.resolve(null); }
      const current=worker;
      opening=request("init",{edition},edition === "expanded" ? 180000 : 120000).then(value=>{
        if (worker!==current) return null;
        if (!value) { stop(); return null; }
        info=value; opening=undefined; return info;
      });
      return opening;
    },
    lookup(question, relation, signal) {
      return info ? request("lookup",{question,relation},1000,signal) : Promise.resolve(null);
    },
    close: stop
  };
}
