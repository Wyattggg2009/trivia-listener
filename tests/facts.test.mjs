import assert from "node:assert/strict";
import test from "node:test";
import { answerQuestion } from "../facts.js";
import { countryCapitals, periodicTable, stateCapitals } from "../facts-data.js";
import { scanTranscript } from "../speech.js";

test("offline lookup covers geography, chemistry, and multiple trivia categories", async () => {
  assert.equal(countryCapitals.length, 197);
  assert.equal(Object.keys(stateCapitals).length, 50);
  assert.equal(periodicTable.length, 118);
  const examples = [
    ["What is the capital of Norway?", "Oslo."],
    ["What is the capital of China?", "Beijing."],
    ["What is the capital of Alaska?", "Juneau."],
    ["What is the capital of the state of Georgia?", "Atlanta."],
    ["What is the capital of the country of Georgia?", "Tbilisi."],
    ["What is the atomic number of aluminium?", "13."],
    ["What is the chemical symbol for tungsten?", "W."],
    ["Which element has atomic number seventy nine?", "Gold."],
    ["Which element has atomic number one hundred and eighteen?", "Oganesson."],
    ["Which element has chemical symbol S N?", "Tin."],
    ["Who won the 2022 FIFA World Cup?", "Argentina."],
    ["Who painted the Mona Lisa?", "Leonardo da Vinci."],
    ["What year did World War II end?", "In 1945."],
    ["What is the capital of Atlantis?", null],
  ];
  for (const [question, expected] of examples) {
    const answer = await answerQuestion(question, { online: false });
    assert.equal(answer?.text ?? null, expected, question);
    if (answer) assert.match(answer.url, /^https:\/\//);
  }

  const ambiguous = await answerQuestion("What is Georgia’s capital?", { online: false });
  assert.match(ambiguous.text, /Tbilisi.*Atlanta/);
  const cause = await answerQuestion("Why are flamingos pink?", { online: false });
  assert.match(cause.text, /carotenoid.*food/i);
});

function article(title, extract) {
  return { query: { pages: [{
    title, extract, index: 1, fullurl: `https://en.wikipedia.org/wiki/${title.replaceAll(" ", "_")}`,
  }] } };
}

test("Wikipedia can answer while Wikidata stalls and cancels the slower request", async (t) => {
  let cancelled = false;
  t.mock.method(globalThis, "fetch", (url, { signal }) => {
    if (new URL(url).hostname === "www.wikidata.org") {
      return new Promise((resolve, reject) => {
        signal.addEventListener("abort", () => {
          cancelled = true;
          reject(signal.reason);
        }, { once: true });
      });
    }
    return Promise.resolve(Response.json(article("Phonograph", "Thomas Edison invented the phonograph in 1877.")));
  });

  const result = await answerQuestion("Who invented the phonograph?", {
    online: true, signal: AbortSignal.timeout(1800),
  });
  assert.match(result.text, /Thomas Edison/);
  assert.equal(result.label, "Wikipedia");
  assert.equal(cancelled, true);
});

test("a direct answer gets a short lead and repeated questions reuse the answer", async (t) => {
  const lookup = t.mock.method(globalThis, "fetch", async (url) => {
    if (new URL(url).hostname === "www.wikidata.org") {
      await new Promise((resolve) => setTimeout(resolve, 25));
      return Response.json({ search: [{
        id: "Q20624018", label: "Arrival", description: "2016 science-fiction film directed by Denis Villeneuve",
      }] });
    }
    return Response.json(article("Arrival", "Arrival is a 2016 science fiction film directed by Denis Villeneuve."));
  });
  const options = { online: true, signal: AbortSignal.timeout(1800) };
  assert.equal((await answerQuestion("Who directed Arrival?", options)).text, "Denis Villeneuve.");
  assert.equal(lookup.mock.callCount(), 2);
  assert.equal((await answerQuestion("who directed arrival", options)).label, "Wikidata");
  assert.equal(lookup.mock.callCount(), 2);
});

test("an explanation question skips an excerpt that only repeats the topic", async (t) => {
  t.mock.method(globalThis, "fetch", async () => Response.json(
    article("Copper green", "Copper green is a shade of green named after weathered copper."),
  ));
  const result = await answerQuestion("Why is copper green?", { online: true, signal: AbortSignal.timeout(1200) });
  assert.equal(result, null);
});

test("spoken trivia questions ending in a verb or preposition are complete", () => {
  assert.deepEqual(scanTranscript("How many sides does an octagon have"), {
    question: "How many sides does an octagon have?",
  });
  assert.deepEqual(scanTranscript("What country is Machu Picchu in"), {
    question: "What country is Machu Picchu in?",
  });
  assert.deepEqual(scanTranscript("What is the capital of"), {
    fragment: "What is the capital of",
  });
});

test("a database answer can resolve a question with online lookup disabled", async () => {
  const response = { text: "Christopher Nolan.", label: "Wikidata" };
  let calls = 0;
  const database = {
    async lookup(question, relation, signal) {
      calls += 1;
      assert.equal(question, "Who directed Inception?");
      assert.deepEqual(relation.properties, ["P57"]);
      assert.equal(relation.entityName, "Inception");
      assert.equal(signal.aborted, false);
      return response;
    },
  };
  assert.equal(await answerQuestion("Who directed Inception?", {
    online: false, database, signal: AbortSignal.timeout(500),
  }), response);
  assert.equal(calls, 1);
});

test("full natural-language clue questions still answer offline", async () => {
  const cases = [
    ["What number do the pockets on a roulette wheel go up to?", /^36\./],
    ["When doves are used as a symbol of peace, what are they usually holding in their beak?", /^An olive branch\./],
  ];
  for (const [question, expected] of cases) {
    assert.match((await answerQuestion(question, { online: false }))?.text ?? "", expected, question);
  }
  assert.equal(await answerQuestion("What are doves holding in their beaks in this photograph?", { online: false }), null);
});

test("studio handles spoken-style, options, reverse clues, and true/false without guessing unrelated questions", async () => {
  const cases = [
    ["Pride and Prejudice was written by whom?", "Jane Austen."],
    ["I wonder in which country is Machu Picchu located?", "Peru."],
    ["Which ocean is the largest?", "The Pacific Ocean."],
    ["What is the capital of Japan: Osaka or Tokyo?", "Tokyo."],
    ["Which city is the capital of Japan Osaka or Tokyo?", "Tokyo."],
    ["True or false: Venus is closest planet to the Sun.", "No. Mercury is closest to the Sun."],
    ["True or false: Saturn is the smallest planet?", null],
    ["Which organ pumps blood around the body?", "The heart."],
    ["Who did not coin the phrase fifteen minutes of fame?", null],
    ["Mona Lisa was painted by who?", "Leonardo da Vinci."],
  ];
  for (const [question, expected] of cases) {
    const result = await answerQuestion(question, { online: false });
    assert.equal(result?.text ?? null, expected, question);
  }
});
