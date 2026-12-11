import test from "node:test";
import assert from "node:assert/strict";
import { spellingFor } from "../answer-audio.js";
import { heardReplay, resolveTranscript, scanTranscript } from "../speech.js";
import { quickAnswer } from "../facts.js";

test("spells a short sourced name or number, not context, explanations, guesses, or misses", () => {
  assert.deepEqual(spellingFor({text:"Paris.", label:"Wikidata"}), {
    shown:"P · A · R · I · S", spoken:"Spelled: pee, ay, ar, eye, ess.",
  });
  assert.match(spellingFor({text:"Salvador Dalí.", label:"Wikipedia"}).shown, /D · A · L · I$/);
  assert.match(spellingFor({text:"Apollo 11.", label:"Wikipedia"}).spoken, /Next word. one, one/);
  assert.equal(spellingFor({text:"Unverified answer.", generated:true}), null);
  assert.equal(spellingFor({text:"Quasar", label:"Wikipedia", excerpt:true}), null);
  assert.equal(spellingFor({text:"No reliable match."}), null);
  assert.equal(spellingFor(quickAnswer("Define a quasar")), null);
});

test("verified multiple-choice options and corrected questions preserve the actual short answer", () => {
  assert.equal(quickAnswer("Who painted the Mona Lisa? Michelangelo or Leonardo da Vinci?").text, "Leonardo da Vinci.");
  assert.equal(quickAnswer("Who painted the Mona Lisa? Michelangelo or Donatello?"), null);
  assert.match(quickAnswer("What is the biggest desert?").detail, /largest hot desert/);
  assert.equal(quickAnswer("What is the biggest hot desert?").text, "The Sahara.");
  assert.equal(quickAnswer("What isn't the biggest desert?"), null);
  assert.deepEqual(scanTranscript("Who painted the Mona Lisa, actually, who painted the Starry Night?"), {question:"who painted the Starry Night?"});
});

test("strong recognition alternatives rescue a misheard term without replacing a known answer", () => {
  const cue = (transcript, confidence = .85) => ({ transcript, confidence });
  const guessed = cue("What's the capital of Frantz");
  const correct = cue("What's the capital of France", .77);
  assert.equal(quickAnswer(resolveTranscript([guessed, correct]).question).text, "Paris.");
  assert.equal(quickAnswer(resolveTranscript([cue("what is the capital of Japan"), correct]).question).text, "Tokyo.");
  assert.match(resolveTranscript([guessed, cue(correct.transcript, .4)]).question, /Frantz/);
  assert.equal(quickAnswer(resolveTranscript([cue("France")], "What is the capital of").question).text, "Paris.");
  assert.ok(heardReplay("Trivia Listener, replay the last answer"));
  assert.ok(!heardReplay("When did she say replay the answer?"));
});
