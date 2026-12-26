import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { collectCredits, FALLBACK_CONTRIBUTOR } from "./credits.mjs";

const dirs = [];

function tempDb() {
  const dir = mkdtempSync(path.join(tmpdir(), "kamus-credits-"));
  dirs.push(dir);
  return path.join(dir, "t.sqlite");
}

function open(file) {
  return new DatabaseSync(file);
}

function schema(db, { names = false } = {}) {
  const extra = names ? ", contributor_name TEXT" : "";
  db.exec(`
    CREATE TABLE words (
      id TEXT PRIMARY KEY, lemma TEXT, word_type TEXT, status TEXT${extra}
    );
    CREATE TABLE meanings (
      id TEXT PRIMARY KEY, word_id TEXT, status TEXT${extra}
    );
    CREATE TABLE meaning_translations (
      id TEXT PRIMARY KEY, meaning_id TEXT${extra}
    );
    CREATE TABLE examples (
      id TEXT PRIMARY KEY, meaning_id TEXT, status TEXT${extra}
    );
    CREATE TABLE word_variants (
      id TEXT PRIMARY KEY, word_id TEXT, form TEXT${extra}
    );
    CREATE TABLE pronunciations (
      id TEXT PRIMARY KEY, word_id TEXT, status TEXT${extra}
    );
  `);
}

test.after(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

test("sqlite tanpa contributor_name fallback ke Warga Sambas", () => {
  const db = open(tempDb());
  schema(db);
  db.exec(`
    INSERT INTO words VALUES ('w1', 'adat', 'word', 'published');
    INSERT INTO meanings VALUES ('m1', 'w1', 'published');
  `);
  const credits = collectCredits(db, ["w1"]);
  db.close();
  assert.deepEqual(credits.contributors, [FALLBACK_CONTRIBUTOR]);
  assert.equal(credits.contributorCount, 1);
  assert.equal(credits.fallback, true);
  assert.deepEqual(credits.contribByWord.w1 ?? [], []);
});

test("nama unik diurutkan, Anonim dan Pengimpor Data CSV dibuang", () => {
  const db = open(tempDb());
  schema(db, { names: true });
  db.exec(`
    INSERT INTO words VALUES
      ('w1', 'adat', 'word', 'published', 'Siti Aminah'),
      ('w2', 'batu', 'word', 'published', 'Budi'),
      ('w3', 'cuci', 'word', 'published', 'Anonim'),
      ('w4', 'dari', 'word', 'published', 'Pengimpor Data CSV'),
      ('w5', 'enak', 'word', 'published', 'Siti Aminah'),
      ('w6', 'fig', 'ungkapan', 'published', 'Harus Hilang'),
      ('w7', 'guru', 'word', 'draft', 'Juga Hilang');
    INSERT INTO meanings VALUES
      ('m1', 'w1', 'published', 'Siti Aminah'),
      ('m2', 'w2', 'published', 'Budi');
  `);
  const credits = collectCredits(db, ["w1", "w2", "w3", "w4", "w5"]);
  db.close();
  assert.deepEqual(credits.contributors, ["Budi", "Siti Aminah"]);
  assert.equal(credits.contributorCount, 2);
  assert.equal(credits.fallback, false);
  assert.ok(!credits.contributors.includes("Anonim"));
  assert.ok(!credits.contributors.includes("Pengimpor Data CSV"));
  assert.ok(!credits.contributors.includes("Harus Hilang"));
});

test("nomor lemma cocok daftar, anak ikut, kosong tanpa superscript", () => {
  const db = open(tempDb());
  schema(db, { names: true });
  db.exec(`
    INSERT INTO words VALUES
      ('w1', 'adat', 'word', 'published', 'Siti Aminah'),
      ('w2', 'batu', 'word', 'published', NULL),
      ('w3', 'cuci', 'word', 'published', 'Anonim');
    INSERT INTO meanings VALUES
      ('m1', 'w1', 'published', 'Siti Aminah'),
      ('m2', 'w2', 'published', 'Budi'),
      ('m3', 'w3', 'published', NULL);
    INSERT INTO examples VALUES
      ('e1', 'm1', 'published', 'Citra');
    INSERT INTO meaning_translations VALUES
      ('t1', 'm2', 'Budi');
    INSERT INTO word_variants VALUES
      ('v1', 'w2', 'batuk', 'Dewi');
    INSERT INTO pronunciations VALUES
      ('p1', 'w1', 'published', 'Eka');
  `);
  const credits = collectCredits(db, ["w1", "w2", "w3"]);
  db.close();
  assert.deepEqual(credits.contributors, [
    "Budi",
    "Citra",
    "Dewi",
    "Eka",
    "Siti Aminah",
  ]);
  assert.deepEqual(credits.contribByWord.w1, [2, 4, 5]);
  assert.deepEqual(credits.contribByWord.w2, [1, 3]);
  assert.deepEqual(credits.contribByWord.w3 ?? [], []);
});

test("setelah saring daftar kosong fallback Warga Sambas", () => {
  const db = open(tempDb());
  schema(db, { names: true });
  db.exec(`
    INSERT INTO words VALUES
      ('w1', 'adat', 'word', 'published', 'Anonim'),
      ('w2', 'batu', 'word', 'published', '  ');
    INSERT INTO meanings VALUES ('m1', 'w1', 'published', 'Pengimpor Data CSV');
  `);
  const credits = collectCredits(db, ["w1", "w2"]);
  db.close();
  assert.deepEqual(credits.contributors, [FALLBACK_CONTRIBUTOR]);
  assert.equal(credits.fallback, true);
  assert.deepEqual(credits.contribByWord.w1 ?? [], []);
});

test("kolom anak absen dan baris unpublished tidak masuk kredit", () => {
  const db = open(tempDb());
  db.exec(`
    CREATE TABLE words (
      id TEXT PRIMARY KEY, lemma TEXT, word_type TEXT, status TEXT, contributor_name TEXT
    );
    CREATE TABLE meanings (
      id TEXT PRIMARY KEY, word_id TEXT, status TEXT
    );
    CREATE TABLE meaning_translations (
      id TEXT PRIMARY KEY, meaning_id TEXT
    );
    CREATE TABLE examples (
      id TEXT PRIMARY KEY, meaning_id TEXT, status TEXT
    );
    CREATE TABLE word_variants (
      id TEXT PRIMARY KEY, word_id TEXT, form TEXT
    );
    CREATE TABLE pronunciations (
      id TEXT PRIMARY KEY, word_id TEXT, status TEXT
    );
    INSERT INTO words VALUES ('w1', 'adat', 'word', 'published', 'Siti Aminah');
    INSERT INTO meanings VALUES ('m1', 'w1', 'published');
  `);
  const credits = collectCredits(db, ["w1"]);
  db.close();
  assert.deepEqual(credits.contributors, ["Siti Aminah"]);
  assert.deepEqual(credits.contribByWord.w1, [1]);
});

test("makna unpublished dan contoh draft tidak menambah nama", () => {
  const db = open(tempDb());
  schema(db, { names: true });
  db.exec(`
    INSERT INTO words VALUES ('w1', 'adat', 'word', 'published', 'Siti Aminah');
    INSERT INTO meanings VALUES
      ('m1', 'w1', 'published', NULL),
      ('m2', 'w1', 'draft', 'Draft Author');
    INSERT INTO examples VALUES
      ('e1', 'm1', 'draft', 'Draft Example');
    INSERT INTO pronunciations VALUES
      ('p1', 'w1', 'draft', 'Draft Ipa');
    INSERT INTO meaning_translations VALUES
      ('t1', 'm2', 'Draft Trans');
  `);
  const credits = collectCredits(db, ["w1"]);
  db.close();
  assert.deepEqual(credits.contributors, ["Siti Aminah"]);
});

test("nama hanya dari kata di wordIds PDF", () => {
  const db = open(tempDb());
  schema(db, { names: true });
  db.exec(`
    INSERT INTO words VALUES
      ('w1', 'adat', 'word', 'published', 'Siti Aminah'),
      ('w2', 'batu', 'word', 'published', 'Tidak Tampil');
    INSERT INTO meanings VALUES
      ('m1', 'w1', 'published', NULL),
      ('m2', 'w2', 'published', 'Tidak Tampil');
  `);
  const credits = collectCredits(db, ["w1"]);
  db.close();
  assert.deepEqual(credits.contributors, ["Siti Aminah"]);
  assert.deepEqual(credits.contribByWord.w1, [1]);
  assert.equal(credits.contribByWord.w2, undefined);
});
