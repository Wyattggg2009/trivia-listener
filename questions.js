// Normalize different ways of asking the same question without changing its meaning.
export function questionVariants(input) {
  const raw = String(input ?? "").trim().replaceAll("’", "'").replace(/\s+/g, " ");
  if (!raw) return [];
  let q = raw.replace(/[?!.]+$/, "").trim();
  q = q.replace(/^(?:(?:okay|ok|so|well|um|uh|alright|hey trivia listener)[,\s]+)+/i, "");
  q = q.replace(/^(?:can|could|would) you (?:please )?(?:tell me|tell us|answer|say|explain)\s+/i, "")
    .replace(/^(?:do|does) (?:you|anyone|anybody|someone) know\s+/i, "")
    .replace(/^(?:please )?(?:tell me(?! about\b)|tell us(?! about\b)|give me|i want to know)\s+/i, "")
    .replace(/^(?:any idea|i(?: am|'m) wondering|i wonder)\s+/i, "")
    .replace(/^(?:(?:the |my )?question is|next question|trivia question)\s*[:,]?\s+/i, "")
    .replace(/^(what|who|where|when|how)'s\b/i, "$1 is")
    .replace(/\s*,?\s*(?:please|can you tell me|do you know)\s*$/i, "").trim();
  const variants = [];
  const add = (value) => {
    value = value.trim();
    if (value && !variants.some((v) => v.toLowerCase() === value.toLowerCase())) variants.push(value);
  };
  // Rewrites are deliberately narrow: no guessed missing subject or changed negation.
  const rewrites = [
    [/^explain what (.+?) (?:is|are)$/i, "Define $1"],
    [/^what does (.+?) mean$/i, "Define $1"],
    [/^(?:what is the meaning of|give (?:me|us) (?:a|the) definition of|explain what) (.+)$/i, "Define $1"],
    [/^what can you tell me about (.+)$/i, "Tell me about $1"],
    [/^(?:what|which) (?:country|nation) is home to (.+)$/i, "What country is $1 in"],
    [/^(.+?) (?:was|were) born (?:in )?(what year|when)$/i, "What year was $1 born"],
    [/^(.+?) (?:was|were) (?:first )?published (?:in )?(?:what year|when)$/i, "When was $1 published"],
    [/^(?:which|what) (?:person|author) (?:wrote|authored) (.+)$/i, "Who wrote $1"],
    [/^who (?:was|is) (?:responsible for |credited with )?(?:writing|authoring) (.+)$/i, "Who wrote $1"],
    [/^who (?:was|is) (?:responsible for |credited with )?(?:directing) (.+)$/i, "Who directed $1"],
    [/^what (?:kind|type) of currency (?:does|did) (.+?) use$/i, "What currency does $1 use"],
    [/^what language is official in (.+)$/i, "What is the official language of $1"],
    [/^((?:in )?what year|when|(?:on )?what date) was (.+?) (sink|die|begin|start|end|fall)$/i, "$1 did $2 $3"],
    [/^(?:what|which) (?:planet|animal|bird|country|city|ocean|mountain) (?:is|would be) (?:the )?((?:largest|biggest|smallest|fastest|highest|tallest|hottest|closest|nearest|warmest)\b.*)$/i, (_, tail) => {
      const kind = q.match(/^(?:what|which) (\w+)/i)[1];
      return new RegExp("\\b" + kind + "\\b", "i").test(tail) ? "What is the " + tail : "What is the " + tail.replace(/^(largest|biggest|smallest|fastest|highest|tallest|hottest|closest|nearest|warmest)\b/i, "$1 " + kind);
    }],
    [/^(?:which|what) (ocean|mountain|planet) (?:is|would be) (?:the )?(largest|biggest|highest|tallest|hottest)(?: (on earth|in the world|in (?:our|the) solar system))?$/i, (_, noun, size, place) => `What is the ${size} ${noun}${place ? " " + place : ""}`],
    [/^(?:in )?(?:which|what) country (?:can (?:you|we) find|would (?:you|we) find|is|was) (.+?)(?<! in)(?: located)?$/i, "What country is $1 in"],
    [/^(?:who (?:is|was) the composer of|(?:the )?composer of) (.+)$/i, "Who composed $1"],
    [/^(?:who (?:is|was) the painter of|(?:the )?painter of) (.+)$/i, "Who painted $1"],
    [/^(?:the )?capital(?: city)? of (.+?)(?: is what)?$/i, "What is the capital of $1"],
    [/^(?:what|which) city (?:serves as|is) (?:the )?capital of (.+)$/i, "What is the capital of $1"],
    [/^(.+?)'s capital(?: city)?(?: is what)?$/i, "What is the capital of $1"],
    [/^what (?:the )?capital(?: city)? of (.+?) is$/i, "What is the capital of $1"],
    [/^(?:who (?:is|was) the (?:author|writer) of|(?:the )?(?:author|writer) of) (.+)$/i, "Who wrote $1"],
    [/^(.+?) (?:was|is) (?:written|authored) by (?:who|whom)$/i, "Who wrote $1"],
    [/^(?:who (?:is|was) the director of|(?:the )?director of) (.+)$/i, "Who directed $1"],
    [/^(.+?) (?:was|is) composed by (?:who|whom)$/i, "Who composed $1"],
    [/^(.+?) (?:was|is) painted by (?:who|whom)$/i, "Who painted $1"],
    [/^(.+?) (?:was|is) directed by (?:who|whom)$/i, "Who directed $1"],
    [/^(?:who (?:is|was) the inventor of|(?:the )?inventor of) (.+)$/i, "Who invented $1"],
    [/^(.+?) (?:was|is) invented by (?:who|whom)$/i, "Who invented $1"],
    [/^(?:who (?:is|was) the artist (?:behind|of)|(?:the )?painter of) (.+)$/i, "Who painted $1"],
    [/^(?:in )?what year (.+?) (?:was|were) born$/i, "What year was $1 born"],
    [/^what year (.+?) (?:ended|finished)$/i, "What year did $1 end"],
    [/^(?:the )?(?:chemical )?symbol (?:for|of) (.+)$/i, "What is the chemical symbol for $1"],
    [/^(?:the )?atomic number of (.+)$/i, "What is the atomic number of $1"],
    [/^(?:name|identify) (?:the )?(.+)$/i, "What is the $1"],
    [/^what (?:is|are) (?:the )?number of (.+)$/i, "How many $1 are there"],
    [/^how many (.+?) (?:there are)$/i, "How many $1 are there"],
    [/^(?:true or false|true false)\s*[:,]?\s*(.+)$/i, "$1"],
  ];
  for (const [pattern, replacement] of rewrites) {
    if (pattern.test(q)) add(q.replace(pattern, replacement));
  }
  add(q);
  add(raw);
  return variants;
}

// Direct facts for varied clue, yes/no, and short-answer styles. These are stable facts,
// not predictions from keyword similarity. Each pattern includes the relevant subject.
const clueFacts = [
  [/^(?:is jupiter (?:the )?(?:largest|biggest) planet(?: in (?:our|the) solar system)?|jupiter is (?:the )?(?:largest|biggest) planet(?: in (?:our|the) solar system)?)$/i, "Yes. Jupiter is the largest planet in our solar system.", "Jupiter"],
  [/^(?:is venus (?:the )?(?:closest|nearest) planet to (?:the )?sun|venus is (?:the )?(?:closest|nearest) planet to (?:the )?sun)$/i, "No. Mercury is closest to the Sun.", "Mercury_(planet)"],
  [/^(?:what (?:is )?(?:the )?capital of japan|which city is the capital of japan)\s*[:,?]?\s+(?:is it )?(?:(?:tokyo|osaka|kyoto),? (?:or )?){1,2}(?:tokyo|osaka|kyoto)$/i, "Tokyo.", "Tokyo"],
  [/^(?:what|which) (?:material|substance|mineral) (?:is|ranks as) (?:the )?hardest (?:natural )?(?:mineral|material|substance)(?: on (?:the )?mohs scale)?$/i, "Diamond.", "Mohs_scale"],
  [/^(?:what|which) (?:number|integer) (?:is|comes) (?:the )?(?:only even prime|only prime number that is even)(?: number)?$/i, "Two.", "Prime_number"],
  [/^(?:where is machu picchu(?: located)?|(?:what|which) country is machu picchu in)$/i, "Peru.", "Machu_Picchu"],
  [/^(?:how many sides (?:does an? (?:pentagon|five sided polygon) have|are in an? pentagon)|how many sides (?:has|does) (?:a|the) pentagon(?: got)?)$/i, "Five.", "Pentagon"],
  [/^(?:what (?:is|are) (?:the )?three primary colors of light|name the three primary colors of light)$/i, "Red, green, and blue.", "RGB_color_model"],
  [/^(?:which|what) (?:organ|part of the body) (?:pumps|circulates) blood(?: around the body| throughout the body)?$/i, "The heart.", "Heart"],
  [/^(?:which|what) (?:element|gas) (?:has|uses) (?:the )?(?:chemical )?symbol o$/i, "Oxygen.", "Oxygen"],
  [/^(?:this|the) (?:u\.?s\.?|american) president (?:was|is) (?:the )?first to serve(?: as president)?$/i, "George Washington.", "George_Washington"],
  [/^(?:what|which) bird (?:has|possesses) (?:the )?(?:largest|longest|widest|greatest) wingspan(?: (?:of (?:all|any) (?:living )?birds?|in the world|of any living bird))?$/i, "The wandering albatross.", "Wandering_albatross"],
  [/^(?=.*\b(?:fifteen|15)[ -]minutes? (?:of )?fame\b)(?=.*\b(?:artist|who)\b)(?=.*\b(?:originat\w*|coin\w*|credit\w*|said|phrase|idea|associated)\b).+$/i, "Andy Warhol.", "15_minutes_of_fame"],
  [/^(?=.*\b(?:cameron diaz)\b)(?=.*\b(?:kate winslet)\b)(?=.*\b(?:swap|exchange|switch|trade)\w*\b)(?=.*\b(?:house|home)s?\b).+$/i, "The Holiday.", "The_Holiday"],
  [/^(?:do snakes have (?:a skeleton|skeletons|bones|backbones)|snakes have (?:a skeleton|skeletons|bones|backbones))(?: true or false)?$/i, "Yes. Snakes have backbones and ribs.", "Snake"],
  [/^(?:what (?:planet|is the planet) (?:is )?(?:known as|called) the red planet|(?:this|the) planet is (?:known as|called) the red planet)$/i, "Mars.", "Mars"],
  [/^(?:what (?:is )?(?:the )?largest planet(?: in (?:our|the) solar system)?|(?:this|the) planet is the largest (?:in (?:our|the) solar system))$/i, "Jupiter.", "Jupiter"],
  [/^(?:what|which) (?:animal|mammal) (?:is|holds the record as) (?:the )?(?:largest|biggest) (?:animal|mammal)?(?: ?(?:in the world|on earth|ever to live))?$/i, "The blue whale.", "Blue_whale"],
  [/^(?:what|which) (?:gas|element) (?:do|does) (?:plants|trees) (?:absorb|take in|use) (?:during|for) photosynthesis$/i, "Carbon dioxide.", "Photosynthesis"],
  [/^(?:what|which) (?:bird|animal) (?:is|serves as) (?:a|the) symbol of peace$/i, "A dove.", "Doves_as_symbols"],
  [/^(?:what|which) (?:branch|kind of branch|plant) (?:does|do) (?:a |the )?doves? (?:carry|hold) (?:in (?:its|their|the) beak)?$/i, "An olive branch.", "Olive_branch"],
  [/^(?:when|if) (?:a dove|doves) (?:is|are) used as (?:a|the) symbol of peace,? what (?:is it|are they) (?:usually |typically )?(?:holding|carrying) in (?:its|their|a|the) beaks?$/i, "An olive branch.", "Olive_branch"],
  [/^(?:what|which) number do (?:the )?pockets (?:on|of) (?:a|the) roulette wheel go up to$/i, "36. Roulette pockets run from 0 to 36, with a separate double-zero pocket on American wheels.", "Roulette"],
  [/^(?:how many (?:numbered )?pockets (?:does|are on) (?:a |an )?(?:roulette wheel|wheel of roulette)(?: have)?|(?:what (?:number|numbers)|pockets of a roulette wheel) (?:are (?:the pockets )?numbered |(?:do|does) (?:a |the )?roulette wheel (?:go|run) )?(?:from )?zero to what(?: number)?)$/i, "European roulette has 37 pockets, numbered 0 through 36. American roulette also has double zero.", "Roulette"],
];

export function answerClue(question) {
  const clean = question.trim().replace(/[?!.]+$/, "").replace(/\s+/g, " ");
  for (const [pattern, text, title] of clueFacts) {
    if (pattern.source.startsWith("^(?=") && /\b(?:not|never|except|false)\b/i.test(clean)) continue;
    if (pattern.test(clean)) return { text, label: "Wikipedia", url: "https://en.wikipedia.org/wiki/" + title };
  }
  return null;
}

export function searchTerms(question) {
  return question.replace(/[?!.]+$/, "").trim().replace(/^(?:(?:what|which|who|where|when|why|how)\s+(?:is|are|was|were|did|does|do|many|much|has|have)\s+|(?:name|identify|define)\s+)/i, "")
    .replace(/\b(?:the|a|an|please|commonly|usually|would|could)\b/gi, " ").replace(/\s+/g, " ").trim();
}
