import * as XLSX from 'xlsx';
import type { DB } from './db';
import { addChannel, listPeople } from './people';

export interface ImportResult { sheet: string; total: number; created: number; updated: number; skipped: number }

interface ParsedChannel { type: string; value: string; label: string }

export function parseContacts(text: string): ParsedChannel[] {
  const out: ParsedChannel[] = [];
  const raw = (text || '').trim();
  if (!raw) return out;
  for (const partRaw of raw.split('|')) {
    const part = partRaw.trim();
    if (!part) continue;
    const lower = part.toLowerCase();
    if (lower.startsWith('телефон:')) {
      for (const v of part.slice(part.indexOf(':') + 1).split('/')) {
        const val = v.trim();
        if (val) out.push({ type: 'phone', value: val, label: '' });
      }
    } else if (lower.startsWith('email:')) {
      for (const v of part.slice(part.indexOf(':') + 1).split('/')) {
        const val = v.trim();
        if (val) out.push({ type: 'email', value: val, label: '' });
      }
    } else if (lower.startsWith('telegram')) {
      out.push({ type: 'telegram', value: '', label: lower.includes('частый') ? 'частый' : '' });
    } else if (lower.startsWith('whatsapp')) {
      out.push({ type: 'whatsapp', value: '', label: '' });
    } else if (lower.startsWith('outlook')) {
      out.push({ type: 'outlook', value: '', label: '' });
    }
  }
  return out;
}

export function importRosterFromXlsx(db: DB, xlsxPath: string, sheetName = 'Список поздравляемых'): ImportResult {
  const wb = XLSX.readFile(xlsxPath);
  const sheet = wb.Sheets[sheetName] ? sheetName : wb.SheetNames[0];
  const ws = wb.Sheets[sheet];
  const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as unknown as Array<Array<unknown>>;

  let h = rows.findIndex((r) => r.some((c) => String(c).trim() === 'ФИО'));
  if (h < 0) h = 0;
  const header = rows[h].map((c) => String(c).trim());
  let colName = header.findIndex((x) => x === 'ФИО' || x.toLowerCase() === 'фио');
  let colComm = header.findIndex((x) => x.toLowerCase().startsWith('виды связи'));
  if (colName < 0) colName = 2;   // C
  if (colComm < 0) colComm = 3;   // D

  const res: ImportResult = { sheet, total: 0, created: 0, updated: 0, skipped: 0 };
  const findByName = db.prepare('SELECT id FROM person WHERE lower(full_name) = lower(?)');
  const insertPerson = db.prepare('INSERT INTO person(full_name) VALUES (?)');

  for (let i = h + 1; i < rows.length; i++) {
    const row = rows[i] ?? [];
    const name = String(row[colName] ?? '').replace(/\s+/g, ' ').trim();
    if (!name) continue;
    res.total++;
    const parsed = parseContacts(String(row[colComm] ?? ''));

    const existing = findByName.get(name) as { id?: number } | undefined;
    let personId: number;
    if (existing && existing.id) {
      personId = existing.id;
      res.updated++;
    } else {
      const ins = insertPerson.run(name);
      personId = Number(ins.lastInsertRowid);
      res.created++;
    }
    const have = db.prepare('SELECT type, value, label FROM channel WHERE person_id = ?').all(personId) as Array<{ type: string; value: string; label: string }>;
    for (const c of parsed) {
      if (!have.some((x) => x.type === c.type && x.value === c.value && x.label === c.label)) {
        addChannel(db, personId, c.type, c.value, c.label);
      }
    }
  }
  return res;
}

export function rosterNames(db: DB): string[] {
  return listPeople(db).map((p) => p.full_name);
}
