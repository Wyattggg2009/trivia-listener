import test from "node:test";
import assert from "node:assert/strict";
import { answerQuestion, quickAnswer } from "../facts.js";
import { scanTranscript, resolveTranscript } from "../speech.js";
import { spellingFor } from "../answer-audio.js";

test("answers the exact Titanic transcript and distinguishes collision, sinking, and launch", () => {
  for (const q of ["when was the Titanic sink?", "When did the RMS Titanic sink?", "What date did the Titanic go down?"]) {
    const result = quickAnswer(q);
    assert.equal(result.text, "April 15, 1912.");
    assert.equal(result.url, "https://guides.loc.gov/titanic");
  }
  assert.equal(quickAnswer("In what year did the Titanic sink?").text,"1912.");
  assert.equal(quickAnswer("When did the Titanic hit the iceberg?").text,"April 14, 1912.");
  assert.equal(quickAnswer("When was Titanic launched?").text,"May 31, 1911.");
  assert.equal(quickAnswer("When did the Titanic movie come out?"),null);
  assert.match(scanTranscript("when was the Titanic sink").question,/Titanic sink/);
});

test("calculator handles actual typed or spoken questions without web calls", async t => {
  const requests = t.mock.method(globalThis, "fetch", () => { throw new Error("Math must not go online"); });
  for (const [question, answer] of [
    ["2 + 3 × 4","14"],
    ["What is twenty percent of fifty?","10"],
    ["how much is one hundred and twenty-five divided by five?","25"],
    ["(3 + 5) ÷ 2","4"],
    ["What is one half plus one quarter?","0.75"],
    ["0.1 plus 0.2","0.3"],
    ["What is the square root of 144?","12"],
    ["negative two squared","-4"],
    ["2 to the power of 3 to the power of 2","512"],
    ["solve 2x + 3 = 11","x = 4"],
    ["solve 4 - x = 2x + 1","x = 1"],
    ["solve 2 x equals ten","x = 5"],
    ["solve x + 2 = x + 3","No solution."],
    ["solve 2x + 1 = 1 + 2x","Infinitely many solutions."],
  ]) {
    assert.equal((await answerQuestion(question,{online:true})).text, answer, question);
  }
  assert.match(quickAnswer("9 divided by 0").text,/can’t divide by zero/);
  assert.equal(quickAnswer("solve x squared = 4").kind,"CHECK THE EXPRESSION");
  assert.equal(requests.mock.callCount(), 0);
  assert.equal(spellingFor(quickAnswer("what is 6 times 2")).shown,"1 · 2");
  assert.equal(scanTranscript("twenty five percent of eighty").question,"twenty five percent of eighty?");
  assert.equal(scanTranscript("what is two plus").fragment,"what is two plus");
  assert.equal(resolveTranscript([{transcript:"three",confidence:.9}],"what is two plus").question,"what is two plus three?");
  assert.equal(quickAnswer("When did World War 2 end?").label, "Wikipedia");
});

test("date lookup rejects a documentary airdate for an event, keeps actual event context", async t => {
  const fakePage = {title:"Lusitania Sinks Tonight", extract:"Lusitania Sinks Tonight is a television documentary about the day the Lusitania sank that aired in December 2025.", fullurl:"https://en.wikipedia.org/wiki/Lusitania_Sinks_Tonight", index:1};
  const realPage = {title:"RMS Lusitania", extract:"The RMS Lusitania sank on May 7, 1915.", fullurl:"https://en.wikipedia.org/wiki/RMS_Lusitania", index:2};
  let pages = [fakePage];
  t.mock.method(globalThis,"fetch",async () => Response.json({query:{pages}}));
  assert.equal(await answerQuestion("When did the Lusitania sink?",{online:true}),null);
  pages = [fakePage, realPage];
  const answer = await answerQuestion("When did the Lusitania sink?",{online:true});
  assert.match(answer.text,/1915/);
  assert.equal(answer.excerpt,true);
});
