export function openKnowledgeDatabase(base = document.baseURI) {
  const info = fetch(new URL("api/knowledge", base), { signal: AbortSignal.timeout?.(800) })
    .then((response) => response.ok ? response.json() : null)
    .then((data) => Number.isInteger(data?.topics) && Number.isInteger(data.facts) ? data : null)
    .catch(() => null);

  return {
    info,
    async lookup(question, relation, signal) {
      const available = await info;
      if (!available || signal.aborted) return null;
      try {
        const result = await fetch(new URL("api/answer", base), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.any([signal, AbortSignal.timeout(550)]),
          body: JSON.stringify({
            question,
            entity: relation?.entityName,
            properties: relation?.properties,
            yearOnly: relation?.yearOnly,
          }),
        });
        return result.ok ? (await result.json()).answer : null;
      } catch {
        return null;
      }
    },
  };
}
