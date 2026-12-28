# MVP-2: дни рождения из внешних источников

## Статус источников (проверено на данных владельца)

| Источник | Что проверено | Результат |
|---|---|---|
| **Яндекс.Контакты (CardDAV)** | 272 карточки из `/addressbook/…/1/` (логин + пароль приложения) | **0 карточек с полем BDAY** — ДР там никто не заполнял |
| **Яндекс.Календарь (CalDAV)** | календари аккаунта: «Мои события» (VEVENT, 320 событий) + 9 списков задач | **календаря «Дни рождения» нет**, в событиях ДР не найдены |
| **VK** | реализовано `vkFriendsBirthdays(token)` (friends.get, fields=bdate) | ожидает токен (VK_ACCESS_TOKEN) |
| **Telegram** | план: TDLib, `UserFullInfo.birthdate` + контакты | ожидает `api_id` / `api_hash` |

## Код

- `packages/core/src/birthdays.ts` — `applyExternalBirthdays(db, items)`:
  сопоставляет внешние ДР с людьми по ФИО без учёта порядка слов, регистра и отчества;
  пишет в `birthday` с `source` (`telegram` / `vk` / `yandex` / …); ручные (`manual`) не перезаписывает.
- `packages/connectors/src/vk.ts` — `vkFriendsBirthdays(token)`, `vkWhoAmI(token)`.
- `packages/connectors/src/yandex.ts` — `yandexCarddavBirthdays(login, appPassword)`,
  `yandexCalendarBirthdays(login, appPassword)` (календари со словом «дн»/«birthday» в названии).

## Как проверялось

```
node -e "const core=require('./packages/core/dist'); const m=core.openDb(':memory:');
m.prepare('INSERT INTO person(full_name) VALUES (?)').run('Иванов Иван Иванович');
console.log(core.applyExternalBirthdays(m,[{name:'Иван Иванов',day:1,month:1,year:1990,source:'vk'}]));
console.log(core.today(m,new Date('2026-12-30T10:00:00')).birthdays.length)"
→ matched: 1, updated: 1, ДР за 7 дней: 1 (через 2 дн., 37 лет)
```
