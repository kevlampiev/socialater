/**
 * Яндекс.Контакты (CardDAV) и Яндекс.Календарь (CalDAV) — дни рождения.
 * Авторизация: логин + пароль приложения Яндекс ID (Basic Auth).
 */

export interface YandexBirthdayItem { name: string; day: number; month: number; year: number | null }

function basic(login: string, password: string): string {
  return 'Basic ' + Buffer.from(`${login}:${password}`, 'utf8').toString('base64');
}

function hrefs(xml: string): string[] {
  return [...xml.matchAll(/<href[^>]*>([^<]+)<\/href>/g)].map((m) => m[1]);
}

function parseBday(v: string): { year: number | null; month: number; day: number } | null {
  let s = v.trim().replace(/^[^:]*:/, '');
  s = s.replace(/\\/g, '');
  let m = /^(\d{4})-?(\d{2})-?(\d{2})$/.exec(s);
  if (m) return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
  m = /^--?(\d{2})-?(\d{2})$/.exec(s);
  if (m) return { year: null, month: Number(m[1]), day: Number(m[2]) };
  m = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/.exec(s);
  if (m) return { year: m[3] ? Number(m[3]) : null, month: Number(m[2]), day: Number(m[1]) };
  return null;
}

export function parseVCardsBirthdays(cards: string[]): YandexBirthdayItem[] {
  const out: YandexBirthdayItem[] = [];
  for (const c of cards) {
    const fn = /\r?\nFN[^:]*:(.*)/.exec(c);
    const bd = /\r?\nBDAY[^:]*:(.*)/.exec(c);
    if (!fn || !bd) continue;
    const p = parseBday(bd[1]);
    if (!p) continue;
    out.push({ name: fn[1].trim(), day: p.day, month: p.month, year: p.year });
  }
  return out;
}

/** Возвращает список ДР из Яндекс.Контактов (CardDAV). */
export async function yandexCarddavBirthdays(login: string, appPassword: string): Promise<YandexBirthdayItem[]> {
  const auth = { Authorization: basic(login, appPassword) };
  const principal = `https://carddav.yandex.ru/principals/users/${encodeURIComponent(login)}/`;
  const pr = await fetch(principal, { method: 'PROPFIND', headers: { ...auth, Depth: '0' } });
  const ptxt = await pr.text();
  const home = /addressbook-home-set[^>]*>\s*<[^>]*href[^>]*>([^<]+)</.exec(ptxt)?.[1];
  if (!home) return [];
  const booksRes = await fetch('https://carddav.yandex.ru' + home, { method: 'PROPFIND', headers: { ...auth, Depth: '1' } });
  const booksTxt = await booksRes.text();
  const books = hrefs(booksTxt).filter((h) => h !== home);
  const cards: string[] = [];
  for (const b of [...new Set(books)]) {
    const listRes = await fetch('https://carddav.yandex.ru' + b, { method: 'PROPFIND', headers: { ...auth, Depth: '1' } });
    const hs = hrefs(await listRes.text()).filter((h) => !h.endsWith('/'));
    for (const h of [...new Set(hs)].slice(0, 2000)) {
      const r = await fetch('https://carddav.yandex.ru' + h, { headers: auth });
      if (r.ok) cards.push(await r.text());
    }
  }
  return parseVCardsBirthdays(cards);
}

/**
 * Пробует достать дни рождения из CalDAV-календарей, в названии которых есть «дн»/«birthday»
 * (у Яндекса это обычно отдельный календарь «Дни рождения»; у части пользователей его нет).
 */
export async function yandexCalendarBirthdays(login: string, appPassword: string): Promise<YandexBirthdayItem[]> {
  const auth = { Authorization: basic(login, appPassword) };
  const home = `https://caldav.yandex.ru/calendars/${encodeURIComponent(login)}/`;
  const props = `<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:displayname/><d:resourcetype/></d:prop></d:propfind>`;
  const list = await fetch(home, { method: 'PROPFIND', headers: { ...auth, Depth: '1', 'Content-Type': 'application/xml' }, body: props });
  const xml = await list.text();
  const responses = [...xml.matchAll(/<D:response>([\s\S]*?)<\/D:response>/g)].map((m) => m[1]);
  const out: YandexBirthdayItem[] = [];
  for (const r of responses) {
    const name = /<D:displayname>([^<]*)<\/D:displayname>/.exec(r)?.[1] ?? '';
    const href = /<href[^>]*>([^<]+)<\/href>/.exec(r)?.[1] ?? '';
    if (!href || !/дн|день рожд|birthday/i.test(name)) continue;
    const q = `<?xml version="1.0"?><c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-data/></d:prop><c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT"/></c:comp-filter></c:comp-filter></c:filter></c:calendar-query>`;
    const ev = await fetch('https://caldav.yandex.ru' + href, { method: 'REPORT', headers: { ...auth, Depth: '1', 'Content-Type': 'application/xml' }, body: q });
    const exml = await ev.text();
    for (const mm of exml.matchAll(/BEGIN:VEVENT[\s\S]*?END:VEVENT/g)) {
      const evt = mm[0];
      const summary = /\r?\nSUMMARY[^:]*:(.*)/.exec(evt)?.[1]?.trim() ?? '';
      const dt = /\r?\nDTSTART[^:;]*[^:]*:(\d{8})/.exec(evt)?.[1];
      if (!dt) continue;
      const year = Number(dt.slice(0, 4)), month = Number(dt.slice(4, 6)), day = Number(dt.slice(6, 8));
      out.push({ name: summary.replace(/^(День рождения|ДР|Birthday)[:\s-]*/i, '').trim() || summary, day, month, year: null });
    }
  }
  return out;
}
