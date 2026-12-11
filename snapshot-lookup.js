// Read-only SQLite lookup shared by the browser worker and tests.
// SQL parameters are bound; FTS expressions consist only of normalized words.
export const normalizeKey = (value) => String(value ?? "").normalize("NFKD").toLowerCase()
  .replace(/\p{M}/gu, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
const skip = new Set("a an and are as at be by can could did do does for from had has have how i in is it its me more name of on or please say tell than that the their then there these they this to was were what when where which who why will with would you your year".split(" "));
const cues = {
  P17: /\b(?:located|situated|lies|in|near)\b/i, P19: /\bborn (?:in|at|near)\b/i,
  P36: /\bcapital\b/i, P37: /\b(?:official language|spoken)\b/i, P38: /\bcurrency\b/i,
  P50: /\b(?:written by|author|authored|wrote)\b/i, P2093: /\b(?:written by|author|wrote)\b/i,
  P57: /\b(?:directed by|director)\b/i, P86: /\b(?:composer|composed)\b/i,
  P170: /\b(?:created|painted|sculpted|artist)\b/i, P61: /\b(?:invented|discovered|inventor|discoverer)\b/i,
  P112: /\b(?:founder|founded|established)\b/i, P1346: /\b(?:won|winner|champion)\b/i,
  P569: /\bborn\b.*\b\d{3,4}\b/i, P570: /\bdied\b.*\b\d{3,4}\b/i,
  P571: /\b(?:founded|formed|established)\b.*\b\d{3,4}\b/i,
  P577: /\b(?:released|published)\b.*\b\d{3,4}\b/i, P136: /\b(?:genre|comedy|horror|drama|fantasy|rock|jazz)\b/i,
  P159: /\b(?:headquarters|headquartered)\b/i, P246: /\bsymbol\b/i, P1086: /\batomic number\b/i
};
const yearProps = new Set(["P569","P570","P571","P577"]);
const articleLink = (row) => "https://simple.wikipedia.org/wiki/" + encodeURIComponent(row.title.replaceAll(" ", "_")) + "?oldid=" + row.revision;
const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
const sentences = (text) => Array.from(segmenter.segment(text), x => x.segment.trim());
const punctuate = (s) => /[.!?]$/.test(s) ? s : s + ".";
const withoutArticle = (key) => key.replace(/^(?:a|an|the) /, "");
function titleMatch(rows, key) {
  for (const variant of new Set([key, withoutArticle(key)])) {
    if (!variant) continue;
    const exact = rows("SELECT title,summary,revision FROM article WHERE title_key=? LIMIT 2", [variant]);
    if (exact.length === 1) return exact[0];
    if (exact.length) continue;
    const alias = rows("SELECT a.title,a.summary,a.revision FROM alias r JOIN article a ON a.id=r.article_id WHERE r.alias_key=? LIMIT 2", [variant]);
    if (alias.length === 1) return alias[0];
  }
  return null;
}
export function lookupSnapshot(rows, question, relation = {}) {
  const raw = String(question).trim().replace(/[?!.]+$/, "");
  const entity = String(relation?.entityName ?? "");
  const properties = (relation?.properties ?? []).filter(p => Object.hasOwn(cues,p)).slice(0,5);
  const entityKey = normalizeKey(entity).replace(/^the /,"");
  if (entityKey) {
    for (const prop of properties) {
      const matches = rows("SELECT qid,value FROM fact WHERE entity_key=? AND property=? ORDER BY value LIMIT 6",[entityKey,prop]);
      if (!matches.length || matches.length > 5 || new Set(matches.map(r=>r.qid)).size !== 1 || !/^Q\d+$/.test(matches[0].qid)) continue;
      let values = [...new Set(matches.map(r=>r.value))];
      if (relation.yearOnly && yearProps.has(prop)) values = [...new Set(values.flatMap(s=>s.match(/\b[1-9]\d{2,3}\b/g) ?? []))];
      if (!values.length) continue;
      return {text:punctuate(new Intl.ListFormat("en").format(values)),label:"Wikidata",url:"https://www.wikidata.org/wiki/"+matches[0].qid+"#"+prop};
    }
  }
  const subject = raw.match(/^(?:what (?:is|are)|who (?:is|was|were)|where (?:is|are)|define|tell me about)\s+(.+)$/i)?.[1];
  const definition = !entity && /^(?:what (?:is|are)|who (?:is|was|were)|define|tell me about)\b/i.test(raw);
  const target = entity || subject || raw.match(/^what does (.+) stand for$/i)?.[1] || raw.match(/^how (?:does|do) (.+) work$/i)?.[1] || "";
  const exact = target ? titleMatch(rows, normalizeKey(target)) : null;
  const words = [...new Set(normalizeKey(raw).split(" ").filter(w=>w.length>1 && !skip.has(w)))].slice(0,8);
  const requiredCue = /^why |^what causes /i.test(raw) ? /\b(?:because|due to|caused by|results? from|comes? from|produced by)\b/i
    : /^where /i.test(raw) ? /\b(?:located|situated|lies|in|near|through)\b/i
    : /^(?:when|what year|in what year) /i.test(raw) ? /\b[1-9]\d{2,3}\b/ : null;
  let candidates = exact ? [exact] : [];
  if (!exact && words.length >= 2) {
    const expression = words.map(w=>'"'+w+'"').join(" AND ");
    candidates = rows("SELECT a.title,a.summary,a.revision FROM article_index i JOIN article a ON a.id=i.rowid WHERE article_index MATCH ? ORDER BY bm25(article_index,5.0,1.0) LIMIT 12",[expression]);
  }
  let best = null;
  for (const row of candidates) {
    const titleWords = new Set(normalizeKey(row.title).split(" "));
    for (const [index,line] of sentences(row.summary).entries()) {
      if (line.length < 20 || line.length > 325 || !/[.!?]$/.test(line)) continue;
      if (properties.length && !properties.some(p=>cues[p].test(line))) continue;
      if (!properties.length && requiredCue && !requiredCue.test(line)) continue;
      const lineWords = new Set(normalizeKey(line).split(" "));
      const matched = words.filter(w=>lineWords.has(w)||titleWords.has(w));
      if (!exact && (!words.some(w=>titleWords.has(w)) || matched.length < Math.max(2,words.length-1))) continue;
      if (entityKey && !exact && !(" "+normalizeKey(row.title+" "+line)+" ").includes(" "+entityKey+" ")) continue;
      // A definition from an exact article is useful; every excerpt remains labelled context.
      const score = (exact ? 3 : 0) + matched.length/Math.max(1,words.length) - index*.025 + (definition && index===0?.1:0);
      if (!best || score>best.score) best={score,text:line,label:"Simple English Wikipedia",url:articleLink(row),excerpt:true};
    }
  }
  if (!best) return null;
  if (definition && exact) {
    const more=sentences(exact.summary).find(line=>line!==best.text&&line.length>=45&&line.length<=300&&/[.!?]$/.test(line));
    if(more) best.detail=more;
  }
  const {score,...result}=best;
  return result;
}
