import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {chromium} from "playwright";
const server=spawn("python",["-m","http.server","8765","--bind","127.0.0.1","--directory","dist"],{stdio:"ignore"});
let browser;
try {
  let ready=false;
  for(let i=0;i<50;i++){
    try{if((await fetch("http://127.0.0.1:8765/")).ok){ready=true;break;}}catch{}
    await new Promise(r=>setTimeout(r,200));
  }
  assert.ok(ready,"Static server started");
  browser=await chromium.launch({headless:true, executablePath: process.env.CHROMIUM_PATH || undefined});
  const page=await browser.newPage();
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:8765/");
  await page.locator("#load-snapshot").waitFor({state:"visible"});
  await page.locator("#load-snapshot").click();
  await page.waitForFunction(()=>document.querySelector("#knowledge-status").textContent.startsWith("Full SQLite knowledge loaded"),{},{timeout:125000});
  const result=await page.evaluate(async()=>{
    // Exercise actual SQLite through a separate client, after releasing the UI instance.
    document.querySelector("#close-snapshot").click();
    const {createBrowserSnapshot}=await import("./browser-snapshot.js");
    const snapshot=createBrowserSnapshot();
    const info=await snapshot.open();
    const started=performance.now();
    const fact=await snapshot.lookup("Who directed Inception?",{entityName:"Inception",properties:["P57"]});
    const definition=await snapshot.lookup("What is a quasar?",null);
    const miss=await snapshot.lookup("zzzxxyy nonexistentsubject",null);
    const elapsed=performance.now()-started;
    snapshot.close();
    return {info,fact,definition,miss,elapsed};
  });
  assert.ok(result.info?.topics>=100000);
  assert.match(result.fact?.text??"",/Christopher Nolan/i);
  assert.match(result.definition?.text??"",/galactic/i);
  assert.ok(result.definition?.url?.includes("simple.wikipedia.org"));
  assert.equal(result.miss,null);
  assert.deepEqual(errors,[]);
  console.log("Browser snapshot smoke test:",JSON.stringify(result));
}finally{await browser?.close();server.kill();}
