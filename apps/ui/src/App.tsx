import React, { useCallback, useEffect, useMemo, useState } from 'react';

type Channel = { id: number; person_id: number; type: string; value: string; label: string };
type Birthday = { person_id?: number; day: number; month: number; year: number | null; source?: string };
type Group = { id: number; name: string; sort: number };
type Person = {
  id: number; full_name: string; group_id: number | null; group_name: string | null; stage: string; cadence_days: number;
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
  listGroups(): Promise<Group[]>;
  addGroup(name: string): Promise<Group>;
  renameGroup(id: number, name: string): Promise<void>;
  deleteGroup(id: number): Promise<void>;
};
declare global { interface Window { socialater: Api } }
const api: Api = window.socialater;

const STAGES: Array<[string, string]> = [
  ['friend', 'Друг / близкий'], ['warm', 'Тёплый'], ['prospect', 'Потенциальный клиент'], ['client', 'Клиент']
];
const CH_TYPES: Array<[string, string]> = [
  ['phone', 'Телефон'], ['email', 'E-mail'], ['telegram', 'Telegram'], ['whatsapp', 'WhatsApp'],
  ['vk', 'VK'], ['outlook', 'Outlook'], ['max', 'MAX'], ['linkedin', 'LinkedIn'], ['facebook', 'Facebook']
];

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
  const [groups, setGroups] = useState<Group[]>([]);
  const [today, setToday] = useState<TodayData>({ birthdays: [], overdue: [] });
  const [tab, setTab] = useState<'today' | 'list'>('today');
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [dbPath, setDbPath] = useState('');
  const [showGroups, setShowGroups] = useState(false);

  const reload = useCallback(async () => {
    const [p, t, g] = await Promise.all([api.listPeople(), api.today(), api.listGroups()]);
    setPeople(p);
    setToday(t);
    setGroups(g);
  }, []);

  useEffect(() => {
    reload().catch(console.error);
    api.info().then((i) => setDbPath(i.dbPath)).catch(() => {});
  }, [reload]);

  const selected = useMemo(() => people.find((p) => p.id === selectedId) ?? null, [people, selectedId]);

  const filtered = useMemo(
    () => people.filter((p) => {
      if (group && String(p.group_id ?? '') !== group) return false;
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
        <button className="tab" onClick={() => setShowGroups(true)}>Группы</button>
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
                <span className="muted">{[b.age ? `${b.age} лет` : '', b.person.group_name ?? ''].filter(Boolean).join(' · ')}</span>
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
                <span className="muted">{[o.person.group_name ?? '—', `ритм: раз в ${o.cadence} дн.`].join(' · ')}</span>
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
              {groups.map((g) => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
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
                    <td>{p.group_name ?? '—'}</td>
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

      {selected && <PersonCard key={selected.id} person={selected} groups={groups} onClose={() => setSelectedId(null)} onChanged={reload} />}
      {showGroups && <GroupsModal groups={groups} onClose={() => setShowGroups(false)} onChanged={reload} />}
    </div>
  );
}

function GroupsModal({ groups, onClose, onChanged }: { groups: Group[]; onClose: () => void; onChanged: () => Promise<void> }) {
  const [newName, setNewName] = useState('');
  const [err, setErr] = useState('');

  const add = async () => {
    const nm = newName.trim();
    if (!nm) return;
    try {
      await api.addGroup(nm);
      setNewName('');
      setErr('');
      await onChanged();
    } catch (e) {
      setErr('Не удалось добавить: возможно, такая группа уже есть');
    }
  };
  const rename = async (g: Group, value: string) => {
    const nm = value.trim();
    if (!nm || nm === g.name) return;
    try { await api.renameGroup(g.id, nm); await onChanged(); setErr(''); }
    catch { setErr('Не удалось переименовать: имя уже занято'); }
  };
  const del = async (g: Group) => {
    await api.deleteGroup(g.id);
    await onChanged();
  };

  return (
    <div className="overlay" onClick={onClose}>
      <aside className="card" onClick={(e) => e.stopPropagation()}>
        <div className="cardhead">
          <h3>Группы</h3>
          <button className="x" onClick={onClose}>×</button>
        </div>
        <p className="muted">Названия можно менять прямо в поле (сохраняется при уходе из поля). Удаление группы не удаляет людей — они просто остаются без группы.</p>
        <ul className="chlist">
          {groups.map((g) => (
            <li key={g.id}>
              <input defaultValue={g.name} onBlur={(e) => rename(g, e.target.value)} />
              <button className="del" onClick={() => del(g)} title="Удалить группу">×</button>
            </li>
          ))}
        </ul>
        <div className="addch">
          <input placeholder="Новая группа…" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <button onClick={add}>+ Добавить</button>
        </div>
        {err && <p className="muted">{err}</p>}
      </aside>
    </div>
  );
}

function PersonCard({ person, groups, onClose, onChanged }: { person: Person; groups: Group[]; onClose: () => void; onChanged: () => Promise<void> }) {
  const [name, setName] = useState(person.full_name);
  const [groupId, setGroupId] = useState(person.group_id ? String(person.group_id) : '');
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
      group_id: groupId ? Number(groupId) : null,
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
            <select value={groupId} onChange={(e) => setGroupId(e.target.value)}>
              <option value="">—</option>
              {groups.map((g) => <option key={g.id} value={String(g.id)}>{g.name}</option>)}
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
