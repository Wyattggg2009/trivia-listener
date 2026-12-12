import { advancedMath } from "./advanced-math.js?v=mathvoice3";
import { fastTopicAnswer } from "./glossary.js";
import { eventFact, eventEvidence } from "./event-facts.js";
import { practicalAnswer } from "./practical-answer.js";
import { mathAnswer } from "./math-answer.js";
import { extraFact } from "./extra-facts.js";
import { questionVariants, answerClue, searchTerms } from "./questions.js";
import { countryCapitals, periodicTable, stateCapitals } from "./facts-data.js";

const builtIn = [
  [/^(?:what|which planet) is (?:the )?(?:largest|biggest) planet(?: in (?:our|the) solar system)?$/, "Jupiter.", "Jupiter"],
  [/^(?:what|which planet) is (?:called |known as )?(?:the )?red planet$/, "Mars.", "Mars"],
  [/^how many (?:planets (?:are there )?in (?:our|the) solar system|planets are there)$/, "Eight.", "Solar_System"],
  [/^how many continents (?:are there|are there on earth|does (?:the )?earth have)$/, "Seven in the most commonly taught English-language model.", "Continent"],
  [/^(?:what|which) is (?:the )?(?:world s )?(?:largest|biggest) ocean(?: on earth| in the world)?$/, "The Pacific Ocean.", "Pacific_Ocean"],
  [/^(?:what|which) is (?:the )?(?:world s )?(?:highest|tallest) mountain(?: on earth| in the world)?$/, "Mount Everest, measured above sea level.", "Mount_Everest"],
  [/^who (?:was the first (?:person|man) to (?:walk|step) on|first walked on) the moon$/, "Neil Armstrong.", "Neil_Armstrong"],
  [/^who invented (?:the )?telephone$/, "Alexander Graham Bell received the first patent for a practical telephone.", "Alexander_Graham_Bell"],
  [/^who (?:wrote|authored) pride and prejudice$/, "Jane Austen.", "Pride_and_Prejudice"],
  [/^who (?:wrote|authored) hamlet$/, "William Shakespeare.", "Hamlet"],
  [/^who (?:wrote|authored) romeo and juliet$/, "William Shakespeare.", "Romeo_and_Juliet"],
  [/^who (?:wrote|authored) frankenstein$/, "Mary Shelley.", "Frankenstein"],
  [/^who (?:wrote|authored) the hobbit$/, "J. R. R. Tolkien.", "The_Hobbit"],
  [/^who (?:wrote|authored) the little prince$/, "Antoine de Saint-Exupéry.", "The_Little_Prince"],
  [/^who (?:wrote|authored) (?:nineteen eighty four|1984)$/, "George Orwell.", "Nineteen_Eighty-Four"],
  [/^who painted (?:the )?mona lisa$/, "Leonardo da Vinci.", "Mona_Lisa"],
  [/^who painted (?:the )?starry night$/, "Vincent van Gogh.", "The_Starry_Night"],
  [/^who discovered penicillin$/, "Alexander Fleming.", "Penicillin"],
  [/^who (?:was|is) the first (?:u s |us |american )?president(?: of (?:the )?(?:united states|usa|u s|america))?$/, "George Washington was the first U.S. president.", "George_Washington"],
  [/^(?:when|what year|in what year) did (?:world war ii|world war two|world war 2|wwii|ww2) end$/, "In 1945.", "World_War_II"],
  [/^(?:when|what year|in what year) did (?:apollo 11|apollo eleven) land on the moon$/, "July 20, 1969.", "Apollo_11"],
  [/^what (?:is|s) (?:the )?(?:closest|nearest) planet to (?:the )?sun$/, "Mercury.", "Mercury_(planet)"],
  [/^what (?:is|s) (?:the )?(?:hottest|warmest) planet(?: in (?:our|the) solar system)?$/, "Venus.", "Venus"],
  [/^(?:what|which) (?:is )?(?:the )?(?:fastest|quickest) land animal(?: in the world)?$/, "The cheetah.", "Cheetah"],
  [/^(?:what|which) (?:is )?(?:the )?(?:largest|biggest) (?:living )?animal(?: in the world| on earth)?$/, "The blue whale.", "Blue_whale"],
  [/^how many (?:bones (?:are there )?in (?:an |the )?(?:adult )?human body|bones does an adult human have)$/, "An adult typically has 206 bones.", "List_of_bones_of_the_human_skeleton"],
  [/^how many (?:chambers (?:are there )?in (?:a |the )?human heart|chambers does (?:a |the )?human heart have)$/, "Four.", "Heart"],
  [/^what (?:is|s) (?:the )?(?:smallest|least) prime number$/, "Two.", "Prime_number"],
  [/^how many (?:players (?:are there )?on (?:a |one )?(?:standard )?(?:soccer|football) team(?: on the field)?|players does (?:a |one )?(?:soccer|football) team have on the field)$/, "Eleven per team in standard association football.", "Association_football"],
  [/^how many (?:rings (?:are there )?in (?:the )?olympic (?:symbol|logo)|olympic rings are there)$/, "Five.", "Olympic_symbols"],
  [/^(?:who|which (?:country|team)|what (?:country|team)) won (?:the )?(?:2022|twenty twenty two) (?:fifa )?(?:men s )?world cup$/, "Argentina.", "2022_FIFA_World_Cup"],
  [/^(?:who|which (?:country|team)|what (?:country|team)) won (?:the )?(?:2018|twenty eighteen) (?:fifa )?(?:men s )?world cup$/, "France.", "2018_FIFA_World_Cup"],
  [/^who invented basketball$/, "James Naismith.", "James_Naismith"],
  [/^why (?:are|do) flamingos (?:turn |look )?pink$/, "Carotenoid pigments in the flamingos’ food color their feathers pink.", "Flamingo"],
  [/^why is (?:the )?sky blue$/, "Air molecules scatter blue sunlight more strongly than red sunlight.", "Rayleigh_scattering"],
  [/^why (?:does|is) (?:the )?moon (?:shine|bright|glow)$/, "The Moon reflects sunlight.", "Moonlight"],
  [/^why does (?:the )?moon have phases$/, "As the Moon orbits Earth, we see different amounts of its sunlit half.", "Lunar_phase"],
  [/^why (?:do leaves change color|do leaves change color in (?:the )?(?:fall|autumn))$/, "In autumn, chlorophyll breaks down and other pigments become visible.", "Autumn_leaf_color"],
  [/^why (?:is|are) (?:the )?(?:oceans?|sea) salty$/, "Rivers carry dissolved minerals to the ocean, where salts remain as water evaporates.", "Seawater"],
  [/^how many sides (?:does (?:a|an) triangle have|are in (?:a|an) triangle)$/, "Three.", "Triangle"],
  [/^how many sides (?:does (?:a|an) hexagon have|are in (?:a|an) hexagon)$/, "Six.", "Hexagon"],
  [/^how many sides (?:does (?:a|an) octagon have|are in (?:a|an) octagon)$/, "Eight.", "Octagon"],
];

const relations = [
  [/^what (?:is|are) (?:the )?capital(?: city| cities)? of (.+)$/i, ["P36"]],
  [/^(?:who (?:wrote|authored)|who (?:is|was) the author of) (.+)$/i, ["P50", "P2093"]],
  [/^who directed (.+)$/i, ["P57"]],
  [/^who composed (.+)$/i, ["P86"]],
  [/^who (?:painted|sculpted|created) (.+)$/i, ["P170"]],
  [/^who (?:invented|discovered) (.+)$/i, ["P61", "P170"]],
  [/^(?:who|which (?:country|team)|what (?:country|team)) won (.+)$/i, ["P1346"]],
  [/^who (?:founded|started|established) (.+)$/i, ["P112"]],
  [/^where (?:was|were) (.+) born$/i, ["P19"]],
  [/^(?:when|(?:in )?what year) (?:was|were) (.+) born$/i, ["P569"]],
  [/^(?:when|(?:in )?what year) did (.+) die$/i, ["P570"]],
  [/^(?:when|(?:in )?what year) (?:was|were) (.+) (?:first )?(?:published|released)$/i, ["P577"]],
  [/^(?:when|(?:in )?what year) (?:was|were) (.+) (?:founded|established|formed)$/i, ["P571"]],
  [/^what (?:is|are) (?:the )?currency of (.+)$/i, ["P38"]],
  [/^what currency does (.+) use$/i, ["P38"]],
  [/^what (?:is|are) (?:the )?official languages? of (.+)$/i, ["P37"]],
  [/^what (?:country|nation) (?:is|was) (.+) in$/i, ["P17"]],
  [/^what (?:is|was) the (?:music |film |literary )?genre of (.+)$/i, ["P136"]],
  [/^where (?:is|are) (.+) headquartered$/i, ["P159"]],
  [/^what is (?:the )?(?:chemical )?symbol (?:for|of) (.+)$/i, ["P246"]],
  [/^what is (?:the )?atomic number of (.+)$/i, ["P1086"]],
];

const commonWords = new Set("i in on is the of and or a an for to by with as does do did how who when where why what which was were has have had you your it their many are name known year please tell me".split(" "));
const wikidata = "https://www.wikidata.org/w/api.php";
const wikipedia = "https://en.wikipedia.org/w/api.php";
const rememberedAnswers = new Map();
const missing = Symbol("No verified answer");

function plain(value) {
  return value.normalize("NFKD").replace(/\p{Diacritic}/gu, "").toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function wikipediaPage(title) {
  return `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replaceAll(" ", "_"))}`;
}

const countries = new Map(countryCapitals.map(([name, capital, id]) => [plain(name).replace(/^the /, ""), { capital, id }]));
const states = new Map(Object.entries(stateCapitals).map(([name, capital]) => [plain(name), capital]));
const countryAliases = new Map(Object.entries({
  america: "united states", "united states of america": "united states", usa: "united states",
  "u s": "united states", us: "united states", "u s a": "united states", uk: "united kingdom",
  "u k": "united kingdom", "great britain": "united kingdom", britain: "united kingdom",
  china: "people s republic of china", czechia: "czech republic", denmark: "kingdom of denmark",
  netherlands: "kingdom of the netherlands", "cabo verde": "cape verde", "cote d ivoire": "ivory coast",
  "east timor": "timor leste", burma: "myanmar", turkiye: "turkey", swaziland: "eswatini",
  "saint kitts": "saint kitts and nevis", "dr congo": "democratic republic of the congo",
  "d r congo": "democratic republic of the congo", uae: "united arab emirates", "u a e": "united arab emirates",
}));
const elementByName = new Map();
const elementBySymbol = new Map();
periodicTable.forEach(([name, symbol], index) => {
  const element = { name, symbol, number: index + 1 };
  elementByName.set(plain(name), element);
  elementBySymbol.set(plain(symbol), element);
});
elementByName.set("aluminium", elementByName.get("aluminum"));
elementByName.set("caesium", elementByName.get("cesium"));
elementByName.set("sulphur", elementByName.get("sulfur"));

function capitalAnswer(question) {
  const match = question.match(/^(?:(?:what|where|which city) (?:is|are|s)|name) (?:the )?capital(?: city| cities)? (?:of|in) (.+)$/)
    ?? question.match(/^what (?:is|s) (?:the )?(.+?) s capital(?: city)?$/);
  if (!match) return null;
  const region = match[1].replace(/^the /, "");
  const name = region.replace(/^(?:(?:u s |us )?state of |country of )/, "").replace(/ (?:the )?(?:state|country)$/, "");
  const country = countries.get(countryAliases.get(name) ?? name);
  const state = states.get(name);
  const stateOnly = /^(?:u s |us )?state of | (?:the )?state$/.test(region);
  const countryOnly = /^country of | (?:the )?country$/.test(region);
  if (state && country && !stateOnly && !countryOnly) {
    return {
      text: `${country.capital} is the capital of Georgia the country. ${state} is the capital of the U.S. state.`,
      label: "Wikidata", url: `https://www.wikidata.org/wiki/${country.id}#P36`,
    };
  }
  if (state && !countryOnly) return {
    text: `${state}.`, label: "Wikipedia", url: wikipediaPage("List_of_capitals_in_the_United_States"),
  };
  if (country && !stateOnly) return {
    text: /[.!?]$/.test(country.capital) ? country.capital : `${country.capital}.`,
    label: "Wikidata", url: `https://www.wikidata.org/wiki/${country.id}#P36`,
  };
  return null;
}

const ones = "zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
const tens = "zero ten twenty thirty forty fifty sixty seventy eighty ninety".split(" ");

function atomicNumber(value) {
  if (/^\d+$/.test(value)) return Number(value);
  if (ones.includes(value)) return ones.indexOf(value);
  const [ten, one, ...rest] = value.split(" ");
  if (rest.length) {
    const hundreds = value.match(/^(?:one|a) hundred(?: and)? (.+)$/);
    const remainder = hundreds ? atomicNumber(hundreds[1]) : NaN;
    return remainder < 19 ? 100 + remainder : NaN;
  }
  if (value === "one hundred" || value === "a hundred") return 100;
  if (tens.indexOf(ten) > 1 && (!one || ones.slice(1, 10).includes(one))) {
    return tens.indexOf(ten) * 10 + (one ? ones.indexOf(one) : 0);
  }
  return NaN;
}

function chemistryAnswer(question) {
  const forward = question.match(/^(?:what (?:is|s)|give me) (?:the )?(atomic number|(?:chemical )?symbol) (?:for|of) (.+)$/);
  const reverse = question.match(/^(?:what|which) (?:chemical )?element (?:is|has) (?:the )?(atomic number|(?:chemical )?symbol) (.+)$/);
  const match = forward ?? reverse;
  if (!match) return null;
  const [, property, subject] = match;
  const number = property === "atomic number";
  const row = reverse && number ? periodicTable[atomicNumber(subject) - 1] : null;
  const element = forward ? elementByName.get(subject) : number
    ? row && elementByName.get(plain(row[0])) : elementBySymbol.get(subject.replaceAll(" ", ""));
  if (!element) return null;
  const spelling = forward && !number ? [...element.symbol.toUpperCase()].join(", ") : undefined;
  return {
    text: `${reverse ? element.name : number ? element.number : element.symbol}.`,
    spoken: spelling,
    label: "PubChem",
    url: `https://pubchem.ncbi.nlm.nih.gov/element/${element.name}`,
  };
}

function offlineAnswer(question) {
  const direct = capitalAnswer(question) ?? chemistryAnswer(question) ?? eventFact(question) ?? extraFact(question) ?? fastTopicAnswer(question);
  if (direct) return direct;
  for (const [pattern, answer, title] of builtIn) {
    if (pattern.test(question)) {
      const extra = {
        Jupiter: ["Jupiter has more mass than all the other planets combined.", "Jupiter"],
        Mars: ["Iron minerals in the surface dust give it a reddish color.", "Mars"],
        Neil_Armstrong: ["He stepped onto the Moon during Apollo 11 in July 1969.", "Neil Armstrong"],
        Mount_Everest: ["Everest is the highest peak above sea level, not the tallest measured from its base.", "Mount Everest"],
        World_War_II: ["Germany surrendered in May; Japan formally surrendered in September.", "1945"],
      }[title];
      return { text: answer, label: "Wikipedia", url: wikipediaPage(title), ...(extra && { detail: extra[0], term: extra[1] }) };
    }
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
    if (match) return { entityName: match[1], properties, yearOnly: /\bwhat year\b/i.test(subject) };
  }
  return null;
}

function currentValues(entity, property) {
  const statements = entity?.claims?.[property] ?? [];
  const current = statements.filter((item) => item.rank !== "deprecated" && !item.qualifiers?.P582 && item.mainsnak.datavalue);
  const preferred = current.filter((item) => item.rank === "preferred");
  return (preferred.length ? preferred : current).map((item) => item.mainsnak.datavalue.value);
}

function describedCreator(candidates, property) {
  const pattern = property === "P50"
    ? /^(?:\d{4} )?(?:[a-z-]+ ){0,4}(?:novel|novella|book|play|poem|short story|essay) (?:written )?by (.+?)(?: \(\d{4}\))?$/i
    : property === "P57" ? /^(?:\d{4} )?(?:[a-z-]+ ){0,6}film directed by (.+)$/i : null;
  if (!pattern) return null;
  const credits = candidates.flatMap(({ id, description }) => {
    const name = description?.match(pattern)?.[1];
    return name && name.length < 100 ? [{ id, name }] : [];
  });
  if (credits.length !== 1) return null;
  const [{ id, name }] = credits;
  return { text: `${name}.`, label: "Wikidata", url: `https://www.wikidata.org/wiki/${id}#${property}` };
}

async function structuredAnswer({ entityName, properties, yearOnly }, signal) {
  const search = await query(wikidata, {
    action: "wbsearchentities", language: "en", uselang: "en", limit: 5, search: entityName,
  }, signal);
  const key = plain(entityName).replace(/^the /, "");
  const candidates = (search.search ?? []).filter((item) => [item.label, item.match?.text]
    .some((name) => name && plain(name).replace(/^the /, "") === key));
  if (!candidates.length) return null;
  const credit = describedCreator(candidates, properties[0]);
  if (credit) return credit;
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
  const names = [...new Set(values.map((value) => {
    if (yearOnly && value.time && value.precision >= 9) return formatDate({ ...value, precision: 9 });
    return claimText(value, labels);
  }).filter(Boolean))];
  if (!names.length) return null;
  return {
    text: `${new Intl.ListFormat("en-US").format(names)}.`,
    spoken: property === "P246" ? names.map((name) => [...name.toUpperCase()].join(", ")).join(" and ") : undefined,
    label: "Wikidata",
    url: `https://www.wikidata.org/wiki/${id}#${property}`,
  };
}

async function encyclopediaAnswer(question, entityName, signal, terms = question) {
  const search = await query(wikipedia, {
    action: "query", generator: "search", gsrsearch: terms.replace(/[?]+$/, ""), gsrlimit: 7,
    prop: "extracts|info|pageprops", exintro: 1, explaintext: 1, exchars: 1100,
    exlimit: "max", inprop: "url", formatversion: 2,
  }, signal);
  const words = [...new Set(plain(question).split(" ").filter((word) => word && !commonWords.has(word)))];
  const subject = entityName ? plain(entityName).replace(/^the /, "") : "";
  const explanation = /^why\b/i.test(question);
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
      if (!eventEvidence(question, page.title, text)) continue;
      if (explanation && !/\b(?:because|due to|comes? from|caused by|results? from|result of|produced by)\b/i.test(text)) continue;
      const normalized = plain(`${page.title} ${text}`);
      if (subject && !` ${normalized} `.includes(` ${subject} `)) continue;
      const searchable = new Set(normalized.split(" "));
      const eventForms = {sink:["sank","sunk","foundered"],die:["died","death"],start:["started","began"],begin:["began","started"],end:["ended","finished"],fall:["fell"]};
      const matches = words.filter((word) => searchable.has(word) || eventForms[word]?.some(form => searchable.has(form)) || searchable.has(`${word}s`)
        || (word.length >= 5 && word.endsWith("s") && searchable.has(word.slice(0, -1)))).length;
      if (matches < Math.ceil(words.length * 0.6)) continue;
      const score = matches / words.length - ((page.index ?? 1) - 1) * 0.06 - index * 0.025 - text.length / 6000;
      if (!best || score > best.score) {
        const spoken = text.replace(/\(\s*(?:pronounced\b|[^()]*?\[[^()]*?\])[^()]*\)/gi, "").replace(/\s{2,}/g, " ");
        best = { text, spoken, score, label: "Wikipedia", url: page.fullurl, excerpt: true };
      }
    }
  }
  return best ?? null;
}

function encyclopediaTopic(question) {
  const q = question.trim().replace(/[?!.]+$/,"");
  let subject = q.match(/^(?:define|tell me about|what (?:is|are)|who (?:is|was|were)) (.+)$/i)?.[1];
  if (!subject) return null;
  subject=subject.replace(/^(?:a|an|the) /i,"");
  if (subject.length>95 || subject.split(/\s+/).length>8 || /\b(?:first|largest|smallest|most|oldest|fastest|best|cause|capital|currency|inventor|movie was|population|president of|happened|vs)\b/i.test(subject)) return null;
  return subject;
}

async function exactWikipediaTopic(subject, signal) {
  const result = await query(wikipedia,{
    action:"query", titles:subject, redirects:1, prop:"extracts|info|pageprops", exintro:1,
    explaintext:1, exchars:850, inprop:"url", formatversion:2,
  },signal);
  const page=result.query?.pages?.[0];
  if(!page?.extract || !page.fullurl || page.pageprops?.disambiguation !== undefined) return null;
  const sentences=[...new Intl.Segmenter("en",{granularity:"sentence"}).segment(page.extract.trim().replace(/\s+/g," "))]
    .map(({segment})=>segment.trim()).filter(s=>s.length>=20&&s.length<=320&&/[.!?]["')]*$/.test(s));
  if(!sentences.length)return null;
  return {text:sentences[0],detail:sentences[1],label:"Wikipedia",url:page.fullurl,excerpt:true};
}

async function onlineAnswer(question, relation, signal) {
  if (!relation) {
    const topic=encyclopediaTopic(question);
    if (topic) {
      try { const exact=await exactWikipediaTopic(topic,signal); if(exact)return exact; }
      catch { signal.throwIfAborted(); }
    }
    return encyclopediaAnswer(question, null, signal);
  }

  const requests = new AbortController();
  const requestSignal = AbortSignal.any([signal, requests.signal]);
  let directFinished = false;
  const direct = structuredAnswer(relation, requestSignal).finally(() => { directFinished = true; });
  const directAnswer = direct.then((result) => {
    if (!result) throw missing;
    return result;
  });
  const articleAnswer = encyclopediaAnswer(question, relation.entityName, requestSignal).then(async (result) => {
    if (!result) throw missing;
    // Give a direct match a short lead without waiting for a slow or stalled source.
    if (!directFinished) {
      let timer;
      const grace = new Promise((resolve) => { timer = setTimeout(resolve, 280); });
      try { await Promise.race([direct.catch(() => null), grace]); } finally { clearTimeout(timer); }
    }
    return result;
  });

  try {
    const result = await Promise.any([directAnswer, articleAnswer]);
    signal.throwIfAborted();
    return result;
  } catch (error) {
    signal.throwIfAborted();
    if (error.errors?.includes(missing)) return null;
    throw error;
  } finally {
    requests.abort();
  }
}

export function quickAnswer(question) {
  const calculation = practicalAnswer(question) ?? advancedMath(question) ?? mathAnswer(question);
  if (calculation) return calculation;
  for (const variant of questionVariants(question)) {
    const direct = practicalAnswer(variant) ?? advancedMath(variant) ?? mathAnswer(variant) ?? offlineAnswer(plain(variant)) ?? answerClue(variant);
    if (direct) return direct;
  }
  const choices = String(question ?? "").match(/^(.+?)[?:]\s*(.{1,180})$/);
  if (!choices) return null;
  const options = choices[2].replace(/[.!?]+$/, "").split(/\s+or\s+|,\s*/i).filter(Boolean);
  if (options.length < 2 || options.length > 5) return null;
  const normalizeOption = value => plain(value).replace(/^(?:a|b|c|d|e) (?=.)/, "").replace(/^the /, "");
  for (const variant of questionVariants(choices[1])) {
    const direct = practicalAnswer(variant) ?? advancedMath(variant) ?? mathAnswer(variant) ?? offlineAnswer(plain(variant)) ?? answerClue(variant);
    const answerKey = direct && plain(direct.term ?? direct.text).replace(/^the /, "");
    if (answerKey && options.filter(option => normalizeOption(option) === answerKey).length === 1) return direct;
  }
  return null;
}

export async function answerQuestion(question, { online, signal = new AbortController().signal, database }) {
  const variants = questionVariants(question);
  if (!variants.length || signal.aborted) return null;
  const quick = quickAnswer(question);
  if (quick) return quick;

  const canonical = variants[0].replace(/[?!.]+$/, "") + "?";
  const key = plain(canonical);
  const relation = findRelation(canonical);
  let local;
  try { local = await database?.lookup(canonical, relation, signal); }
  catch { signal.throwIfAborted(); }
  if (local?.excerpt && /^(?:when|(?:in )?what year|(?:on )?what date|what day)\b/i.test(canonical)) {
    let title = "";
    try { title = decodeURIComponent(new URL(local.url).pathname.split("/").pop()); } catch {}
    if (!eventEvidence(canonical, title, local.text)) local = null;
  }
  // Prefer actual facts. An article excerpt is context, not necessarily a direct answer.
  if (local && (!local.excerpt || !online)) return local;
  if (!online || signal.aborted) return local ?? null;
  const cached = rememberedAnswers.get(key);
  if (cached && Date.now() - cached.at < 300000) return cached.answer;
  if (cached) rememberedAnswers.delete(key);

  let answer;
  let onlineError;
  try { answer = await onlineAnswer(canonical, relation, signal); }
  catch (error) { onlineError = error; }
  if ((!answer || answer.excerpt) && !signal.aborted) {
    const terms = searchTerms(canonical);
    if (!answer && terms && plain(terms) !== key) {
      try { answer = await encyclopediaAnswer(canonical, relation?.entityName, signal, terms); }
      catch (error) { onlineError ??= error; }
    }
  }
  // Retain relevant local source context if the network deadline expires.
  if (signal.aborted && !local) signal.throwIfAborted();
  answer ??= local;
  if (answer && !answer.excerpt) {
    if (rememberedAnswers.size >= 96) rememberedAnswers.delete(rememberedAnswers.keys().next().value);
    rememberedAnswers.set(key, { answer, at: Date.now() });
  }
  if (!answer && onlineError) throw onlineError;
  return answer ?? null;
}
