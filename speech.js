import { quickAnswer } from "./facts.js?v=mathvoice3";
const leadIn = /^(?:(?:hey(?: trivia(?: listener)?)?|okay|ok|so|well|and|but|now|um|uh|alright)[,\s]+)+/i;
const request = /^(?:can|could|would) (?:you|anyone|somebody) (?:please )?(?:tell me(?! about\b)|say|answer|remember)\s+/i;
const indirect = /^(?:(?:does|do) (?:anyone|anybody|someone|you) know|any idea|i wonder|i am wondering|i'm wondering)\s+/i;
const beginsQuestion = /^(?:convert|change|calculate|compute|solve|evaluate|name|identify|define|tell me about|explain|true or false|in what year|who(?:se|'s)?|wh(?:at|ere|en|ich|y)(?:'s|'re)?|how(?:'s)?|(?:is|are|was|were|can|could|do|does|did|has|have|had|will|would|should)\s+(?:the|a|an|he|she|it|they|we|you|there|[a-z]+))\b/i;
const statement = /^(?:(?:what|where|how|when|why) (?:i|you|we|they|he|she|it)\b|what happened (?:was|is)\b|how (?:nice|great|funny)\b)/i;
const clauseBreak = /[,;:]\s*|\s+[—–]\s+|\b(?:my question is|here's a question|got a question|(?:quick|trivia|next|another) question(?: is)?)\s+/i;
const embeddedQuestion = /\b(?:(?:what|where|when|why|how)(?:'s|\s+(?:is|are|was|were|did|do|does|can|could|has|have|many|much))|who(?:'s|\s+(?:is|was|were|wrote|invented|discovered|won|played)))\b/gi;
const indirectEnding = /\b(?:about|knows?|knew|wonder|wondering|remembers?|forgot|forget|learn(?:s|ed|ing)?|find out|tell|told|saying|said|asked|explains?|whether)(?:\s+(?:me|us|you|exactly|already)){0,2}$/i;
const incomplete = /\b(?:a|an|the|of|for|in|on|to|at|from|and|or|with|is|are|was|were|did|does|can|could|many|much|plus|minus|times|divided by|percent of|equals|square root of)$/i;
const locationQuestion = /^(?:what|which) (?:country|city|state|nation|continent|ocean|sea|region|year) (?:is|are|was|were) .+ in$/i;
const sentenceBoundary = globalThis.Intl?.Segmenter ? new Intl.Segmenter("en", { granularity: "sentence" }) : null;

export function normalizeQuestion(text) {
  return text.replaceAll("’", "'")
    .replace(/^what'?s\b/i, "What is")
    .replace(/^who'?s\b/i, "Who is")
    .replace(/^where'?s\b/i, "Where is")
    .replace(/^when'?s\b/i, "When is");
}

export function scanTranscript(transcript) {
  let fragment;
  const normalized = String(transcript ?? "").replaceAll("’", "'");
  const sentences = sentenceBoundary?.segment(normalized) ?? normalized.split(/(?<=[?!.])\s+/).map(segment => ({ segment }));
  for (const { segment } of sentences) {
    const line = segment.trim().replace(/[?!.]+$/, "").replace(/\s+/g, " ");
    const corrections = line.split(/[,;]\s*(?:no,?\s*)?(?:sorry,?\s*|actually,?\s*|i mean\s+)/i);
    const starts = [...corrections.slice(1).reverse(), line, ...line.split(clauseBreak).slice(1)];
    for (const match of line.matchAll(embeddedQuestion)) {
      if (match.index && !indirectEnding.test(line.slice(0, match.index).trimEnd())) {
        starts.push(line.slice(match.index));
      }
    }
    for (const part of starts) {
      const candidate = normalizeQuestion(part.trim().replace(leadIn, "").replace(request, "").replace(indirect, ""));
      const direct = quickAnswer(candidate);
      const knownClue = direct && direct.kind !== "CHECK THE EXPRESSION";
      if (knownClue && candidate.length <= 280) return { question: `${candidate}?` };
      if (candidate.length > 280 || statement.test(candidate) || !beginsQuestion.test(candidate)) continue;
      if (candidate.split(" ").length < 3 || (incomplete.test(candidate) && !locationQuestion.test(candidate))) {
        fragment = candidate;
      } else {
        return { question: `${candidate}?` };
      }
    }
  }
  return fragment ? { fragment } : null;
}

const replayPattern = /^(?:trivia listener[, ]+)?(?:replay(?: the (?:last )?answer)?|repeat (?:the (?:last )?answer|that answer)|say (?:it|the answer|that answer) again|read (?:it|the answer) again)(?: please)?[?!.]?$/i;
export function heardReplay(text) {
  return replayPattern.test(String(text ?? "").trim());
}

// Prefer the primary transcript. With similarly confident alternatives, a precise
// offline match can rescue a misheard proper noun. Never replace a known answer.
export function resolveTranscript(alternatives, pending = "") {
  const first = alternatives[0];
  if (!first?.transcript) return null;
  const scan = transcript => {
    const separate = scanTranscript(transcript);
    if (!separate?.question && pending) {
      const joined = scanTranscript(`${pending} ${transcript}`);
      if (joined?.question && !/^(?:no|yeah|yes|okay)\b/i.test(transcript)) return joined;
      if (joined?.fragment && !separate?.fragment) return joined;
    }
    return separate;
  };
  const primary = scan(first.transcript);
  const known = question => { const v = quickAnswer(question); return v && v.kind !== "CHECK THE EXPRESSION"; };
  if (primary?.question && known(primary.question)) return primary;
  // Avoid reinterpreting negated or quoted questions as positive trivia.
  if (/\b(?:not|never|except|false|wondered|asked|said)\b/i.test(first.transcript)) return primary;
  for (const alternative of alternatives.slice(1, 3)) {
    if (alternative.confidence < Math.max(.65, (first.confidence ?? 0) - .16)) continue;
    const match = scan(alternative.transcript);
    if (match?.question && known(match.question)) return match;
  }
  return primary;
}
