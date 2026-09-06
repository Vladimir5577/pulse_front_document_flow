# Отчёт по аудиту мёртвого кода

Дата проверки: 4 сентября 2026 года  
Репозиторий: `analytics_platform`  
Ветка: `васяканбаншоуспид`  
Проверенный коммит: `301d7d23cc5579b29e2b0a5bddbeabe34044e03e` (`Acknowledgment fix`)

## Краткий вывод

В актуальной версии фронтенда найдено:

- 4 полностью неподключённых файла — 139 строк;
- 26 дополнительных экспортируемых функций, компонентов, Redux-сущностей и типов без потребителей — около 295 строк;
- 38 неиспользуемых импортов, локальных переменных и параметров;
- 0 подтверждённых недостижимых веток управления (`no-unreachable`, постоянные условия и недостижимые циклы).

Ориентировочный объём безопасной очистки — около 430 строк крупного кода плюс 38 точечных удалений. Это оценка без учёта строк, которые исчезнут после автоматического форматирования импортов.

Удаление в рамках аудита не выполнялось. Рабочая копия до создания этого отчёта была чистой.

## Что считалось мёртвым кодом

В отчёт включались следующие случаи:

1. Файл не является entrypoint-файлом Next.js и не имеет входящих статических или динамических импортов.
2. Экспортируемое объявление не имеет ссылок в TypeScript AST всего проекта.
3. TypeScript сообщает, что импорт, локальная переменная или параметр объявлены, но никогда не читаются.
4. ESLint сообщает о недостижимом коде или постоянном условии.

Не считались мёртвым кодом:

- `page.tsx`, `layout.tsx`, `route.ts`, `loading.tsx`, `error.tsx` и другие Next.js entrypoints;
- тестовые файлы;
- CSS-файлы, подключаемые через side-effect imports;
- код локальной поставки HeroUI в `heroui_pro`;
- экспорт, для которого нельзя уверенно исключить внешнее или строковое обращение.

## Методика

Проверка выполнена на 728 исходных TypeScript/TSX-файлах в `src`.

Использовались четыре независимых сигнала:

1. Граф проекта `graphify` как карта модулей и зависимостей.
2. Актуальный граф импортов на основе TypeScript Compiler API: 2 517 связей между файлами. Учитывались `import`, `export ... from`, `require()` и динамический `import()`.
3. TypeScript с включёнными диагностическими флагами:

   ```powershell
   .\node_modules\.bin\tsc.cmd --noEmit --noUnusedLocals --noUnusedParameters --pretty false
   ```

4. ESLint-проверка правил `no-unreachable`, `no-constant-condition`, `no-unreachable-loop` и `no-fallthrough`.

Существующий граф `graphify` был построен до проверяемого коммита, поэтому использовался только как вспомогательный источник. Окончательные выводы сделаны по AST текущего `HEAD` и подтверждены поиском ссылок.

## 1. Файлы без потребителей

Уровень уверенности: высокий.

| Файл | Строк | Почему считается мёртвым |
|---|---:|---|
| `src/components/BarChart/index.tsx` | 111 | Экспортирует `BarChartAnalytics`, но компонент нигде не импортируется. Живые аналитические графики используют `@heroui-pro/react/bar-chart` напрямую. |
| `src/features/DocumentsFlow/IncomingDocumentView/index.tsx` | 13 | Устаревший redirect-wrapper без потребителей. В комментарии уже отмечен `@deprecated`; актуальный сценарий использует master-detail `/document-in?doc={id}`. |
| `src/features/DocumentsFlow/OutgoingDocumentView/index.tsx` | 13 | Аналогичный устаревший redirect-wrapper без потребителей; актуальный сценарий использует `/document-out?doc={id}`. |
| `src/features/HelpDesk/shared/index.ts` | 2 | Неиспользуемый barrel-файл. Модули `InteractiveTour` импортируются по прямым путям. |

Рекомендация: удалить эти четыре файла первым отдельным коммитом. Риск минимален, поскольку у них нет входящих импортов, а Next.js не рассматривает их как маршруты или специальные файлы.

## 2. Экспортируемый runtime-код без потребителей

Уровень уверенности: высокий для текущего приложения. Репозиторий помечен как `private`, поэтому публичного пакетного API у него нет.

| Экспорт | Расположение | Размер | Комментарий |
|---|---|---:|---|
| `ProfileBlock` | `src/features/News/blocks/ProfileBlock.tsx:10` | 48 строк | Импортирован в `News/index.tsx`, но импорт не используется. |
| `projectsActions` | `src/redux/projects/slices/index.ts:162` | 46 строк | Объект действий не имеет потребителей. Проверить, не планировался ли как внешний facade для Redux. |
| `HeaderBranchesDropdown` | `src/features/Analytics/AnalyticsHeader/HeaderBranchesDropdown.tsx:18` | 40 строк | Импортирован в `AnalyticsHeader/index.tsx`, но не рендерится. |
| `selectLessonsForDomain` | `src/features/HelpDesk/shared/InteractiveTour/tourSelectors.ts:23` | 16 строк | Селектор нигде не вызывается. |
| `fetchInventoryOrganizations` | `src/redux/inventory/inventoryThunk.ts:453` | 16 строк | Async thunk без dispatch/consumer-ссылок. |
| `buildFlatOrganizationTree` | `src/features/DocumentsFlow/documentsFlowApi.ts:179` | 10 строк | Функция не вызывается. |
| `fetchPurchaseRoutePreviewById` | `src/redux/purchases/purchaseRoutesThunk.ts:120` | 10 строк | Async thunk без потребителей. |
| `fetchKanbanAttachmentBlob` | `src/components/Attachments/utils.ts:13` | 7 строк | Функция не вызывается. |
| `emptyCardsByColumnId` | `src/features/Projects/utils/boardCards.ts:3` | 7 строк | Функция не вызывается. |
| `useAccessibility` | `src/providers/AccessibilityProvider.tsx:36` | 7 строк | Экспортируемый hook не используется. Сам provider может оставаться живым. |
| `ackStatusColor` | `src/features/Acknowledgment/utils.ts:18` | 6 строк | Функция не вызывается. |
| `getContractApplicationStatusLabel` | `src/features/ContractApplications/utils.ts:9` | 6 строк | Функция не вызывается. |
| `getVacancyFeedbackStatusLabel` | `src/features/VacanciesFeedback/utils.ts:3` | 6 строк | Функция не вызывается. |
| `i18nGetValueByKey` | `src/localization/index.ts:17` | 5 строк | Экспорт не имеет ссылок. |
| `applyBoardArchiveFilters` | `src/redux/projects/thunks/archive.ts:105` | 4 строки | Экспортируемый alias без потребителей. |
| `applyBoardArchiveSort` | `src/redux/projects/thunks/archive.ts:110` | 4 строки | Экспортируемый alias без потребителей. |

В эту таблицу не включены `BarChartAnalytics`, `IncomingDocumentView` и `OutgoingDocumentView`, поскольку они уже учтены вместе с полностью мёртвыми файлами в предыдущем разделе.

Рекомендация: удалять небольшими тематическими коммитами. Для `projectsActions`, thunk-функций и элементов незавершённого UI перед удалением достаточно короткого подтверждения владельца соответствующего функционала, что они не являются заготовкой для ближайшей задачи.

## 3. Экспортируемые типы без потребителей

Уровень уверенности: высокий. Типы не существуют в runtime и не используются TypeScript-кодом проекта.

| Тип | Расположение |
|---|---|
| `ProjectsState` | `src/types/features/projects.ts:297` |
| `DocumentCreateFormValues` | `src/types/features/documentsFlow.ts:233` |
| `TaskViewState` | `src/types/features/taskView.ts:41` |
| `FinanceRootMetricKeyValue` | `src/types/features/analytics.ts:29` |
| `CitizenAppealsRootMetricKeyValue` | `src/types/features/analyticsAppeals.ts:29` |
| `ClientsDepartmentRootMetricKeyValue` | `src/types/features/analyticsClientsDepartment.ts:27` |
| `HrRootMetricKeyValue` | `src/types/features/analyticsEmployees.ts:30` |
| `TransportRootMetricKeyValue` | `src/types/features/analyticsTransport.ts:27` |
| `PurchaseTaskDecision` | `src/types/features/purchases.ts:189` |
| `FinanceBreakdownLabelKey` | `src/localization/index.ts:14` |

Рекомендация: удалить вместе с cleanup-коммитом типов. Риск для runtime отсутствует, но после удаления нужно повторно запустить TypeScript, чтобы поймать возможные строковые или сгенерированные зависимости вне `src`.

## 4. Неиспользуемые импорты, переменные и параметры

TypeScript обнаружил 38 диагностик `TS6133`/`TS6196`.

| Файл | Неиспользуемые символы |
|---|---|
| `src/app/(dashboard)/(analytics)/analytics-appeals/layout.tsx:9` | `AnalyticsReportType` |
| `src/app/(dashboard)/(analytics)/analytics-employees/layout.tsx:9` | `AnalyticsReportType` |
| `src/app/(dashboard)/(analytics)/analytics-finance/layout.tsx:9` | `AnalyticsReportType` |
| `src/app/(dashboard)/(analytics)/analytics-summary/layout.tsx:6` | `AnalyticsHeader`, `backLinkTitle` |
| `src/app/(dashboard)/(analytics)/analytics-tko/layout.tsx:10` | `AnalyticsReportType`, `dashboardData` |
| `src/app/about/page.tsx:1` | `React` |
| `src/components/BackLink.tsx:3` | `React` |
| `src/features/Analytics/AnalyticsAppeals/AppealsTotal/index.tsx:9` | `loading` |
| `src/features/Analytics/AnalyticsAppeals/CallsTotal/index.tsx:9` | `loading` |
| `src/features/Analytics/AnalyticsAppeals/index.tsx:101` | `actualDateLabel` |
| `src/features/Analytics/AnalyticsHeader/HeaderBranchesDropdown.tsx:3` | `React` |
| `src/features/Analytics/AnalyticsHeader/index.tsx:3` | `React`, `HeaderBranchesDropdown` |
| `src/features/Analytics/AnalyticsTko/TkoPolygonsDetail/TkoPolygonAccordionItem.tsx:5` | `memo` |
| `src/features/Analytics/AnalyticsTko/TkoWeekPolygonsDetail/charts/GarbageTrucksBarChart.tsx:16` | параметр `index` |
| `src/features/Analytics/AnalyticsUniversalChart/index.tsx:5` | `React` |
| `src/features/Inventory/InventoryMyItems/index.tsx:4` | `Button` |
| `src/features/News/index.tsx:11` | `ProfileBlock` |
| `src/features/News/NewsCreate.tsx:4` | `Widget`, `Check` |
| `src/features/News/NewsDetail.tsx:166` | `readingTime` |
| `src/features/Notifications/NotificationsBell.tsx:46` | `latestLoading` |
| `src/features/Organizations/index.tsx:3` | `Plus`, `Button`, `user` |
| `src/features/Organizations/OrganizationItem/index.tsx:22` | `router` |
| `src/features/Organizations/OrganizationItem/OrgInfo.tsx:24` | `router` |
| `src/features/Projects/ProjectView/Kanban/KanbanCard/CardSubtasks.tsx:3` | `Xmark` |
| `src/features/Projects/ProjectView/Kanban/KanbanCard/KanbanCardMenu.tsx:3` | `PaperPlane`, `TrashBin`, `handleDelete` |
| `src/features/Purchases/PurchaseDetail.tsx:5` | `Switch`, `currentUserId` |
| `src/redux/organizations/organizationsSlice.ts:5` | `OrganizationDetail`, `OrganizationUser` |
| `src/redux/taskView/thunks/cards.ts:121` | параметр `dispatch` |

В некоторых строках таблицы несколько диагностик сгруппированы по одному файлу, поэтому количество строк таблицы меньше 38.

Рекомендация: удалять после крупных кандидатов. Например, удаление `ProfileBlock` и `HeaderBranchesDropdown` автоматически устраняет связанные неиспользуемые импорты и не должно учитываться дважды.

## 5. Недостижимые ветки управления

ESLint не нашёл нарушений следующих правил:

- `no-unreachable`;
- `no-constant-condition`;
- `no-unreachable-loop`;
- `no-fallthrough`.

Это означает, что в текущем AST нет очевидного кода после безусловного `return`/`throw`, постоянных условий вида `if (false)` и недостижимых циклов. Результат не доказывает отсутствие бизнес-веток, которые никогда не возникают из-за данных или состояния на сервере.

## Ограничения и риски

1. Статический анализ не видит обращение к модулю или export по строке, если путь формируется во время выполнения. Для найденных кандидатов таких обращений не обнаружено, но перед удалением Redux API стоит выполнить smoke-тест соответствующего раздела.
2. Неиспользуемый export может быть намеренной заготовкой. Для текущего приватного приложения это всё равно технический долг; если функция нужна для ближайшей задачи, лучше связать её с тикетом и сроком.
3. Полный `tsc` сейчас выдаёт многочисленные ошибки типов компонентов HeroUI, не связанные с мёртвым кодом. В этом аудите из вывода TypeScript отбирались только коды `TS6133`, `TS6192`, `TS6196` и `TS6198`.
4. В `eslint.config.mjs` правило `@typescript-eslint/no-unused-vars` явно выключено. Поэтому обычный `npm run lint` не предотвращает появление новых неиспользуемых символов.

## Рекомендуемый план очистки

### Этап 1. Полностью неподключённые файлы

Удалить четыре файла из раздела 1. После удаления запустить:

```powershell
npm.cmd run lint
npm.cmd run test
```

### Этап 2. Runtime-экспорты

Удалить подтверждённые функции и компоненты из раздела 2 тематическими группами:

1. аналитика и новости;
2. документооборот и вложения;
3. Redux thunks/actions;
4. HelpDesk и accessibility;
5. вспомогательные функции статусов и локализации.

После каждой группы проверить соответствующий пользовательский сценарий.

### Этап 3. Типы и точечные символы

Удалить типы из раздела 3 и оставшиеся импорты/переменные из раздела 4. Запустить TypeScript с `noUnused`-флагами и убедиться, что количество этих диагностик стало равно нулю.

### Этап 4. Защита от повторного накопления

После устранения текущего baseline рекомендуется:

1. Включить `@typescript-eslint/no-unused-vars` хотя бы в режиме `warn`.
2. Добавить отдельную CI-команду с `--noUnusedLocals --noUnusedParameters`.
3. Периодически запускать анализ неиспользуемых файлов/экспортов, например через `knip` или существующий AST-аудит.
4. Не оставлять неподключённую реализацию «на будущее» без ссылки на конкретную задачу.

## Критерии завершения cleanup-задачи

Очистку можно считать завершённой, если:

- четыре неподключённых файла удалены либо для каждого документирован реальный потребитель;
- у каждого оставшегося export из разделов 2 и 3 есть подтверждённая ссылка в проекте;
- TypeScript не выдаёт диагностик `TS6133`/`TS6196`;
- lint и тесты проходят без новых ошибок;
- выполнен smoke-тест аналитики, документооборота, канбана, закупок, новостей и HelpDesk;
- cleanup разбит на небольшие коммиты, которые можно откатывать независимо.

