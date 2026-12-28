# Socialater

**Local-first персональная CRM.** Помнит, когда у кого день рождения и когда вы давно не общались, подсказывает повод и черновик сообщения — но отправляет только после вашего одобрения.

> Статус: ранний MVP (каркас). Все данные хранятся только на вашем компьютере.

## Зачем

- 150+ человек в Telegram, WhatsApp, почте и VK — всех не удержишь в голове;
- дни рождения и «напиши, ты давно не общался» без ручных таблиц;
- тёплые поводы и черновики сообщений (ИИ — по вашему ключу);
- мягкая воронка «друг → тёплый → потенциальный клиент → клиент».

## Что уже есть (MVP-1)

- Каркас: Electron + React + TypeScript, ядро на Node.js + SQLite (`node:sqlite`) без сервера;
- база людей (ФИО, группа, каналы, заметки, частота касаний, дни рождения);
- группы — **редактируемые** (таблица `grp`; по умолчанию 9 групп, можно переименовывать, удалять, добавлять новые);
- экраны «Сегодня» (дни рождения и «пора написать»), «Список», «Карточка»;
- импорт ростера из Excel (лист «Список поздравляемых»: ФИО + «Виды связи»).

## Архитектура

См. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) и [docs/DECISIONS.md](docs/DECISIONS.md).

```
apps/desktop      Electron (main + preload, IPC)
apps/ui           React + Vite
packages/core     домен, SQLite-схема, репозитории, импорт
packages/shared   типы, группы, подписи
packages/connectors  дни рождения: VK (friends.get bdate), Яндекс CardDAV/CalDAV; задел под Telegram
```

## Разработка

```bash
pnpm install
pnpm build
pnpm start                      # окно Electron
pnpm seed -- "<путь к roster.xlsx>"   # импорт людей из Excel
```

Требуется Node.js 22+ (используется встроенный `node:sqlite`) и pnpm.

## Приватность

- нет сервера и телеметрии: база — файл `%APPDATA%\Socialater\socialater.db`;
- ключи Telegram/VK/LLM пользователь вводит сам, они лежат в настройках ОС;
- модель работы — «ИИ предлагает → человек одобряет → отправка».

## Лицензия

[AGPL-3.0-or-later](LICENSE). Модель — open-core: ядро свободное, часть функций планируется платной.

## Roadmap

- **MVP-1** (сейчас): каркас, база людей, группы, ДР/частота, «Сегодня», карточка;
- **MVP-2**: дни рождения из Telegram (TDLib), Яндекс.Календаря (CalDAV), VK;
- **MVP-3**: очередь касаний, LLM-черновики, одобрение, отправка, журнал;
- **MVP-4**: синхронизация переписки (Telegram, WhatsApp Web, почта), заметки;
- **Далее**: VK/MAX/LinkedIn/Facebook (напоминания), macOS/Linux, платные функции.

---

**English (short).** Socialater is a local-first personal CRM desktop app (Electron + React + TypeScript, SQLite via `node:sqlite`). It keeps a roster of people, remembers birthdays, tells you who you haven't talked to in a while, and drafts messages (approval-first). No server, no telemetry. AGPL-3.0-or-later.
