const noaa = "https://www.noaa.gov/office-of-general-counsel/gc-international-section/rms-titanic-history-and-significance";
const loc = "https://guides.loc.gov/titanic";
const coastGuard = "https://www.navcen.uscg.gov/where-did-the-rms-titanic-actually-hit-iceberg";
const wiki = title => `https://en.wikipedia.org/wiki/${title}`;
const ship = "(?:(?:r m s|rms) )?titanic";
const when = "(?:when|(?:in )?what year|(?:on )?what date|what day)";
const eventSinks = new RegExp(`^${when} (?:(?:did|was) (?:the )?${ship} (?:sink|sinks|sank|sunk|go down)|(?:the )?${ship} (?:sink|sank|went down)|was (?:the )?sinking of (?:the )?${ship})$`);
const launched = new RegExp(`^${when} (?:was|did) (?:the )?${ship} (?:launched|launch)$`);
const collision = new RegExp(`^${when} did (?:the )?${ship} (?:hit|strike) (?:an|the) iceberg$`);
const records = [
  [eventSinks,"April 15, 1912","It struck an iceberg on April 14 and sank the next morning.","Library of Congress",loc,"1912"],
  [new RegExp(`^where did (?:the )?${ship} sink$`),"The North Atlantic Ocean, southeast of Newfoundland.","The ship struck an iceberg during its maiden voyage.","U.S. Coast Guard",coastGuard,"North Atlantic Ocean"],
  [launched,"May 31, 1911","The ship’s maiden voyage began in April 1912.","NOAA",noaa,"1911"],
  [collision,"April 14, 1912","It sank in the early hours of April 15.","U.S. Coast Guard",coastGuard,"1912"],
  [new RegExp(`^why did (?:the )?${ship} sink$`),"It struck an iceberg.","The collision breached multiple watertight compartments.","NOAA",noaa,"iceberg"],
  [new RegExp(`^${when} did (?:the )?berlin wall (?:fall|come down)$`),"November 9, 1989","East Germany opened the crossings that night.","Wikipedia",wiki("Fall_of_the_Berlin_Wall"),"1989"],
  [new RegExp(`^${when} (?:was (?:the )?attack on pearl harbor|was pearl harbor attacked|did (?:the )?attack on pearl harbor happen)$`),"December 7, 1941","The attack brought the United States into World War II.","Wikipedia",wiki("Attack_on_Pearl_Harbor"),"1941"],
  [new RegExp(`^${when} did (?:world war i|world war one|world war 1|wwi|ww1) (?:begin|start)$`),"July 28, 1914","Austria-Hungary declared war on Serbia.","Wikipedia",wiki("World_War_I"),"1914"],
  [new RegExp(`^${when} did (?:world war i|world war one|world war 1|wwi|ww1) (?:end|finish)$`),"November 11, 1918","The armistice ended the fighting; the peace treaties came later.","Wikipedia",wiki("Armistice_of_11_November_1918"),"1918"],
  [new RegExp(`^${when} did (?:world war ii|world war two|world war 2|wwii|ww2) (?:begin|start)$`),"September 1, 1939","This is the conventional start date in Europe, when Germany invaded Poland.","Wikipedia",wiki("World_War_II"),"1939"],
  [new RegExp(`^${when} (?:was (?:the )?(?:u s )?declaration of independence adopted|did (?:the )?continental congress adopt (?:the )?declaration of independence)$`),"July 4, 1776","Adoption and signing weren’t the same event.","Wikipedia",wiki("United_States_Declaration_of_Independence"),"1776"],
];
export function eventFact(input) {
  for (const [re, answer, detail, label, url, term] of records) {
    if (re.test(input)) return { text: /^(?:in )?what year\b/.test(input) ? term + "." : answer + ".", detail, label, url, term };
  }
  return null;
}

const checks = {
  sink: /\b(?:sank|sunk|foundered|went down)\b/i,
  die: /\b(?:died|death|passed away)\b/i,
  start: /\b(?:began|started|commenced|broke out)\b/i,
  begin: /\b(?:began|started|commenced|broke out)\b/i,
  end: /\b(?:ended|concluded|ceased|finished)\b/i,
  fall: /\b(?:fell|fall|opened|came down)\b/i,
};
export function eventEvidence(question, title, text) {
  if (!/^(?:when|(?:in )?what year|(?:on )?what date|what day)\b/i.test(question)) return true;
  if (!/\b(?:[12]\d{3}|\d{1,2}(?:st|nd|rd|th)? century)\b/i.test(text)) return false;
  const event = question.match(/^(?:when|(?:in )?what year|(?:on )?what date|what day) (?:did|was) (?:the )?(.+?) (sink|die|start|begin|end|fall)[?!.]*$/i);
  if (!event) return true;
  const normalize = s => String(s ?? "").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  const reference = normalize(title);
  const subject = normalize(event[1]).replace(/^(?:rms|hms|uss|the) /,"");
  if (!checks[event[2].toLowerCase()].test(text) || !` ${reference} `.includes(` ${subject} `)) return false;
  if (/\b(?:television|film|documentary|novel|series|game|soundtrack)\b/i.test(subject)) return true;
  return !/\b(?:television|film|documentary|novel|series|game|soundtrack)\b/i.test(reference + " " + text);
}
