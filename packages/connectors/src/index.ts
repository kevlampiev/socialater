import type { ChannelType } from '@socialater/shared';

/**
 * Единый интерфейс канала (Telegram, VK, CalDAV, IMAP, ...).
 * Реализации появятся в MVP-2..MVP-4.
 */
export interface ChannelConnector {
  id: string;
  type: ChannelType;
  /** можно ли читать переписку */
  canReadHistory: boolean;
  /** можно ли получить дни рождения */
  canReadBirthdays: boolean;
  /** можно ли отправлять сообщения (по кнопке) */
  canSend: boolean;
  isConnected(): Promise<boolean>;
  connect(creds: unknown): Promise<void>;
  disconnect(): Promise<void>;
  /** дни рождения контактов: [{ name, day, month, year? }] */
  fetchBirthdays?(): Promise<Array<{ name: string; day: number; month: number; year?: number | null }>>;
}

export const CONNECTORS: ChannelConnector[] = [];
