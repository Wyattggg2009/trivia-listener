// Optional Python knowledge API. Static hosting still supports built-in and web answers.
async function jsonRequest(url, options = {}, timeout = 800, parent, fetcher = fetch) {
  if (parent?.aborted) return null;
  const controller = new AbortController();
  const cancel = () => controller.abort();
  parent?.addEventListener("abort", cancel, { once: true });
  const timer = setTimeout(cancel, timeout);
  try {
    const response = await fetcher(url, { ...options, signal: controller.signal });
    if (!response.ok || !response.headers.get("content-type")?.includes("application/json")) return null;
    const data = await response.json();
    return controller.signal.aborted ? null : data;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    parent?.removeEventListener("abort", cancel);
  }
}

export function openKnowledgeDatabase(base = document.baseURI, fetcher = fetch) {
  const info = jsonRequest(new URL("api/knowledge", base), {}, 800, undefined, fetcher)
    .then((data) => Number.isInteger(data?.topics) && data.topics >= 0
      && Number.isInteger(data?.facts) && data.facts >= 0 ? data : null);

  return {
    info,
    async lookup(question, relation, signal) {
      if (signal?.aborted || !await info || signal?.aborted) return null;
      const data = await jsonRequest(new URL("api/answer", base), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          entity: relation?.entityName,
          properties: relation?.properties,
          yearOnly: relation?.yearOnly,
        }),
      }, 550, signal, fetcher);
      const answer = data?.answer;
      if (typeof answer?.text !== "string" || !answer.text.trim()) return null;
      return answer;
    },
  };
}
