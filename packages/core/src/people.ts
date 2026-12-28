import type { DB } from './db';
import type { Channel, Group, Person } from '@socialater/shared';

interface PersonRow {
  id: number; full_name: string; group_id: number | null; group_name: string | null; stage: string; cadence_days: number;
  last_contact_at: string | null; next_contact_at: string | null; status: string; notes: string;
  how_met: string; created_at: string; updated_at: string;
}

const PERSON_SELECT = `
  SELECT p.*, g.name AS group_name
  FROM person p LEFT JOIN grp g ON g.id = p.group_id
`;

function hydrate(db: DB, rows: PersonRow[]): Person[] {
  const chans = db.prepare('SELECT * FROM channel ORDER BY person_id, id').all() as unknown as Channel[];
  const bds = db.prepare('SELECT * FROM birthday').all() as unknown as Array<{ person_id: number; day: number; month: number; year: number | null; source: string }>;
  const chBy = new Map<number, Channel[]>();
  for (const c of chans) {
    const arr = chBy.get(c.person_id) ?? [];
    arr.push(c);
    chBy.set(c.person_id, arr);
  }
  const bdBy = new Map<number, { person_id: number; day: number; month: number; year: number | null; source: string }>();
  for (const b of bds) bdBy.set(b.person_id, b);
  return rows.map((r) => ({
    ...r,
    stage: r.stage as Person['stage'],
    channels: chBy.get(r.id) ?? [],
    birthday: bdBy.get(r.id) ?? null
  }));
}

export function listPeople(db: DB): Person[] {
  const rows = db.prepare(`${PERSON_SELECT} ORDER BY lower(p.full_name)`).all() as unknown as PersonRow[];
  return hydrate(db, rows);
}

export function getPerson(db: DB, id: number): Person | null {
  const r = db.prepare(`${PERSON_SELECT} WHERE p.id = ?`).get(id) as unknown as PersonRow | undefined;
  if (!r) return null;
  return hydrate(db, [r])[0] ?? null;
}

export interface PersonPatch {
  full_name?: string; group_id?: number | null; stage?: string; cadence_days?: number;
  notes?: string; how_met?: string; status?: string;
}

export function updatePerson(db: DB, id: number, patch: PersonPatch): Person | null {
  const allowed: Array<keyof PersonPatch> = ['full_name', 'group_id', 'stage', 'cadence_days', 'notes', 'how_met', 'status'];
  const sets: string[] = [];
  const vals: Array<string | number | null> = [];
  for (const k of allowed) {
    if (patch[k] !== undefined) {
      sets.push(`${k} = ?`);
      vals.push(patch[k] as string | number | null);
    }
  }
  if (sets.length) {
    vals.push(id);
    db.prepare(`UPDATE person SET ${sets.join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...vals);
  }
  return getPerson(db, id);
}

// ---------------- группы (редактируемые пользователем) ----------------

export function listGroups(db: DB): Group[] {
  return db.prepare('SELECT id, name, sort FROM grp ORDER BY sort, name').all() as unknown as Group[];
}

export function addGroup(db: DB, name: string): Group {
  const nm = name.trim();
  if (!nm) throw new Error('Пустое название группы');
  const row = db.prepare('SELECT COALESCE(MAX(sort), 0) AS m FROM grp').get() as { m: number };
  const sort = Number(row.m) + 10;
  const r = db.prepare('INSERT INTO grp(name, sort) VALUES (?, ?)').run(nm, sort);
  return { id: Number(r.lastInsertRowid), name: nm, sort };
}

export function renameGroup(db: DB, id: number, name: string): void {
  const nm = name.trim();
  if (!nm) throw new Error('Пустое название группы');
  db.prepare('UPDATE grp SET name = ? WHERE id = ?').run(nm, id);
}

export function deleteGroup(db: DB, id: number): void {
  db.prepare('UPDATE person SET group_id = NULL WHERE group_id = ?').run(id);
  db.prepare('DELETE FROM grp WHERE id = ?').run(id);
}

export function setBirthday(db: DB, personId: number, day: number, month: number, year: number | null, source = 'manual'): void {
  db.prepare(
    `INSERT INTO birthday(person_id, day, month, year, source) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(person_id) DO UPDATE SET day = excluded.day, month = excluded.month, year = excluded.year,
       source = excluded.source, updated_at = datetime('now')`
  ).run(personId, day, month, year as number, source);
}

export function clearBirthday(db: DB, personId: number): void {
  db.prepare('DELETE FROM birthday WHERE person_id = ?').run(personId);
}

export function addChannel(db: DB, personId: number, type: string, value = '', label = ''): number {
  const r = db.prepare('INSERT INTO channel(person_id, type, value, label) VALUES (?, ?, ?, ?)').run(personId, type, value, label);
  return Number(r.lastInsertRowid);
}

export function deleteChannel(db: DB, id: number): void {
  db.prepare('DELETE FROM channel WHERE id = ?').run(id);
}

export function addTouch(db: DB, personId: number, t: { channel?: string; direction?: 'out' | 'in'; summary?: string; at?: string }): number {
  const at = t.at ?? new Date().toISOString();
  const r = db.prepare('INSERT INTO touch(person_id, at, channel, direction, summary) VALUES (?, ?, ?, ?, ?)')
    .run(personId, at, t.channel ?? '', t.direction ?? 'out', t.summary ?? '');
  db.prepare(`UPDATE person SET last_contact_at = ?, updated_at = datetime('now') WHERE id = ?`).run(at, personId);
  return Number(r.lastInsertRowid);
}

export interface BirthdayItem { person: Person; daysUntil: number; age: number | null }
export interface OverdueItem { person: Person; daysSince: number | null; cadence: number }

export function today(db: DB, now: Date = new Date()): { birthdays: BirthdayItem[]; overdue: OverdueItem[] } {
  const people = listPeople(db);
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const DAY = 86400000;
  const birthdays: BirthdayItem[] = [];
  const overdue: OverdueItem[] = [];

  for (const p of people) {
    if (p.status !== 'active') continue;
    if (p.birthday) {
      const b = p.birthday;
      let y = now.getFullYear();
      let cand = new Date(y, b.month - 1, b.day).getTime();
      if (cand < startOfDay) {
        y += 1;
        cand = new Date(y, b.month - 1, b.day).getTime();
      }
      const daysUntil = Math.round((cand - startOfDay) / DAY);
      if (daysUntil >= 0 && daysUntil <= 7) {
        birthdays.push({ person: p, daysUntil, age: b.year ? y - b.year : null });
      }
    }
    if (p.last_contact_at) {
      const last = new Date(p.last_contact_at).getTime();
      const due = last + p.cadence_days * DAY;
      if (due <= startOfDay) {
        overdue.push({ person: p, daysSince: Math.floor((startOfDay - last) / DAY), cadence: p.cadence_days });
      }
    } else {
      overdue.push({ person: p, daysSince: null, cadence: p.cadence_days });
    }
  }
  birthdays.sort((a, b) => a.daysUntil - b.daysUntil);
  overdue.sort((a, b) => (b.daysSince ?? 999999) - (a.daysSince ?? 999999));
  return { birthdays, overdue };
}
