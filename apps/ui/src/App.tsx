import React, { useCallback, useEffect, useMemo, useState } from 'react';

type Channel = { id: number; person_id: number; type: string; value: string; label: string };
type Birthday = { person_id?: number; day: number; month: number; year: number | null; source?: string };
type Person = {
  id: number; full_name: string; group_key: string | null; stage: string; cadence_days: number;
  last_contact_at: string | null; next_contact_at: string | null; status: string;
  notes: string; how_met: string; channels: Channel[]; birthday: Birthday | null;
};
type TodayData = {
  birthdays: Array<{ person: Person; daysUntil: number; age: number | null }>;
  overdue: Array<{ person: Person; daysSince: number | null; cadence: number }>;
};
type Api = {
  info(): Promise<{ dbPath: string; version: string }>;
  listPeople(): Promise<Person[]>;
  updatePerson(id: number, patch: Partial<Person>): Promise<Person | null>;
  setBirthday(id: number, day: number, month: number, year: number | null): Promise<void>;
  clearBirthday(id: number): Promise<void>;
  addChannel(personId: number, type: string, value: string, label: string): Promise<number>;
  deleteChannel(id: number): Promise<void>;
  addTouch(personId: number, t: { channel?: string; direction?: 'out' | 'in'; summary?: string }): Promise<number>;
  today(): Promise<TodayData>;
};
declare global { interface Window { socialater: Api } }
const api: Api = window.socialater;

const GROUPS: Array<[string, string]> = [
  ['friends', 'Друзья'], ['family', 'Родня'], ['dacha', 'Дача'], ['most_bank', 'Мост-банк'],
  ['bronnitsy_jeweler', 'Бронницкий Ювелир'], ['coal', 'Уголь'], ['npf', 'НПФ'],
  ['kapitalist', 'Капиталист'], ['kpg', 'КПГ']
];
const STAGES: Array<[string, string]> = [
  ['friend', 'Друг / близкий'], ['warm', 'Тёплый'], ['prospect', 'Потенциальный клиент'], ['client', 'Клиент']
];
const CH_TYPES: Array<[string, string]> = [
  ['phone', 'Телефон'], ['email', 'E-mail'], ['telegram', 'Telegram'], ['whatsapp', 'WhatsApp'],
  ['vk', 'VK'], ['outlook', 'Outlook'], ['max', 'MAX'], ['linkedin', 'LinkedIn'], ['facebook', 'Facebook']
];

const groupLabel = (k: string | null) => GROUPS.find(([key]) => key === k)?.[1] ?? '—';
const chLabel = (t: string) => CH_TYPES.find(([key]) => key === t)?.[1] ?? t;

function fmtDate(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('ru-RU');
}
function fmtBday(b: Birthday | null): string {
  if (!b) return '—';
  return `${String(b.day).padStart(2, '0')}.${String(b.month).padStart(2, '0')}${b.year ? '.' + b.year : ''}`;
}
function channelText(c: Channel): string {
  const base = chLabel(c.type);
  return c.value ? `${base}: ${c.value}` : base;
}

export default function App() {
  const [people, setPeople] = useState<Person[]>([]);
  const [today, setToday] = useState<TodayData>({ birthdays: [], overdue: [] });
  const [tab, setTab] = useState<'today' | 'list'>('today');
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dbPath, setDbPath] = useState('');

  const reload = useCallback(async () => {
    const [p, t] = await Promise.all([api.listPeople(), api.today()]);
    setPeople(p);
    setToday(t);
  }, []);

  useEffect(() => {
    reload().catch(console.error);
    api.info().then((i) => setDbPath(i.dbPath)).catch(() => {});
  }, [reload]);

  const selected = useMemo(() => people.find((p) => p.id === selectedId) ?? null, [people, selectedId]);

  const filtered = useMemo(
    () => people.filter((p) => {
      if (group && p.group_key !== group) return false;
      if (q) {
        const s = q.toLowerCase();
        const hay = [p.full_name, ...p.channels.map((c) => c.value)].join(' ').toLowerCase();
        if (!hay.includes(s)) return false;
      }
      return true;
    }),
    [people, q, group]
  );

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">Socialater</div>
        <nav className="tabs">
          <button className={tab === 'today' ? 'tab active' : 'tab'} onClick={() => setTab('today')}>Сегодня</button>
          <button className={tab === 'list' ? 'tab active' : 'tab'} onClick={() => setTab('list')}>Люди ({people.length})</button>
        </nav>
        <div className="spacer" />
        <span className="hint" title={dbPath}>{dbPath ? 'База: локальный файл' : 'загрузка…'}</span>
      </header>

      {tab === 'today' && (
        <main className="content">
          <section className="panel">
            <h2>Дни рождения (ближайшие 7 дней)</h2>
            {today.birthdays.length === 0 && <p className="muted">Нет ближайших дней рождения. Заполните ДР в карточке человека.</p>}
            {today.birthdays.map((b) => (
              <button key={b.person.id} className="row" onClick={() => setSelectedId(b.person.id)}>
                <span className="date">{b.daysUntil === 0 ? 'сегодня' : b.daysUntil === 1 ? 'завтра' : `через ${b.daysUntil} дн.`}</span>
                <span className="name">{b.person.full_name}</span>
                <span className="muted">{[b.age ? `${b.age} лет` : '', groupLabel(b.person.group_key)].filter(Boolean).join(' · ')}</span>
              </button>
            ))}
          </section>

          <section className="panel">
            <h2>Пора написать ({today.overdue.length})</h2>
            {today.overdue.length === 0 && <p className="muted">Все, кому пора, на связи.</p>}
            {today.overdue.map((o) => (
              <button key={o.person.id} className="row" onClick={() => setSelectedId(o.person.id)}>
                <span className="date">{o.daysSince === null ? 'ещё не общались' : `${o.daysSince} дн.`}</span>
                <span className="name">{o.person.full_name}</span>
                <span className="muted">{[groupLabel(o.person.group_key), `ритм: раз в ${o.cadence} дн.`].filter(Boolean).join(' · ')}</span>
              </button>
            ))}
          </section>
        </main>
      )}

      {tab === 'list' && (
        <main className="content">
          <div className="toolbar">
            <input className="search" placeholder="Поиск: имя, телефон, email…" value={q} onChange={(e) => setQ(e.target.value)} />
            <select value={group} onChange={(e) => setGroup(e.target.value)}>
              <option value="">Все группы</option>
              {GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
            <span className="muted">показано {filtered.length}</span>
          </div>
          <div className="tablewrap">
            <table>
              <thead>
                <tr><th>ФИО</th><th>Группа</th><th>Каналы связи</th><th>ДР</th><th>Ритм</th><th>Последний контакт</th></tr>
              </thead>
              <tbody>
                {filtered.map((p) => (
                  <tr key={p.id} className="clickable" onClick={() => setSelectedId(p.id)}>
                    <td>{p.full_name}</td>
                    <td>{groupLabel(p.group_key)}</td>
                    <td className="chan">{p.channels.length ? p.channels.map(channelText).join(' · ') : '—'}</td>
                    <td>{p.birthday ? fmtBday(p.birthday) : '—'}</td>
                    <td>{p.cadence_days} дн.</td>
                    <td>{fmtDate(p.last_contact_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </main>
      )}

      {selected && <PersonCard key={selected.id} person={selected} onClose={() => setSelectedId(null)} onChanged={reload} />}
    </div>
  );
}

function PersonCard({ person, onClose, onChanged }: { person: Person; onClose: () => void; onChanged: () => Promise<void> }) {
  const [name, setName] = useState(person.full_name);
  const [groupKey, setGroupKey] = useState(person.group_key ?? '');
  const [stage, setStage] = useState(person.stage);
  const [cadence, setCadence] = useState(String(person.cadence_days));
  const [notes, setNotes] = useState(person.notes ?? '');
  const [bdDay, setBdDay] = useState(person.birthday ? String(person.birthday.day) : '');
  const [bdMon, setBdMon] = useState(person.birthday ? String(person.birthday.month) : '');
  const [bdYear, setBdYear] = useState(person.birthday && person.birthday.year ? String(person.birthday.year) : '');
  const [newType, setNewType] = useState('phone');
  const [newValue, setNewValue] = useState('');
  const [saved, setSaved] = useState('');

  const flash = (m: string) => { setSaved(m); setTimeout(() => setSaved(''), 1500); };

  const save = async () => {
    await api.updatePerson(person.id, {
      full_name: name.trim(),
      group_key: groupKey || null,
      stage,
      cadence_days: Number(cadence) || 90,
      notes
    });
    await onChanged();
    flash('Сохранено');
  };

  const saveBd = async () => {
    const d = Number(bdDay), m = Number(bdMon), y = bdYear ? Number(bdYear) : null;
    if (!d || !m || d > 31 || m > 12) { flash('ДР: укажите день и месяц'); return; }
    await api.setBirthday(person.id, d, m, y);
    await onChanged();
    flash('ДР сохранён');
  };

  const clearBd = async () => {
    await api.clearBirthday(person.id);
    setBdDay(''); setBdMon(''); setBdYear('');
    await onChanged();
    flash('ДР очищен');
  };

  const addCh = async () => {
    if (!newValue.trim() && !['telegram', 'whatsapp', 'outlook'].includes(newType)) return;
    await api.addChannel(person.id, newType, newValue.trim(), '');
    setNewValue('');
    await onChanged();
    flash('Канал добавлен');
  };

  const removeCh = async (id: number) => {
    await api.deleteChannel(id);
    await onChanged();
  };

  const markTouch = async () => {
    await api.addTouch(person.id, { channel: 'manual', direction: 'out' });
    await onChanged();
    flash('Отмечено: поговорили сегодня');
  };

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="card" onClick={(e) => e.stopPropagation()}>
        <div className="cardhead">
          <h3>{person.full_name}</h3>
          <button className="x" onClick={onClose}>×</button>
        </div>

        <label>ФИО
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>

        <div className="grid2">
          <label>Группа
            <select value={groupKey} onChange={(e) => setGroupKey(e.target.value)}>
              <option value="">—</option>
              {GROUPS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
          <label>Стадия
            <select value={stage} onChange={(e) => setStage(e.target.value)}>
              {STAGES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </label>
        </div>

        <div className="grid2">
          <label>Ритм, раз в N дней
            <input type="number" min={1} value={cadence} onChange={(e) => setCadence(e.target.value)} />
          </label>
          <label>Последний контакт
            <input value={fmtDate(person.last_contact_at)} readOnly />
          </label>
        </div>

        <label>День рождения
          <div className="bdrow">
            <input placeholder="дд" value={bdDay} onChange={(e) => setBdDay(e.target.value)} />
            <input placeholder="мм" value={bdMon} onChange={(e) => setBdMon(e.target.value)} />
            <input placeholder="гггг (необяз.)" value={bdYear} onChange={(e) => setBdYear(e.target.value)} />
            <button onClick={saveBd}>Сохранить</button>
            {person.birthday && <button className="ghost" onClick={clearBd}>Очистить</button>}
          </div>
        </label>

        <label>Заметки, интересы
          <textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>

        <div className="actions">
          <button className="primary" onClick={save}>Сохранить</button>
          <button onClick={markTouch}>Отметить: поговорили сегодня</button>
          {saved && <span className="saved">{saved}</span>}
        </div>

        <h4>Каналы связи</h4>
        <ul className="chlist">
          {person.channels.map((c) => (
            <li key={c.id}>
              <span>{channelText(c)}{c.label ? ` (${c.label})` : ''}</span>
              <button className="del" onClick={() => removeCh(c.id)} title="Удалить">×</button>
            </li>
          ))}
          {person.channels.length === 0 && <li className="muted">каналов нет</li>}
        </ul>
        <div className="addch">
          <select value={newType} onChange={(e) => setNewType(e.target.value)}>
            {CH_TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <input placeholder="номер, email, ник…" value={newValue} onChange={(e) => setNewValue(e.target.value)} />
          <button onClick={addCh}>+</button>
        </div>
      </aside>
    </div>
  );
}
