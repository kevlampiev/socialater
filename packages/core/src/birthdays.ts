import type { DB } from './db';
import { setBirthday, listPeople } from './people';
import { normalizeName } from '@socialater/shared';

/** День рождения из внешнего источника (Telegram, VK, CalDAV/CardDAV, ручной импорт). */
export interface ExternalBirthday {
  name: string;
  day: number;
  month: number;
  year?: number | null;
  source: string; // 'telegram' | 'vk' | 'yandex' | ...
}

function nameKey(s: string): string {
  const toks = normalizeName(s).split(' ').filter(Boolean)
    .filter((t) => !/(ович|евич|овна|евна|ична|инична)$/.test(t)); // отчество не мешает сравнению
  return toks.sort().join(' ');
}

export interface ApplyResult { total: number; matched: number; updated: number; skipped: string[] }

/**
 * Сопоставляет внешние дни рождения с людьми по ФИО (без учёта порядка слов и регистра)
 * и записывает их в таблицу birthday. Ручные ДР (source = manual) не перезаписываются.
 */
export function applyExternalBirthdays(db: DB, items: ExternalBirthday[]): ApplyResult {
  const res: ApplyResult = { total: items.length, matched: 0, updated: 0, skipped: [] };
  const people = listPeople(db);
  const byKey = new Map<string, number[]>();
  for (const p of people) {
    const k = nameKey(p.full_name);
    const arr = byKey.get(k) ?? [];
    arr.push(p.id);
    byKey.set(k, arr);
  }
  for (const it of items) {
    const day = Number(it.day), month = Number(it.month), year = it.year ? Number(it.year) : null;
    if (!(day >= 1 && day <= 31 && month >= 1 && month <= 12)) { res.skipped.push(it.name); continue; }
    const ids = byKey.get(nameKey(it.name)) ?? [];
    if (!ids.length) { res.skipped.push(it.name); continue; }
    res.matched += ids.length;
    for (const id of ids) {
      const cur = db.prepare('SELECT source FROM birthday WHERE person_id = ?').get(id) as { source?: string } | undefined;
      if (cur && cur.source === 'manual') continue;
      setBirthday(db, id, day, month, year, it.source);
      res.updated++;
    }
  }
  return res;
}
