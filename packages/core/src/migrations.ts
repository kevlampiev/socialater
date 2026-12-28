export interface Migration { version: number; name: string; sql: string }

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'init',
    sql: `
CREATE TABLE person (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  group_key TEXT,
  stage TEXT NOT NULL DEFAULT 'friend',
  cadence_days INTEGER NOT NULL DEFAULT 90,
  last_contact_at TEXT,
  next_contact_at TEXT,
  status TEXT NOT NULL DEFAULT 'active',
  notes TEXT NOT NULL DEFAULT '',
  how_met TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE channel (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  value TEXT NOT NULL DEFAULT '',
  label TEXT NOT NULL DEFAULT '',
  is_primary INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX idx_channel_person ON channel(person_id);

CREATE TABLE birthday (
  person_id INTEGER PRIMARY KEY REFERENCES person(id) ON DELETE CASCADE,
  day INTEGER NOT NULL,
  month INTEGER NOT NULL,
  year INTEGER,
  source TEXT NOT NULL DEFAULT 'manual',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE touch (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  at TEXT NOT NULL DEFAULT (datetime('now')),
  channel TEXT NOT NULL DEFAULT '',
  direction TEXT NOT NULL DEFAULT 'out',
  replied INTEGER NOT NULL DEFAULT 0,
  summary TEXT NOT NULL DEFAULT ''
);
CREATE INDEX idx_touch_person ON touch(person_id);

CREATE TABLE draft (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  person_id INTEGER NOT NULL REFERENCES person(id) ON DELETE CASCADE,
  trigger TEXT NOT NULL DEFAULT '',
  text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  decided_at TEXT
);

CREATE TABLE setting (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`
  },
  {
    version: 2,
    name: 'groups-table',
    sql: `
CREATE TABLE grp (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  sort INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT INTO grp(name, sort) VALUES
  ('Друзья', 10), ('Родня', 20), ('Дача', 30), ('Мост-банк', 40), ('Бронницкий Ювелир', 50),
  ('Уголь', 60), ('НПФ', 70), ('Капиталист', 80), ('КПГ', 90);
ALTER TABLE person ADD COLUMN group_id INTEGER REFERENCES grp(id);
UPDATE person SET group_id = (SELECT id FROM grp WHERE name = CASE person.group_key
   WHEN 'friends' THEN 'Друзья' WHEN 'family' THEN 'Родня' WHEN 'dacha' THEN 'Дача'
   WHEN 'most_bank' THEN 'Мост-банк' WHEN 'bronnitsy_jeweler' THEN 'Бронницкий Ювелир'
   WHEN 'coal' THEN 'Уголь' WHEN 'npf' THEN 'НПФ' WHEN 'kapitalist' THEN 'Капиталист'
   WHEN 'kpg' THEN 'КПГ' END)
 WHERE group_key IS NOT NULL AND group_key <> '';
ALTER TABLE person DROP COLUMN group_key;
`
  }
];
