const builtIn = [
  [/^(?:what|which planet) is (?:the )?(?:largest|biggest) planet(?: in (?:our|the) solar system)?$/, "Jupiter.", "Jupiter"],
  [/^(?:what|which planet) is (?:called |known as )?(?:the )?red planet$/, "Mars.", "Mars"],
  [/^how many (?:planets (?:are there )?in (?:our|the) solar system|planets are there)$/, "Eight.", "Solar_System"],
  [/^how many continents (?:are there|are there on earth|does (?:the )?earth have)$/, "Seven in the most commonly taught English-language model.", "Continent"],
  [/^(?:what|which) is (?:the )?(?:world s )?(?:largest|biggest) ocean(?: on earth| in the world)?$/, "The Pacific Ocean.", "Pacific_Ocean"],
  [/^(?:what|which) is (?:the )?(?:world s )?(?:highest|tallest) mountain(?: on earth| in the world)?$/, "Mount Everest, measured above sea level.", "Mount_Everest"],
  [/^who (?:was the first (?:person|man) to (?:walk|step) on|first walked on) the moon$/, "Neil Armstrong.", "Neil_Armstrong"],
  [/^who invented (?:the )?telephone$/, "Alexander Graham Bell received the first patent for a practical telephone.", "Alexander_Graham_Bell"],
  [/^what is (?:the )?capital(?: city)? of (?:the )?(france|japan|italy|canada|australia|germany|spain|united kingdom|mongolia)$/, {
    france: "Paris", japan: "Tokyo", italy: "Rome", canada: "Ottawa", australia: "Canberra",
    germany: "Berlin", spain: "Madrid", "united kingdom": "London", mongolia: "Ulaanbaatar",
  }],
  [/^who wrote (pride and prejudice|hamlet|romeo and juliet|frankenstein|the hobbit)$/, {
    "pride and prejudice": "Jane Austen", hamlet: "William Shakespeare", "romeo and juliet": "William Shakespeare",
    frankenstein: "Mary Shelley", "the hobbit": "J. R. R. Tolkien",
  }],
];

const relations = [
  [/^what (?:is|are) (?:the )?capital(?: city| cities)? of (.+)$/i, ["P36"]],
  [/^(?:who (?:wrote|authored)|who (?:is|was) the author of) (.+)$/i, ["P50", "P2093"]],
  [/^who directed (.+)$/i, ["P57"]],
  [/^who composed (.+)$/i, ["P86"]],
  [/^who (?:painted|sculpted|created) (.+)$/i, ["P170"]],
  [/^who (?:invented|discovered) (.+)$/i, ["P61", "P170"]],
  [/^where (?:was|were) (.+) born$/i, ["P19"]],
  [/^when (?:was|were) (.+) born$/i, ["P569"]],
  [/^when did (.+) die$/i, ["P570"]],
  [/^when (?:was|were) (.+) (?:published|released)$/i, ["P577"]],
  [/^what (?:is|are) (?:the )?currency of (.+)$/i, ["P38"]],
  [/^what (?:is|are) (?:the )?official languages? of (.+)$/i, ["P37"]],
  [/^what is (?:the )?(?:chemical )?symbol (?:for|of) (.+)$/i, ["P246"]],
  [/^what is (?:the )?atomic number of (.+)$/i, ["P1086"]],
];

const commonWords = new Set("i in on is the of and or a an for to by with as does do did how who when where why what which was were has have had you your it their many are name known".split(" "));
const wikidata = "https://www.wikidata.org/w/api.php";
const wikipedia = "https://en.wikipedia.org/w/api.php";

function plain(value) {
  return value.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function wikipediaPage(title) {
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;
}

function offlineAnswer(question) {
  for (const [pattern, answer, title] of builtIn) {
    const match = plain(question).match(pattern);
    if (!match) continue;
    if (typeof answer === "string") return { text: answer, label: "Wikipedia", url: wikipediaPage(title) };
    const topic = match[1];
    return { text: `${answer[topic]}.`, label: "Wikipedia", url: wikipediaPage(topic[0].toUpperCase() + topic.slice(1)) };
  }
  return null;
}

async function query(endpoint, args, signal) {
  const params = new URLSearchParams({ format: "json", origin: "*", ...args });
  const response = await fetch(`${endpoint}?${params}`, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
  if (!response.ok) throw new Error(`Lookup returned HTTP ${response.status}`);
  const json = await response.json();
  if (json.error) throw new Error(json.error.info || "Lookup failed");
  return json;
}

function formatDate(value) {
  const parsed = /^([+-])(\d+)-(\d{2})-(\d{2})/.exec(value.time);
  if (!parsed || value.precision < 9) return null;
  const year = Number(parsed[2]);
  if (parsed[1] === "-") return `${year} BCE`;
  if (value.precision === 9 || year < 100) return String(year);
  const month = Number(parsed[3]);
  const day = Number(parsed[4]);
  if (!month || (value.precision >= 11 && !day) || year > 9999) return String(year);
  const date = new Date(Date.UTC(year, month - 1, day || 1));
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC", year: "numeric", month: "long", ...(value.precision >= 11 ? { day: "numeric" } : {}),
  }).format(date);
}

function claimText(value, labels) {
  if (typeof value === "string") return value;
  if (value.id) return labels[value.id]?.labels?.en?.value;
  if (value.time) return formatDate(value);
  if (value.amount) return value.amount.replace(/^\+/, "");
  return value.text;
}

function findRelation(question) {
  const subject = question.replace(/[?!.]+$/, "").trim();
  for (const [pattern, properties] of relations) {
    const match = subject.match(pattern);
    if (match) return { entityName: match[1], properties };
  }
  return null;
}

function currentValues(entity, property) {
  const statements = entity?.claims?.[property] ?? [];
  const current = statements.filter((item) => item.rank !== "deprecated" && !item.qualifiers?.P582 && item.mainsnak.datavalue);
  const preferred = current.filter((item) => item.rank === "preferred");
  return (preferred.length ? preferred : current).map((item) => item.mainsnak.datavalue.value);
}

async function structuredAnswer({ entityName, properties }, signal) {
  const search = await query(wikidata, {
    action: "wbsearchentities", language: "en", uselang: "en", limit: 5, search: entityName,
  }, signal);
  const key = plain(entityName).replace(/^the /, "");
  const candidates = search.search.filter((item) => [item.label, item.match?.text]
    .some((name) => name && plain(name).replace(/^the /, "") === key));
  if (!candidates.length) return null;
  const data = await query(wikidata, {
    action: "wbgetentities", ids: candidates.map((item) => item.id).join("|"), props: "claims",
  }, signal);
  const matches = candidates.flatMap(({ id }) => {
    for (const property of properties) {
      const values = currentValues(data.entities[id], property);
      if (values.length && values.length <= 5) return [{ id, property, values }];
    }
    return [];
  });
  if (matches.length !== 1) return null;
  const { id, property, values } = matches[0];
  const ids = [...new Set(values.filter((value) => value.id).map((value) => value.id))];
  const labels = ids.length ? (await query(wikidata, {
    action: "wbgetentities", ids: ids.join("|"), props: "labels", languages: "en",
  }, signal)).entities : {};
  const names = [...new Set(values.map((value) => claimText(value, labels)).filter(Boolean))];
  if (!names.length) return null;
  return {
    text: `${new Intl.ListFormat("en-US").format(names)}.`,
    spoken: property === "P246" ? names.map((name) => [...name.toUpperCase()].join(", ")).join(" and ") : undefined,
    label: "Wikidata",
    url: `https://www.wikidata.org/wiki/${id}#${property}`,
  };
}

async function encyclopediaAnswer(question, entityName, signal) {
  const search = await query(wikipedia, {
    action: "query", generator: "search", gsrsearch: question.replace(/[?]+$/, ""), gsrlimit: 4,
    prop: "extracts|info|pageprops", exintro: 1, explaintext: 1, exchars: 1100,
    exlimit: "max", inprop: "url", formatversion: 2,
  }, signal);
  const words = [...new Set(plain(question).split(" ").filter((word) => word && !commonWords.has(word)))];
  const subject = entityName ? plain(entityName).replace(/^the /, "") : "";
  if (!words.length) return null;
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  let best;
  for (const page of search.query?.pages ?? []) {
    if (!page.extract || !page.fullurl || page.pageprops?.disambiguation !== undefined) continue;
    const intro = page.extract.replace(/\s+/g, " ").trim();
    const segments = [...segmenter.segment(intro)].map(({ segment }) => segment.trim()).slice(0, 5);
    for (const [index, sentence] of segments.entries()) {
      const text = sentence.replace(/\([\s;,/:–-]*\)/g, "").replace(/\s{2,}/g, " ");
      if (text.length < 16 || text.length > 300 || !/[.!?]["')]*$/.test(text)) continue;
      const normalized = plain(`${page.title} ${text}`);
      if (subject && !` ${normalized} `.includes(` ${subject} `)) continue;
      const searchable = new Set(normalized.split(" "));
      const matches = words.filter((word) => searchable.has(word) || searchable.has(`${word}s`)).length;
      if (matches < Math.ceil(words.length * 0.6)) continue;
      const score = matches / words.length - (page.index - 1) * 0.06 - index * 0.025;
      if (!best || score > best.score) best = { text, score, label: "Wikipedia", url: page.fullurl, excerpt: true };
    }
  }
  return best ?? null;
}

export async function answerQuestion(question, { online, signal }) {
  const offline = offlineAnswer(question);
  if (offline || !online) return offline;

  const relation = findRelation(question);
  if (relation) {
    try {
      const structured = await structuredAnswer(relation, signal);
      if (structured) return structured;
    } catch (error) {
      if (signal.aborted) throw error;
    }
  }
  return encyclopediaAnswer(question, relation?.entityName, signal);
}
