export type ChannelType =
  | 'telegram' | 'whatsapp' | 'email' | 'phone' | 'vk' | 'outlook' | 'max' | 'linkedin' | 'facebook';

/** Группа людей — редактируется пользователем (таблица grp в БД). */
export interface Group { id: number; name: string; sort: number }

/** Группы по умолчанию (создаются при первом запуске; можно переименовывать/удалять/добавлять). */
export const DEFAULT_GROUPS: string[] = [
  'Друзья', 'Родня', 'Дача', 'Мост-банк', 'Бронницкий Ювелир', 'Уголь', 'НПФ', 'Капиталист', 'КПГ'
];

export const STAGES = [
  { key: 'friend', label: 'Друг / близкий' },
  { key: 'warm', label: 'Тёплый' },
  { key: 'prospect', label: 'Потенциальный клиент' },
  { key: 'client', label: 'Клиент' }
] as const;
export type Stage = typeof STAGES[number]['key'];

export const CHANNEL_LABELS: Record<ChannelType, string> = {
  telegram: 'Telegram',
  whatsapp: 'WhatsApp',
  email: 'E-mail',
  phone: 'Телефон',
  vk: 'VK',
  outlook: 'Outlook',
  max: 'MAX',
  linkedin: 'LinkedIn',
  facebook: 'Facebook'
};

export interface Channel {
  id: number;
  person_id: number;
  type: ChannelType;
  value: string;
  label: string;
}

export interface Birthday {
  person_id: number;
  day: number;
  month: number;
  year: number | null;
  source: string;
}

export interface Person {
  id: number;
  full_name: string;
  group_id: number | null;
  group_name: string | null;
  stage: Stage;
  cadence_days: number;
  last_contact_at: string | null;
  next_contact_at: string | null;
  status: string;
  notes: string;
  how_met: string;
  created_at: string;
  updated_at: string;
  channels: Channel[];
  birthday: Birthday | null;
}

export interface Touch {
  id: number;
  person_id: number;
  at: string;
  channel: string;
  direction: 'out' | 'in';
  replied: number;
  summary: string;
}

export function normalizeName(s: string): string {
  return (s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}
