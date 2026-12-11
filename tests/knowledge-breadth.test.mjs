import test from "node:test";
import assert from "node:assert/strict";
import { answerQuestion, quickAnswer } from "../facts.js";
import { scanTranscript } from "../speech.js";

test("conversions, everyday math, and school concepts work without a network lookup", async t => {
  const fetch = t.mock.method(globalThis,"fetch",()=>{throw new Error("deterministic answers must not search the web");});
  for (const [q,p] of [
    ["Convert five miles to kilometers",/^8\.04672 kilometers/],
    ["How many feet are there in a mile?",/^5280 feet/],
    ["How many fluid ounces are in one gallon?",/^128 U.S. fluid ounces/],
    ["Convert 32 degrees Fahrenheit to Celsius",/^0 degrees Celsius/],
    ["What is 5 liters in miles?",/different things/],
    ["What is the area of a triangle with base 8 and height 6?",/^24 square units/],
    ["Find the volume of a cube with side length 3",/^27 cubic units/],
    ["What is twenty percent tip on 45 dollars?",/^\$9\.00 tip/],
    ["What is a 25% discount on $80?",/^\$60\.00/],
    ["Find the median of 9, 7, and 2",/^7$/],
    ["What is the percent increase from 20 to 30?",/^50% increase/],
    ["What does osmosis mean?",/Water moves/],
    ["Explain what evaporation is",/A liquid changes/],
    ["Which planet has the Great Red Spot?",/^Jupiter\./],
    ["What is onomatopoeia?",/imitates a sound/],
  ]) assert.match((await answerQuestion(q,{online:true}))?.text??"",p,q);
  assert.equal(fetch.mock.callCount(),0);
  assert.match(scanTranscript("convert five miles to kilometers").question,/five miles/);
  assert.match(scanTranscript("tell me about the water cycle").question,/water cycle/);
  assert.equal(quickAnswer("convert bitcoin to dollars"),null);
});

test("exact encyclopedia titles and redirects work before a broad keyword search", async t => {
  const mock=t.mock.method(globalThis,"fetch",async input=>{
    const url=new URL(input);
    assert.equal(url.origin,"https://en.wikipedia.org");
    assert.equal(url.searchParams.get("titles"),"quokka");
    assert.equal(url.searchParams.get("redirects"),"1");
    return Response.json({query:{pages:[{title:"Quokka",fullurl:"https://en.wikipedia.org/wiki/Quokka",extract:"The quokka is a small wallaby native to southwestern Australia. It is mostly active after dark."}]}});
  });
  const a=await answerQuestion("What does quokka mean?",{online:true});
  assert.equal(a.url,"https://en.wikipedia.org/wiki/Quokka");
  assert.match(a.detail,/active after dark/);
  assert.equal(a.excerpt,true);
  assert.equal(mock.mock.callCount(),1);
});
