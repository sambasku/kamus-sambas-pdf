// Kredit PDF dari sqlite dataset. Nama tampilan saja, tanpa user id.

export const FALLBACK_CONTRIBUTOR = "Warga Sambas";

const HIDDEN_NAMES = new Set(["Anonim", "Pengimpor Data CSV"]);

function tableHasColumn(db, table, column) {
  return db.prepare(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);
}

function cleanName(value) {
  if (value == null) return null;
  const name = String(value).trim();
  if (!name || HIDDEN_NAMES.has(name)) return null;
  return name;
}

function addName(byWord, wordId, raw) {
  const name = cleanName(raw);
  if (!name) return;
  let set = byWord.get(wordId);
  if (!set) {
    set = new Set();
    byWord.set(wordId, set);
  }
  set.add(name);
}

function fallbackResult() {
  return {
    contributors: [FALLBACK_CONTRIBUTOR],
    contributorCount: 1,
    contribByWord: {},
    fallback: true,
  };
}

/**
 * Kumpulkan nama kontributor untuk kata yang tampil di PDF.
 * @param {import("node:sqlite").DatabaseSync} db
 * @param {Iterable<string>} wordIds
 */
export function collectCredits(db, wordIds) {
  if (!tableHasColumn(db, "words", "contributor_name")) return fallbackResult();

  const ids = new Set(wordIds);
  const byWord = new Map();

  for (const row of db.prepare(`
    SELECT id, contributor_name FROM words
    WHERE status = 'published' AND word_type != 'ungkapan'
  `).all()) {
    if (ids.has(row.id)) addName(byWord, row.id, row.contributor_name);
  }

  if (tableHasColumn(db, "meanings", "contributor_name")) {
    for (const row of db.prepare(`
      SELECT word_id, contributor_name FROM meanings WHERE status = 'published'
    `).all()) {
      if (ids.has(row.word_id)) addName(byWord, row.word_id, row.contributor_name);
    }
  }

  if (tableHasColumn(db, "meaning_translations", "contributor_name")) {
    for (const row of db.prepare(`
      SELECT m.word_id, t.contributor_name
      FROM meaning_translations t
      JOIN meanings m ON m.id = t.meaning_id AND m.status = 'published'
    `).all()) {
      if (ids.has(row.word_id)) addName(byWord, row.word_id, row.contributor_name);
    }
  }

  if (tableHasColumn(db, "examples", "contributor_name")) {
    for (const row of db.prepare(`
      SELECT m.word_id, e.contributor_name
      FROM examples e
      JOIN meanings m ON m.id = e.meaning_id AND m.status = 'published'
      WHERE e.status = 'published'
    `).all()) {
      if (ids.has(row.word_id)) addName(byWord, row.word_id, row.contributor_name);
    }
  }

  if (tableHasColumn(db, "word_variants", "contributor_name")) {
    for (const row of db.prepare(`
      SELECT word_id, contributor_name FROM word_variants
    `).all()) {
      if (ids.has(row.word_id)) addName(byWord, row.word_id, row.contributor_name);
    }
  }

  if (tableHasColumn(db, "pronunciations", "contributor_name")) {
    for (const row of db.prepare(`
      SELECT word_id, contributor_name FROM pronunciations WHERE status = 'published'
    `).all()) {
      if (ids.has(row.word_id)) addName(byWord, row.word_id, row.contributor_name);
    }
  }

  const names = [...new Set([...byWord.values()].flatMap((set) => [...set]))];
  names.sort((a, b) => a.localeCompare(b, "id", { sensitivity: "accent" }));
  if (names.length === 0) return fallbackResult();

  const index = new Map(names.map((name, i) => [name, i + 1]));
  const contribByWord = {};
  for (const id of ids) {
    const set = byWord.get(id);
    contribByWord[id] = set
      ? [...set].map((name) => index.get(name)).sort((a, b) => a - b)
      : [];
  }

  return {
    contributors: names,
    contributorCount: names.length,
    contribByWord,
    fallback: false,
  };
}
