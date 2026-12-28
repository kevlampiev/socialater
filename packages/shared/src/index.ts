export type ChannelType =
  | 'telegram' | 'whatsapp' | 'email' | 'phone' | 'vk' | 'outlook' | 'max' | 'linkedin' | 'facebook';

export interface GroupDef { key: string; label: string }

export const GROUPS: GroupDef[] = [
  { key: 'friends', label: 'Друзья' },
  { key: 'family', label: 'Родня' },
  { key: 'dacha', label: 'Дача' },
  { key: 'most_bank', label: 'Мост-банк' },
  { key: 'bronnitsy_jeweler', label: 'Бронницкий Ювелир' },
  { key: 'coal', label: 'Уголь' },
  { key: 'npf', label: 'НПФ' },
  { key: 'kapitalist', label: 'Капиталист' },
  { key: 'kpg', label: 'КПГ' }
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
  group_key: string | null;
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
