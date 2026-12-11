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

## Expanded browser edition

The optional expanded edition includes short leads from main-namespace Simple English Wikipedia topics in the same source dump, without the standard edition's 100,000-topic cap. Redirects point to indexed topics. Disambiguation pages, pages without a usable lead, and list-style indexes are omitted. This is an encyclopedia index with article introductions, not a full-text mirror. Article links retain revision IDs; excerpts remain licensed under CC BY-SA 4.0. It carries the same CC0 Wikidata fact rows as the standard edition. The download happens only if selected; the reader keeps one edition open at a time.

After getting the source dump and installing the parser, build and package an expanded edition:

```sh
python3 -m scripts.build_knowledge \
  --wikipedia-dump simplewiki-latest-pages-articles.xml.bz2 \
  --reuse-facts data/knowledge.sqlite.gz --snapshot YYYY-MM-DD \
  --limit 1000000 --summary-limit 460 --output /tmp/encyclopedia.sqlite.gz
python3 scripts/pack_encyclopedia.py /tmp/encyclopedia.sqlite.gz data/expanded
python3 scripts/build_browser.py
```

The manifest reports the exact snapshot date, topic count, and download size. The *.part files are sequential pieces of the same gzip stream. Online mode is separate and searches the complete live English Wikipedia index or Wikidata for individual questions.
