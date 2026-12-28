import type { ChannelType } from '@socialater/shared';

export * from './vk';
export * from './yandex';

/**
 * Единый интерфейс канала (Telegram, VK, CalDAV, IMAP, ...).
 * Реализации появятся в MVP-2..MVP-4.
 */
export interface ChannelConnector {
  id: string;
  type: ChannelType;
  canReadHistory: boolean;
  canReadBirthdays: boolean;
  canSend: boolean;
  isConnected(): Promise<boolean>;
  connect(creds: unknown): Promise<void>;
  disconnect(): Promise<void>;
  fetchBirthdays?(): Promise<Array<{ name: string; day: number; month: number; year?: number | null }>>;
}

export const CONNECTORS: ChannelConnector[] = [];
