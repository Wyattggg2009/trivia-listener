// Speak short answer terms, not entire explanations, article excerpts, or AI guesses.
const names = ["ay","bee","see","dee","ee","eff","jee","aitch","eye","jay","kay","ell","em","en","oh","pee","cue","ar","ess","tee","you","vee","double you","ex","why","zee"];
const digits = ["zero","one","two","three","four","five","six","seven","eight","nine"];

export function spellingFor(result) {
  if (!result || result.excerpt || result.generated || result.term === false || (!result.label && !result.term)) return null;
  const raw = (result.term ?? result.text ?? "").trim().replace(/[.!?]+$/, "");
  const term = raw.normalize("NFD").replace(/\p{M}/gu, "");
  if (!term || term.length > 35 || !/^[a-z0-9 .'-]+$/i.test(term)) return null;
  const stripped = term.replace(/^(?:the|an?) /i, "");
  const words = stripped.split(/\s+/);
  if (words.length > 5 || (result.term == null
    && /\b(?:is|has|was|have|received|because|of the|typically|measured|and|yes|no|usually|most)\b/i.test(stripped))) return null;
  const chars = (word) => [...word.toUpperCase()];
  const shown = words.map(word => chars(word).join(" · ")).join(" / ");
  const numeric=/^[+-]?\d+(?:\.\d+)?$/.test(stripped);
  const spoken = words.map(word => chars(word).map(char => {
    if (/[A-Z]/.test(char)) return names[char.charCodeAt(0) - 65];
    if (/\d/.test(char)) return digits[Number(char)];
    return char === "'" ? "apostrophe" : char === "-" ? (numeric ? "minus" : "hyphen") : (numeric ? "point" : "period");
  }).join(", ")).join(". Next word. ");
  return { shown, spoken: "Spelled: " + spoken + "." };
}
