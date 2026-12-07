// Original, dry meta-comedy commentary. The factual answer always comes first.
export function narrateAnswer(result, count = 0) {
  const spoken = result.spoken ?? result.text;
  if (result.generated) return spoken + " The machine has made a suggestion. Not a discovery.";
  if (result.excerpt) return spoken + " A clue, rather than a conclusion. How inconvenient.";
  if (!result.url) return spoken + " The answer appears to have taken a different corridor.";
  const lines = [
    "And thus, an entirely unnecessary amount of suspense was resolved.",
    "The computer has fulfilled its one exceedingly specific responsibility.",
    "A fact. Remarkable. We shall now proceed as though this was always the plan.",
    "At this point, the program congratulated itself. Nobody had asked it to.",
    "One question answered. The universe remained largely unaffected.",
    "The answer was correct, or so the evidence suggested. A refreshing development."
  ];
  return spoken + " " + lines[((count % lines.length) + lines.length) % lines.length];
}
