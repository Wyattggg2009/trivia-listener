import test from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { lookupSnapshot } from "../snapshot-lookup.js";
import { createBrowserSnapshot } from "../browser-snapshot.js";
import { answerQuestion } from "../facts.js";
import { scanTranscript } from "../speech.js";

test("real SQLite fixture: exact article, alias, structured fact, FTS and unrelated miss", () => {
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`CREATE TABLE article(id INTEGER PRIMARY KEY,title TEXT,title_key TEXT,summary TEXT,revision INTEGER);
    CREATE TABLE alias(alias_key TEXT,article_id INTEGER);
    CREATE TABLE fact(entity_key TEXT,property TEXT,qid TEXT,value TEXT);
    CREATE VIRTUAL TABLE article_index USING fts5(title,summary,content='article',content_rowid='id',tokenize='porter unicode61 remove_diacritics 2');
    INSERT INTO article VALUES(1,'Quasar','quasar','A quasar is a luminous galactic nucleus powered by a black hole.',123),
    (2,'Photosynthesis','photosynthesis','Photosynthesis uses sunlight to make sugars in plants.',124);
    INSERT INTO alias VALUES('quasi stellar object',1);
    INSERT INTO fact VALUES('inception','P57','Q25188','Christopher Nolan');
    INSERT INTO article_index(article_index) VALUES('rebuild');`);
    const rows=(sql,bind=[])=>db.prepare(sql).all(...bind);
    assert.equal(lookupSnapshot(rows,"Who directed Inception?",{entityName:"Inception",properties:["P57"]}).text,"Christopher Nolan.");
    assert.match(lookupSnapshot(rows,"What is a quasar?").text,/galactic/);
    assert.match(lookupSnapshot(rows,"What is a quasi stellar object?").url,/oldid=123/);
    assert.match(lookupSnapshot(rows,"How does photosynthesis use sunlight?").text,/sunlight/);
    assert.equal(lookupSnapshot(rows,"Why does the moon smell like oranges?"),null);
    db.exec("INSERT INTO fact VALUES('inception','P57','Q1','Someone else')");
    assert.equal(lookupSnapshot(rows,"Who directed Inception?",{entityName:"Inception",properties:["P57"]}),null);
  } finally { db.close(); }
});
test("browser client loads once, searches, cancels and releases worker", async () => {
  let created=0,terminated=0;
  const client=createBrowserSnapshot(()=>{
    created++;
    return {terminate(){terminated++},postMessage(m){queueMicrotask(()=>this.onmessage({data:{id:m.id,ok:true,value:m.type==="init"?{topics:100000,facts:6000,mode:"browser"}:{text:"Paris."}}}))}};
  });
  const [a,b]=await Promise.all([client.open(),client.open()]);
  assert.equal(a,b);
  assert.equal(created,1);
  assert.equal((await client.lookup("Capital?",null)).text,"Paris.");
  const controller=new AbortController();
  const p=client.lookup("Cancel?",null,controller.signal);
  controller.abort();
  assert.equal(await p,null);
  client.close();
  assert.equal(terminated,1);
  assert.equal(await client.lookup("Capital?",null),null);
});
test("natural question wording and trivia clues work without web access", async () => {
  for(const [q,a] of [
    ["Which planet is the largest in our solar system?","Jupiter."],
    ["Can you tell me what the capital of France is?","Paris."],
    ["Name the capital of Alaska","Juneau."],
    ["Hamlet was written by who?","William Shakespeare."],
    ["Atomic number of aluminium","13."],
    ["What bird has the largest wingspan?","The wandering albatross."],
    ["Do snakes have skeletons?","Yes. Snakes have backbones and ribs."]
  ]) assert.equal((await answerQuestion(q,{online:false})).text,a,q);
  assert.equal(await answerQuestion("What is the capital of Atlantis?",{online:false}),null);
  assert.ok(scanTranscript("True or false snakes have skeletons")?.question);
  assert.equal(scanTranscript("I like eating pizza"),null);
});
