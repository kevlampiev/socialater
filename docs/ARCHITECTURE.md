# Архитектура Socialater

## Принципы

1. **Local-first**: всё работает на машине пользователя, без обязательного сервера и без телеметрии.
2. **Approval-first**: приложение готовит черновик — человек нажимает «Отправить». Полного автомата нет.
3. **BYO-ключи**: Telegram `api_id`, токен VK, ключ LLM — пользователь сам решает, чем пользуется.
4. **Коннекторы — плагины с единым интерфейсом**; канал, который нельзя реализовать честно (WhatsApp-отправка), идёт как «напоминание + ссылка».
5. **Open-core**: ядро (AGPL-3.0) бесплатно; платные функции подключаются как опциональные модули.

## Компоненты

```
┌───────────────────────────── Electron ─────────────────────────────┐
│  apps/ui (React + Vite)  ──IPC──▶  apps/desktop (main + preload)    │
│                                          │ require                    │
│                                   packages/core (Node + node:sqlite) │
│                                    │           │                      │
│                             packages/shared   packages/connectors    │
└────────────────────────────────────────────────────────────────────┘
```

- **apps/desktop** — главный процесс Electron: окно, IPC-обработчики, запуск ядра.
- **apps/ui** — рендерер React: вкладки «Сегодня», «Список», карточка человека (модалка).
- **packages/core** — домен и БД: миграции, репозитории людей/каналов/ДР/касаний, импорт Excel.
- **packages/shared** — типы, справочники (9 групп, стадии), подписи каналов.
- **packages/connectors** (план) — адаптеры каналов с интерфейсом `ChannelConnector`.

## Данные

SQLite-файл: `%APPDATA%\Socialater\socialater.db` (переопределяется `SOCIALATER_DB`).

Таблицы: `person`, `channel`, `birthday`, `touch`, `task`, `draft`, `setting`.
Схема — в `packages/core/src/migrations.ts` (версия в `PRAGMA user_version`).

Основные поля `person`: `full_name`, `group_key` (одна из 9 групп), `stage`
(friend/warm/prospect/client), `cadence_days` (желаемая частота касаний),
`last_contact_at`, `next_contact_at`, `status` (active/skip/archived), `notes`, `how_met`.

## «Сегодня» (логика)

- **Дни рождения**: `birthday` с ближайшей датой в пределах 7 дней (день/месяц, год опционален);
- **Пора написать**: `status = active` и `date(last_contact_at, '+cadence_days days') <= today`
  (или контакта ещё не было).

## Импорт ростера

`core.importRosterFromXlsx(db, file, sheet = «Список поздравляемых»)`:
колонки `C` — ФИО, `D` — «Виды связи» вида
`Телефон: +7 … / … | Email: … | Telegram (частый) | WhatsApp | Outlook`.
Строка разбирается на каналы: `phone`, `email`, `telegram`, `whatsapp`, `outlook`.

## Каналы (проверенная матрица)

| Канал | Чтение | Дни рождения | Отправка |
|---|---|---|---|
| Telegram | TDLib (аккаунт пользователя) | `UserFullInfo.birthdate` + скан текстов | через аккаунт, по кнопке |
| VK | `messages.getConversations` | `users.get` → `bdate` | `messages.send`, по кнопке |
| E-mail | IMAP / Outlook COM (Windows) | — | SMTP / Outlook |
| Яндекс.Календарь / Контакты | CalDAV / CardDAV | календарь «Дни рождения» | — |
| WhatsApp | WhatsApp Web (CDP-копия профиля) | нет поля → из текста/вручную | только ссылка `wa.me` (авто = риск бана) |
| MAX | Bot API только для чатов бота | — | бот пишет только тем, кто его запустил |
| LinkedIn / Facebook | API закрыт | — | только напоминание + ссылка |

## Безопасность

- секреты (токены, сессии) — в ОС-хранилище (Electron `safeStorage`), не в git;
- `secrets.env` — только для режима разработки, в `.gitignore`;
- в логах — не печатать ПДн.
