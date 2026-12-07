# Knowledge database

The app opens `data/knowledge.sqlite.gz` with Python’s standard library. The download in the app is the same database as an uncompressed SQLite file. The lookup opens it read-only. It stores public knowledge and has no table for user questions or recordings.

## Sources

- The SQLite snapshot includes 100,000 selected article leads from the Simple English Wikipedia article dump, last modified December 2, 2026. The excerpts are trimmed and converted to plain text. Each row retains the article title and revision ID for attribution to its contributors. The text is available under CC BY-SA 4.0. [Article dump](https://dumps.wikimedia.org/simplewiki/latest/simplewiki-latest-pages-articles.xml.bz2) · [License](https://creativecommons.org/licenses/by-sa/4.0/)
- The snapshot samples Wikidata’s best-ranked capital, language, and currency claims for sovereign states. It also includes city countries, film directors, and novel authors. Wikidata structured data is published under CC0. [Wikidata data access](https://www.wikidata.org/wiki/Wikidata:Data_access) · [CC0](https://creativecommons.org/publicdomain/zero/1.0/)

## Tables

| Table | Contents |
| --- | --- |
| `article` | Article title, normalized title, lead excerpt, and source revision ID |
| `alias` | Normalized redirect titles and the articles they identify |
| `fact` | Subject label, Wikidata item ID, Wikidata property ID, and value label |
| `metadata` | Snapshot date and counts |

## Rebuild

Install `mwparserfromhell==0.7.2` in the Python environment used to build the snapshot. The app server itself uses the standard library.

```sh
python3 -m scripts.build_knowledge \
  --wikipedia-dump simplewiki-latest-pages-articles.xml.bz2 \
  --wikidata countries.json cities.json films.json novels.json \
  --snapshot YYYY-MM-DD
```

The builder needs the Simple English Wikipedia XML dump and Wikidata Query Service JSON responses with the variables `item`, `itemLabel`, `prop`, `value`, and `valueLabel`. Query each category using the desired Wikidata item type and property. Use the Wikidata label service with English labels. The bundled snapshot used sovereign states (`Q3624078`) for capitals (`P36`), official languages (`P37`), and currencies (`P38`). It also used bounded samples of cities (`Q515`, `P17`), films (`Q11424`, `P57`), and novels (`Q8261`, `P50`). The snapshot dates reflect downloaded data and counts can change on rebuild.
