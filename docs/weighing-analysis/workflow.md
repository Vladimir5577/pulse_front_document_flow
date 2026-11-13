# WeightingApp 1.3.0.19 — рабочий процесс, железо, интеграции (план миграции в веб)

Источник: декомпиляция ILSpy (`WeightingApp.exe`, `.Terminal`, `.SKUD`, `.Scoreboard`, `.VideoSurveillance`, `.Speech`, `.C1Insertion`, `.Exports`, `.EmailPost`, `.AxleLoad`, `.BL`, `.Data`, `.Reports`, `.UsbKeyReader`, `WeightingAppCom`).
Только проверенные по коду факты. Кириллица в дампе — мохибейк, тексты восстановлены по смыслу и по SQL-сидам; точные строки в отчёте не цитируются.

---

## 0. Общая архитектура (что важно для миграции)

- Толстый WinForms-клиент (.NET 4.5, MetroFramework, EF6/`SQLContext`), **прямой доступ к SQL Server `WeightingApp-db`** (никакого API-слоя). Схема досоздаётся самим приложением при старте (`DatabaseChecker`: `ALTER TABLE`, триггеры `trigger_CreateWeightRoom`, хранимки `TTN_1T_Header`, `TTN_1T_CargoData`, `TTN_1T_LoadUploadOperations`, `TTNInner`, `TTNInner2`, VIEW `Lab_Register_View`).
- Одна станция = «весовая» (`dir_WeightRoom`), до **2 платформ** (`TabCtrl_Platforms` → два независимых `WeightingCoreControl`), каждая со своим комплектом настроек (`Settings_Terminal`, `Settings_SKUD`, `Settings_Scoreboard`, `Settings_VideoSurveillance`, …) и своим `PlatformNumber` 1/2.
- Лицензирование: USB-донгл **Guardant** (`GrdDT.GSII64`, ProgramNumber=5, BitMask=12318, ячейки 1..29 = флаги модулей) + программные лицензии Guardant Station (`guardant.nais.ru:9000`, список `AvailableLicenses` с `Name/Expired/ValidUpToDate`). Если донгл не найден — `IsProgrammicalLicenseMode = true` и проверка по именам лицензий («основной модуль», «двойная платформа», «модуль видео», «скан/распознавание номеров», «скуд …», «табло», «почта», «нагрузка на ось», «аудит», «кфх», «лаборатория», «с1 интегратор», «экспорт», «редактор», «сервер»).
- Режим работы станции задаётся файлом `weightingmode.dat` («notshow,isflow») и диалогом `IsFlowWeightForm` на старте: обычное взвешивание / **поточное (по пропускам)**.

---

## 1. Пошаговый рабочий процесс оператора

### 1.1 Вход
1. `FormLogin`: проверка подключения к БД (`ConnectionManager.TestConnection`), при ошибке — `FormConnection` (строка подключения), иначе выход.
2. Выбор **весовой** (`mcb_WeightRooms`, `GetRooms()`), логин из списка пользователей, пароль.
3. `UserCheck(user, MD5(password))`; отказ, если `null` или `Deleted`.
4. В контекст пишутся `CurrentLogonUserId/Name`, `IdWeightRoom`, `IdGroup`, `HasRootAccess = (id_dir_UserGroups is null or 0)`, RUS-имена полей; выбранные комната/логин кэшируются в user-settings. Далее `FormSplashScreen` → `FormMain`.
5. Права: `dir_GroupAccessPermission` по тегам. Теги: `T001-A***` — Enable, `T001-B***` — Visible, `T001-N***` — инверсия (Enable = !Assigned). Ключевые: `T001-A002` = разрешить нулевой вес, `T001-A004` = разрешить ручной вес при весе на платформе.

### 1.2 Экран взвешивания (`WeightingCoreControl`)
- Верх: поле веса `tb_Weight`, 4 плитки светофоров (`btn_TrafficLightR1..R4`), 2 шлагбаума (`btn_BarrierLeft/Right`), плитки «Первое»/«Сохранить»/«Отмена».
- `MainInfoTabCtrl`: вкладка 1 «ТС/прицеп/водитель/накладная/документные брутто-тара-нетто/дата документа», вкладка 2 «оси + расчёт веса», вкладка 3 КФХ (удаляется без лицензии).
- Панель камер `FLP_CAMS` (до 6 `IntegratedLiveView`), журнал первых взвешиваний `dgv_FirstWeight` за выбранный интервал дат.
- Поле веса: белый фон = стабильно, жёлтый = нестабильно, «томатный» = ошибка связи; подсказка в тултипе.
- Двойной клик по полю веса (или плитка ручного режима) включает **ручной ввод веса в тоннах** (`isHandleWeightMode`, маска `99.999`), опрос терминала при этом отключается.

### 1.3 Первое взвешивание
1. Нажать «Первое» (`tb_FirstWeight`): из состояния `CanActivateFirstWeight` → `FirstWeight` (форма полей включается, кнопка становится «Сохранить»).
2. Заполнить обязательные поля (см. 1.6). Опционально — поиск по номеру ТС/прицепа (`mbtn_SearchTransportNumber` → `GetLastCompletedWeightInfoByTransport/Trailer`) и подстановка прошлых значений (`SetPreviousWeightInfo`: ТС, прицеп, груз, перевозчик, контрагент, водитель, фонд, поставщик, склад, тип ТС/прицепа, модель, место размещения, род груза, `DOC_Tara`, `DOC_Date`).
3. Второе нажатие «Сохранить» → проверки:
   - вес не пустой; статус стабильности `flagStableWeightData` (иначе «Показания прибора нестабильны. Сохранение запрещено»);
   - при включённых ИК-датчиках — `IRSensorsStableFlag` (10 подряд одинаковых снимков S1..S6), иначе сообщение/озвучка «Показания лучей не стабильны» и сохранение блокируется;
   - `ValidateAll`: обязательные поля + чёрный список (водитель/ТС/прицеп) с подтверждением + «некорректный текст в комбобоксах» с подтверждением сброса.
4. `SaveWeighting(isFirstWeight:true)`: правила нуля/ручного веса → аудит-проверки (см. 5.6) → `WeightRegistration(...)` (создание ТС/прицепа/связки/накладной/`weighing`) → фото всех камер → 1C → речь → очистка полей → `SetViewMode(CanActivateFirstWeight)` → перезагрузка журнала.
5. После сохранения `_weightConditionalZero = сохранённый вес + 10` (защита от повторного сохранения того же ТС).

### 1.4 Второе взвешивание
1. Выбрать строку в журнале (`dgv_FirstWeight_CellClick`) → `FillFirstWeightInfo`, `idSelectedField` = id взвешивания, `SetViewMode(SecondWeight)`, пересчёт брутто/тары/нетто.
2. Либо плитка «ТС/прицеп» (`mtb_Open_dir_TransTrail`, доступна только в режиме `FirstWeight`) → `RegWeightJournal`: выбор пропуска; если у пропуска уже есть незакрытое взвешивание — сразу подставляется первое взвешивание и включается режим `SecondWeight`.
3. Заполнить обязательные поля второго взвешивания (накладная, груз, перевозчик, контрагент, склад, …), нажать «Второе» (переход в режим), затем «Сохранить».
4. Сохранение: тот же чек-стабильности/ИК, `ValidateAll(false)`, `RecalculateWeight` (Brutto = max(1-е, текущий), Tara = min, Netto = |разница|), `SaveWeighting(false)`: обновляется **та же** запись `weighing` (`SecondWeight`, `DateTimeSecondWeight`, `FlagWeight = true`), пропуск может быть закрыт.

### 1.5 Поточное взвешивание (flow, «по пропускам»)
- Первое нажатие «Сохранить» в flow-режиме вызывает не `SaveWeighting`, а `SetTSNumberFlowManual(номер)`:
  - `FindRegisterkey(номер, EntryExit)` → `CheckStateCard` (см. 1.9);
  - если пропуск валиден: `GetWeighingStatusById_Reg_Weight` — есть незакрытое взвешивание → оно и будет закрыто, иначе создаётся новое;
  - если пропуск не найден — берётся служебная запись `"---"`, ТС взвешивается как **незарегистрированное** (сообщение «Произведено взвешивание незарегистрированного транспорта»).
- `SaveWeighting(true)` в flow сохраняет **сразу два взвешивания**: первое, затем рекурсивно второе (`need2nd = true`), причём тара берётся из поля `mtb_Tara` (фактическое), поэтому второе взвешивание оператором не требуется (`tb_SecondWeight_Click` в flow выходит сразу).
- Накладная автоинкрементом: `isAutoInvoice` → `GetAutoInvoice(SettingApp.InvoiceNumber)` либо `lastWeighingId + 1`.

### 1.6 Обязательные поля (по режимам)
| Режим | Набор |
|---|---|
| 1-е, обычное | `TransportNumber` |
| 1-е, перемещение | `TransportNumber`, `Storage` |
| 2-е, обычное | `TransportNumber`, `InvoiceNumber`, `Cargo`, `Carrier`, `Counterparty`, `Storage` |
| 2-е, перемещение | `TransportNumber`, `Cargo`, `Carrier`, `Storage` |
| Доп. флаги `Settings_App` | `NeedCargoType` → `TypeOFCargo`; `NeedFund` → `Fund`; `NeedOperationType` → `TypeOfOperation`; `NeedPlacement` → `Placement` (2-е и 1-е перемещение) |

Валидация дополнительно: формат номера ТС (`TransportNumberTextBox.IsValid`), корректность прицепа (можно пусто), число в поле веса, «Выберите склад/место размещения/груз/контрагента/перевозчика/род груза/фонд/тип операции».
Тип операции «перемещение» (`id_system_dir_DirectionTypeOperation == 3`) переключает подписи «СКЛАД-ОТПРАВИТЕЛЬ»/«СКЛАД-ПОЛУЧАТЕЛЬ» и требует склад/место на первом взвешивании.

### 1.7 Сохранение (что реально пишется)
`WeightRegistration`: транспорт и прицеп ищутся/создаются (`dir_transport`, `dir_trailer`, UPPER), создаётся `com_dir_transport_driver_trailer` (водитель, типы, модели), `weighing_info`, при наличии любых реквизитов накладной — `dir_invoice` + `com_dir_invoice_dir_storage` (груз, склад/место, поставщик, тип упаковки, точки погрузки/выгрузки, род груза, цены, документные брутто/нетто/тара, дата), затем `weighing`.
- 1-е: `FlagWeight = false`, `FirstWeight`, `HandleFirstWeight`, `id_firstWeight_user`, `Ref = Guid.NewGuid()`, `FirstWeight1C = SecondWeight1C = false`.
- 2-е (update): `FlagWeight = true`, `SecondWeight`, `HandleSecondWeight`, `id_secondWeight_user`, `DateTimeSecondWeight`; автоинвойс при необходимости пишется в `auto_invoice`.
- Пропуск (`reg_weight`): «разовый» (`id_system_dir_typeOfPass == 2`) гасится (`PassEnabled = false`), «временный» (`== 1`) гасится по истечении `DatePassExpiry + TimePassExpiry`.
- `HandleFirst/SecondWeight` — ручной вес (если вводился); отчёты и SQL используют `COALESCE(Handle…, …)`.

### 1.8 Печать, фото, звук
- Печать — вручную из журналов/отчётов (FastReport: `Talon*`, `TTN_Internal`, `TTN_Internal2`, `SP9/SP10/SP11`, `AcceptanceCertificate`, `Invoice`, `InvoiceTorg12`, `CargoAct`, `Register`, `AxleReport2`, `TSCard(WithAxles)`, `ReportFirstWeight/FullWeight/FullWeightFlow/…`, `BarCodeGeneration`). Автопечати после сохранения нет; автоматически печатается только акт недостачи (`AcNedostachiPrint`) при превышении допуска НЕТТО по документам.
- Фото: при сохранении — по всем включённым камерам `Weighting_{id}_{first|second}_{cameraNo}.jpeg` в `Settings_App.PhotoDirectory`, запись в БД (`SaveWeighingPhoto`). Аудит: `Audit_{auditId}_{n}.jpeg` в каталог аудита.
- Звук: `Speech` (MS SAPI `SpeechSynthesizer` или Google), шаблон сообщения с плейсхолдерами (вес, номер ТС, «нарушены датчики»), есть конвертер числа в русскую пропись (тонны/килограммы).

### 1.9 Пропуск / магнитная карта / штрихкод
`reg_weight` (реестр пропусков) — вкладки: **Ключи** (`Keys`, IronLogic Z2 USB или KPO W1..W3), **Распознавание номера** (`NumberRecognition`), **Штрихкод** (`BarCode`), **Въезд-выезд** (`EntryExit`, для flow).
Статусы `StatusMagneticCard`: `Valid=0`, `Expired=1`, `Issued=2`, `NoIssued=3`, `Deactivate=4`, `NotRegistered=5`, `Unknown=0xFF`. Правила (`CheckStateCard`): `PassEnabled=false` → недействителен; «Постоянный» + статус «Выдан» → валиден; «Временный» + «Выдан» + не истёк срок → валиден (и `UpdateRegisterTransportKeyStatus(...,1)`), иначе `NotRegistered`/`Expired`. При успехе — поиск открытого взвешивания, иначе запрет с текстом «Вид пропуска … ТС … имеет статус …».

### 1.10 Отмена / удаление / редактирование
- «Отмена» (`tb_CancelFirst/SecondWeight`): очистка полей, `CanActivateFirstWeight` (в `CanActivate` кнопка отмены заблокирована).
- Удаление в журнале (`btn_deleteWeighting`): подтверждение → `DeleteFirstWeighting(id)` — **логическое** удаление (`Deleted=true` у `weighing`, `weighing_info`, накладной, доп. характеристик); запрещено, если `FlagWeight=true` («взвешивание завершено»). В 1C уходит `delete=true`.
- Редактирование (`mtRedact`): двойное нажатие — 1-е включает форму, 2-е удаляет первое взвешивание и сохраняет новое с **прежней датой** (`isBetweenSave = true`, `old = DateTimeFirstWeight`).
- Очистка веса (`btn_clearWeight`): подтверждение `DoNotShowAgainForm` → `BaseTerminal.SetToZero()` (команда обнуления конкретного терминала); если терминал выключен в настройках — предупреждение.

### 1.11 Алерты
`mtb_AlertMessage` (панель на экране) + озвучка: нестабильный вес, нарушение ИК-датчиков (перечисление №), статус пропуска, «Взвешивание уже произвелось», «нетто по документам не указано/неверно», аудит (время на предприятии, историческая тара), ошибки терминала (тултип + цвет поля).

---

## 2. UI-состояния, таймеры, пороги

### 2.1 `WeightControlViewMode` × `WeightButtonViewMode`
`WeightControlViewMode`: `CanActivateFirstWeight`, `FirstWeight`, `CanActivateSecondWeight`, `SecondWeight`.
`WeightButtonViewMode`: `Disabled` (Silver, кнопка off), `CanActivate` (DarkGreen, текст «Первое»/«Второе», отмена Silver+disabled для 1-го, Yellow+enabled для 2-го), `CanSave` (Lime, текст «Сохранить», отмена Yellow+enabled).

Переходы `SetViewMode`:
| Состояние | 1-я кнопка | 2-я кнопка | Обязательные поля |
|---|---|---|---|
| `CanActivateFirstWeight` | CanActivate | Disabled | сняты |
| `FirstWeight` | CanSave | Disabled (остаётся как было) | 1-го взвешивания |
| `CanActivateSecondWeight` | Disabled | CanActivate | сняты |
| `SecondWeight` | Disabled | CanSave | 2-го взвешивания |

`Save` активен только если `flagStableWeightData || isHandleWeightMode` и (при включённых ИК) `IRSensorsStableFlag`.

### 2.2 Таймеры (значения из кода/сида)
| Таймер | Интервал | Назначение |
|---|---|---|
| `TerminalTimer` | **500 мс** | опрос веса, `_FlagTruckOnWeight`, стабильность, счётчики шлагбаумов, e-mail период |
| `TerminalControl` | 15 мс, порог накопления **110 мс** | индикация ошибки терминала (поле «томатное») |
| `tmr_SkudMonitor` | **500 мс** | автоматы светофоров/шлагбаумов |
| `ScoreboardsOne/TwoTimer` | из `Settings_Scoreboard.ScoreboardInterval` (сид 500 мс) | отправка веса на табло |
| `AuditTimer` | **20 мс** | аудит: стабильный вес, фото, макс. вес |
| `LabTimer` | 1000 мс | подсветка строк журнала по статусу лаборатории |
| `timer1C` | 30 000 мс | досылка в 1C |
| `autoReconnect1c` | 60 000 мс | переподключение к 1C |
| `timerWakeUpServer` | 180 000 мс | «wakeUp» сервера 1C |
| `timerSendAllTo1c` | 1 800 000 мс | массовая досылка |
| `FullFastPacket` (`tFullFastPacket`) | сид 60 000 мс (UI 60 000) | цифровой паспорт, быстрый полный пакет |
| `ShortPacketTimer` | 1 500 000 мс | короткий пакет |
| `MaxWeightTimer` | 1 800 000 мс | максимальный вес |
| `SensorsTimer` | 300 000 мс | коды датчиков |
| `GrafikDataTimer` | 1 800 000 мс | график/диагностика |
| `TempTimer` | UI 1 200 000 мс (сид 1 500 000) | температура/влажность |
| `UptimeTimer` / `WriteLongPacketTimer` | 43 200 000 мс | uptime / длинный пакет |
| `timerKeyCheck` (FormMain) | 1000 мс | проверка ключа |
| Поток распознавания (FormMain) | `Thread.Sleep(100)` | цикл распознавания номеров |
| Таймеры экспорта/интеграции | `TimePeriod * 60 000`, `DownloadPeriodTime * 60 000` | выгрузка/загрузка |

### 2.3 Пороги и константы
- `Settings_Terminal.WeightConditionalZero` — «условный ноль» (сид **0.5 т**): вес > порога = «ТС на платформе»; после сохранения поднимается до «сохранённый вес + 10».
- Стабильность (Modbus/Socket и общий): 6 подряд равных выборок (`resultCount > 6`) при опросе 500 мс ≈ 3.5 с.
- Стабильность внутри терминала (`MeraVesy`, `Midl`, `CTTalfa`, `Fiztech`): `|Δ| ≤ 0.02` на протяжении **> 15** выборок (`CountStab = 15`).
- Стабильность `BT007`: 4 совпадения из 5 (`CheckStableWeightStatePrev`).
- Авто-шлагбаум (2 шлагбаума, режим 1 или 3): закрытие при `_FlagTruckOnWeight && counter > 10 000 мс && CheckStableWeightData() && !weighingSaved`; открытие при `!FlagTruckOnWeight && counter > 10 000 мс`; счётчики += 500 за тик.
- Один шлагбаум (режим 2): те же условия с порогом **5 000 мс**.
- Аудит: фото по таймеру `PhotoPeriodSec`, ожидание выезда водителя `DriverOutSec`, допуск исторической тары `HistoricalTarasDelta` (г → кг), мин/макс время на территории `MinLocation/MaxLocation` (мин), порог старта `limitOfStart`.
- Ручной вес: при весе на платформе ≥ условного нуля требуется право `T001-A004`; нулевой вес — `T001-A002`.

---

## 3. Оборудование и протоколы

### 3.1 Терминалы весов (`WeightingApp.Terminal`)
`ConcreateTerminal(terminalType, …)` по числу из `Settings_Terminal.TerminalModelValue`. Enum `TerminalTypes` (0..16):
| № | Класс | Интерфейс/протокол (проверено) |
|---|---|---|
| 0 | `BT007` | RS232/485 ASCII. Запрос веса — байт **0x10 (DLE)**, обнуление — **0x0D (CR)**. Ответ `= <число> $`/`%`, парсинг, минус, стабильность по 5 выборкам |
| 1 | `BT009` (`BT007_BT008_BT009`) | NAIS «W»-протокол: `W{адр}GX` (8 байт ответ, вес float + флаги), `W{адр}.X`, `W{адр}sX` (14), `W{адр}rX` (152), `W{адр}bX` (53), `W{адр}X1..X9`,`X:`,`X;`,`X<`, `W{адр}CX`, `W{адр}kX`, `W{адр}8X`, `W{адр}:X`, `W{адр}OX` (ноль) |
| 2 | `MidlVDA12YA` | RS232, шлём **0x0A**, ответ ≥18 байт; вес = 6 байт BCD-подобно (`key[5]*100000+…+key[0]`)/1000; ноль — «13» |
| 3 | `Merav4000` | ASCII: запрос `W`, ответ `+`/`-` + 7 цифр → `dddd,d` |
| 4 | `MicrosimM0601_M_5_01` | пассивный приём ASCII, парсинг числа |
| 5 | `CAS_CI6000A` | пассивный, ASCII-кадры CAS |
| 6 | `TensoM_Tb003` (`TB003_05D`) | по `SerialPort.DataReceived`, кадры с `0xFF`; запрос — `0x10`, есть BCD-декодеры |
| 7 | `TensoM_Tb6_43` | OLE-DLL TenzoM: `Controller.ScAuto`, `GetWeight(1,1)`, `GetStatus` (`-5002` = стабильно, `-5003` = нет), ошибки `-5000/-5001/-5006/-5007/-5008` |
| 8 | `FizTech9` | пассивный, ASCII, вес в граммах/кг, ноль «13» |
| 9 | `FizTechUni` | OLE FizTech: `GetWeight()`, `GetStabil()` |
| 10 | `BT_13` | NAIS: `W{адр}gX` (8 — вес + биты «ось готова»/«стабильно»), `W{адр}sX` (14), `W{адр}rX` (152), `W{адр}bX` (53 — оси), `W{адр}k{n}` (22 — БК), `W{адр}JX/EX/CX/8X/oX/QX/UX` (полный пакет), `W{адр}OX` (ноль). Событие `AxelsReadyEvent` |
| 11 | `MeraVesy` | пассивные строки `ww…kg` (`ww00000000kg` = 0), вес = uint/1000; связь lost если нет данных > 600 мс |
| 12 | `Nevskiy` | через Win32-поток `GetWin32PortStream(COM)` (не `SerialPort`) |
| 13 | `CTTalfa` | пассивный ASCII, стабильность 15×0.02 |
| 14 | `MicrosimM0601CAS` | пассивный, вычищает всё кроме цифр и точки |
| 15 | `MidlVDA12YA_Constant` | вариант MIDL через Win32 DCB/OVERLAPPED |
| 16 | `CAS_CI200` | ASCII `W{адр}GX` |

Общее: `SerialPort` (ReadTimeout 2000, WriteTimeout 500, ReadBuffer 4096), `Redis`-нет; при ошибке записи порт переоткрывается; TCP-вариант (`UseSocket`) для BT009/BT013/Midl/MeraVesy/Nevskiy/CTTalfa (connect + ping). Множитель `MultiplierWeight` пересчитывает единицы.

### 3.2 Пакеты NAIS BT-13/BT-009
- `WeightPacket` (8 байт): `float weight` (offset 1), `signal` (offset 5), бит1 = стабильно, бит2 = «ось готова», контрольная сумма.
- `ShortPacket` (14): вес, `maxSpeedUp[2]`, `maxOffset[2]` (sbyte), `temperature` (sbyte), `humidity`, `reachlessSensor`, checksum.
- `LongPacket` (152): вес, число попыток поверки, номер терминала, 12 серийников датчиков (7 байт каждый), число отключённых датчиков, 12 кодов веса (int32), 2 контрольные суммы, интервал поверки, дата поверки (BCD: день/месяц/год), checksum.
- `AxlePacket` (53): `weightTS`, `axles[9]` (float), `axlesCount` (byte 41), `speed` (42), `direction` (43), `isStabil` (44), `errorCodes` (45).
- `BCPacket` (22): температура, влажность, флаги, давление, смещения, «скорости», «проскальзывание платформы», макс. скорость, серийник.
- `FullLongPacket`/`FullLongFastPacket`: агрегат + `jumperPosition`, `dateofProgramming`, `temperatureTerm`, `numberofPoverka`, `dateofPoverka`, `voltage`, `weightCount`, `platformNumber`, `maxSpeedUp` (только Fast).
- `MaxWeightPacket`, `TreminalTemperatuePacket`, `HumidityPacket`, `PoverkaNumberPacket`, `SumPZUPacket`, `WeightCodesPacket`, `UptimePacket` — для цифрового паспорта.
Все пакеты имеют `DpPacketBase`: `terminalNumber`, `guardantNumber`, `timeStamp`, `command`, `timeStampUtc`.

### 3.3 Modbus TCP (только весовой терминал!)
- `Settings_Terminal`: чекбокс «Оборудование ModbusTCP», поля `IP` (сид `127.0.0.1`), `Port` (сид `502`).
- Подключение `TcpClient` + `ModbusIpMaster.CreateIp`, `Retries = 0`, `ReadTimeout = 1500 мс`, ожидание connect 3000 мс; при обрыве реконнект не чаще 1 раза в 10 с.
- **Карта регистров: `ReadHoldingRegisters(0, 4)`**, байты складываются little-endian и первые 4 байта читаются как `Single` — т.е. **вес = 32-битный float в holding-регистрах 0–1 (запрос 0..3)**. Тест соединения в настройках читает `ReadHoldingRegisters(0, 2)`.
- Стабильность: 6 одинаковых значений подряд.

### 3.4 СКУД: шлагбаумы, светофоры, ИК-датчики, ключи — **НЕ Modbus**
Это контроллер **NAIS KPO** (`WeightingApp.SKUD`, класс `SKUD`/`KPO`): RS232/RS485 или TCP (Ping + socket), по умолчанию 9600/8/None/One, `NetworkAddress` (сид «1»), опрос 500 мс.
Команды — ASCII `:0{адрес}{команда}` + **CRC8 Maxim** (2 hex) + `\r`:
| Команда | Смысл |
|---|---|
| `R01H/L` … `R06H/L` | светофоры/реле R1..R6 (H=вкл, L=выкл) |
| `K01H/L` … `K04H/L` | шлагбаумы K1..K4 (10 повторов подряд для надёжности) |
| `S` / `s` | статус ИК-датчиков (2 байта hex → 8 бит; S1=бит7 … S6=бит2) |
| `W` | чтение магнитной карты (W1..W3, Wiegand-26 → «код,номер») |
| `M` | состояние доп. оборудования (R1..R6, K1..K4) |
| `m{0|1|2}` | сброс линий (`ResetGroup.All/R/K`) |
| `GI/GS/GM` | режим опроса датчиков (авто / по изменению / вручную) |
| `t0C/t18/t32/t64/tFF` | интервал опроса датчиков |
| `JS/JM` | режим опроса считывателей |
| `NL/NH` | формат карты (Wiegand-26 / Touch Memory) |
| `PH/PL` | вкл/выкл опрос считывателя |
| `uH/uL` | запрет/разрешение ответов |
| `vH/vL` | полярность считывателя |
| `Q{baud}` | скорость (4800/9600/19200) |
| `a0{new}` | смена сетевого адреса |
Штатные автоматы: `onLoadMainWindow(true/false)` (режимы R1/R4 ↔ R2/R3), `onLoadMainWindow2` (только R2/R3), `TrafficLight2` (R02/R03), `SwitchOffTrafficLight` (все R01..R06 L), `Barrier(K*, DiodEnable)` (K01..K04 H/L ×10).
Режимы: шлагбаумы 0 ручной / 1 «2 шлагбаума» / 2 «1 шлагбаум» / 3 «2 шлагбаума всенаправленный»; светофоры 0 ручной / 1 автоматический / 2 «автоматический, внутренние»; считыватель 0 полуавтомат / 1 автомат; формат 0 Touch Memory / 1 Wiegand-26.
ИК: `Control_S1..S6` + `Invert_S1..S6`; стабильность — 10 подряд успешных снимков.
USB-считыватель ключей — отдельный `IronLogicZ2USB` (COM, `ReadLine`, «No card»).

### 3.5 Табло (`WeightingApp.Scoreboard`)
Модели: `"0"` = **CAS CD-3000** (бинарный кадр 22 байта, `ST,GS/US,GS` + вес + `KG`/`t`), `"1"` = **YHL-50** (ASCII, реверс цифр + `0=`/`00-`), `"модель 2"` = **Мегапром** через `condll.dll` (`OpenLinkPort("ip:port")`, `SimpleTextOut`, CP1251). Интерфейсы: RS232 (только не для «2»), Ethernet (`condll.dll`); для YHL/CAS — свой TCP-сокет при `UseSocket`.
Интервал отправки = `ScoreboardInterval` (сид 500 мс), отправляется текущий вес `terminalWeightData`, `FlagStable=true`, `Unit=false`.

### 3.6 Камеры, распознавание (avlpr), фото
- Live view: **VLC** (`Vlc.DotNet`), URL из `Settings_VideoSurveillance.IP` (сид `rtsp://10.0.1.150:554/t0`), логин/пароль, опции `--repeat --loop -R :rtsp-user :rtsp-pwd :network-caching=1000..3000`; перезапуск по таймеру, если состояние ≠ Playing/Opening. Снимок: `TakeSnapshot(...,1280,720)`.
- Модуль Hikvision (`CHCNetSDK`, `NET_DVR_Login_V30`, `NET_DVR_RealPlay_V40`, `CaptureJPEG`, `CapturePictureBlock_New`, `MakeKeyFrame`) присутствует в библиотеке (запись/снимок, WaitTime 3000, TryTimes 3).
- Распознавание: DLL **`avlpr.net_ie_3_1_2.dll`**, `LicensePlateRecognizer` (`TypeRecognizer.SSDDNN`, `MinPlateWidth`/`MaxPlateWidth`, `MinWeight`, `ThreadCount`, папка лицензий). Поток `FormMain.Recognize()`: каждые 100 мс для каждого включённого канала (1/2/4 канала в зависимости от числа платформ) берёт снимок камеры и распознаёт; лучший результат = max `Weight` в `Track`, `Y → У`; результат уходит в `SetRecognizedNumberToTextBox`.
- Режимы модуля: 0 «Вспомогательный» (только подставляет номер, не сохраняет), 1 «Полуавтоматический», 2 «Автоматический» (при стабильном весе и валидном пропуске сохраняет сам). Регулярка номера: `^\w?(\d{3})(\w{2}(\d{2,3})?)?`.
- Фотоснимки и БД-записи — см. 1.8.

### 3.7 Динамическое взвешивание по осям (`WeightingApp.AxleLoad`, `AxleChartControl`)
Настройки `Settings_AxleLoad`: `Interval` (опрос терминала, мс; сид 400), `InterAxle` (мин. вес разделения осей, кг; сид 800), `limitOfStart` (сид 80), `Window` (окно скользящего среднего; сид 3), `PeriodDelay` (с; сид 15), `AxleMode` (направление/режим), `AxleNotification`, `MinAxle`, `Type` (**0 = BT009, 1 = BT_13**; сид 0).
- `Type == 1`: оси берутся готовым `AxlePacket` от BT-13 (`W{адр}bX`), рисуются столбцы, сохраняются в `dir_TerminalAxle` (axles, direction, errorCodes, axlesCount, speed, isStabil, weightTS).
- `Type == 0` (`AxleMode == 1`): авто-старт, когда вес > `limitOfStart*0.001`; таймер `Interval` пишет точки `(t, weight)` через `GetInstanceWeight()`; остановка, когда точка `PeriodDelay` назад больше текущего − 0.2; затем:
  1. `AxleCounter.GetAxlesDataResult(points, window, interval, intAxles)`: удалить первую точку и `Y==0`, отбросить `Y>60` (т) и `Y<0.8` (т); `FiltersManager.MovingAverageFilter(window)`; линейная регрессия (Accord `OrdinaryLeastSquares`); отклонение сглаженной кривой от линии; поиск локальных минимумов; «столбец» фиксируется, когда отклонение растёт на `intAxles*0.001`; последняя точка добавляется как ещё одна ось; первая ось отбрасывается, если ≤ 0.1;
  2. `MinAxle` группирует мелкие столбцы (<MinAxle) в предыдущую ось;
  3. `AxleMode == 2`: из каждой оси вычитается базовый стабильный вес (`StableWeight`), старт по кнопке «Рассчитать», стоп по `weight <= 0`, после — автосохранение осей и графиков; `AxleMode == 1` — только файлы графиков;
  4. 5 × `GetConstantWeight()` c паузой 500 мс для «дотягивания» показаний.
- Графики сохраняются в `.\charts\wei_{id}_{дата}.jpeg` и `clmn_{id}_…`, координаты — в лог `coords`.
- Проверка перед сохранением `CheckAllConditionsForSaving` (модель ТС/прицепа, наличие номеров, `AxleNotification`).

---

## 4. Автоматический цикл (СКУД + распознавание/ключ)

`AutomaticWeightingStatus` (`WeightingStatus.Not|Yes`) — две «защёлки»: `FlagFirstWeight` (есть незакрытое взвешивание / можно первое) и `FlagSaveWeight` (взвешивание уже сохранено для текущего стояния ТС).

1. **Появление ТС**: `TerminalTimer` (500 мс) читает вес; `tmpWeight > WeightConditionalZero` → `_FlagTruckOnWeight = true`. Падение веса ≤ порога → `_FlagTruckOnWeight = false`, `AWS.FlagSaveWeight = Not`, сброс счётчика ошибок; при выключенном распознавании/ключах сбрасывается и номер.
2. **Светофоры (авто, режим 1)**: при появлении веса `onLoadMainWindow(true)` + R1/R4 (въезд ближний/выезд дальний) по фронту; при уходе веса R2/R3 и возврат R1/R4; `lightStatus` не даёт повторно дёргать реле.
3. **Светофоры (режим 2, «внутренние»)**: только R2/R3 — включаются, пока вес ≥ порога и `FlagSaveWeight != Yes`; выключаются после сохранения или при уходе веса.
4. **Шлагбаумы**: см. 2.3; после сохранения (`ManageBarrierTrafficLightAfterSaving`) в зависимости от `BarrierWorkMode`: 1 — на первом взвешивании открыть выездной (R…/K out), на втором — въездной; 2 — всегда въездной; 3 — оба.
5. **Идентификация**: (а) считыватель KPO/USB → `KPO_KeyRead` → `RegistrationWeightByReadedCard`; (б) распознавание номера → `SetRecognizedNumberToTextBox`; (в) штрихкод талона → `MtEnterBarCode_Click`; (г) ручной ввод номера.
6. **Готовность к сохранению**: `_FlagTruckOnWeight` + стабильный вес (`CheckStableWeightData`) + валидный пропуск (`AWS.FlagFirstWeight`) + не `AWS.FlagSaveWeight` + (ИК стабильны). Только тогда `RegistrationWeightByReadedCard`/`SetRecognizedNumberToTextBox` сами вызывают сохранение (режимы 1/2) либо заполняют поля (режим 0).
7. **После сохранения**: `AWS.FlagSaveWeight = Yes` (блокирует повтор до схода ТС), `_FlagTruckOnWeight = false` (для авто-распознавания/штрихкода), фото, 1C, e-mail, светофоры/шлагбаумы, очистка формы, `_weightConditionalZero = вес + 10`.
8. **Незарегистрированный ТС**: если ключ/номер не найден — служебная запись `"---"`, взвешивание проходит, выводится предупреждение.

---

## 5. Интеграции

### 5.1 MQTT / «цифровой паспорт» (NAIS)
- Клиент — внешняя библиотека `NAISEx` (`CloudIotMqttExample`): `StartMqtt()`, `ShutDownWork()`, `publishMsgsEvent`, `publishChatMsgsMosquito`; `opts.PassportKeyNumber = GuardantStationCore.Licenses.First()`.
- Подписки на чат/системные ответы: `{opts.sub_chat_topic}_answer`, `{opts.sub_chat_topic}_system_answer` (QoS 1). Остальные топики задаются внутри `NAISEx` (в декомпилированных сборках их нет).
- Режимы: `DpMode = 1` — поток телеметрии по таймерам (`FullFastPacket` 60 с, `ShortPacket` 15 мин, `MaxWeight` 30 мин, `Sensors` 5 мин, `Grafik` 30 мин, `Temp` 15–25 мин, `Uptime` 12 ч); `DpMode = 2` — только сравнение с эталоном и алерты.
- JSON полного пакета: `{"command":120,"01":jumper,"02":countVerif,"03":"дата программирования","04":terminalNumber,"05":вес_г,"06":tempGPU,"07":tempTerm,"08":humidity,"09":maxOffset,"10":[серийники],"11":disabledSensors,"12":[коды],"13":poverkaNumber,"14":"дата поверки","15":calibration,"16":reachlessSensor,"17":guardant,"18":maxSpeedUp,"19":"gps","20":weightCount,"21":platformNumber,"22":voltage,"23":2,"24":0,"25":БК-давление,"26":"дата-время","27":БК-серийник,"28":счётчик_сообщений}` (при 1..4 БК — массивы по 4).
- Short-пакеты: `command 107` (температура), `108` (смещения), `109` (недостижимый датчик), каждая с `guardant`, `terminalNumber`, `timeStamp`.
- Алерты — короткие JSON `{"NN":"значение"}`: `01` jumper, `02` попытки поверки, `03` дата программирования, `05` перегруз, `06` температура GPU, `07` температура терминала, `08` влажность, `09` смещение, `10` серийник датчика, `11` отключённые датчики, `12` код датчика (|Δ|>80), `13` номер поверки, `14` дата поверки, `15` контрольные суммы, `16` недостижимый датчик, `20` ускорение.
- Эталон для сравнения берётся по HTTP: `http://www.dpnais.ru/getDataFromDB.php?typeOfQuery=getDeltas&serialNumber={terminalNumber}` (`AlertsClass`).

### 5.2 1C (два механизма)
1. **C1 Inserter (HTTP, SignalR-подобный клиент)**: `Inserter.ConnectAsync` → `http://{ip}:{port}/operations/sendobject`; отправка — `POST` c `application/x-www-form-urlencoded`-строкой `&weight=&TransportNumber=&WaighindDate=&Cargo=&Carrier=&Counterparty=&Store=&OperationType=&user=&password=&file=&typeOfConnection=(file|srv)&server=&refr=&PathToFoto=&Photo1..4=&delete=&nameDelUser=&weightingID=&TTN_Number=&NumberOfWeighting=&license=`.
   - `PostRequest` сначала `Thread.Sleep(30 000)`, таймаут 45 000 мс (120 000 для «connectionWithDB»).
   - Ответ — строка-массив `["текст","id","bool"]`; по тексту («Документ успешно создан», «Успешное изменение документа», «Запись уже есть взвешивание 1/2», «wakeUp», «success», «Установлена пометка удаления документа») обновляются флаги `weighing.FirstWeight1C` / `SecondWeight1C`.
   - Тикеры: `timer1C` 30 с, `autoReconnect1c` 60 с, `timerWakeUpServer` 180 с, `timerSendAllTo1c` 30 мин, кнопки «отправить все»/«повторить».
   - Фото копируются в `PathToImage` как `Weighting_{id}_{first|second}_{1..4}.jpeg` (+ до 6 снимков с камер).
2. **Интеграция файлами (Settings_Integration)**: обмен XML с 1C. Выгрузка `UploadfromDBto1C` и загрузка `SaveFrom1CtoDB` по расписанию (`TimePeriod` мин / `DownloadPeriodTime` мин) и по кнопке; периоды: с начала дня/месяца/года, все записи, последние 10 суток, либо произвольный интервал; состав: пользователи, грузы, склады, контрагенты, взвешивания, доп. характеристики; есть создание задачи планировщика Windows (`CreateScheduledTask`, `DeleteIntegrationFile1`).

### 5.3 Файловый экспорт (`WeightingApp.Exports`)
`FileExporter.ExportFile(path, sqlCommandText, tableName, CSV|XML|JSON)`: выполняет произвольный SQL и пишет `.csv` (UTF-8, `;`), `.xml` (XmlSerializer DataTable), `.json` (JsonSerializer DataTable). Настройки: период, путь, имя файла, команда SQL, флаг «выполнять после N минут», «протокол переключён».
Дополнительно `WriteObjectToFile` — дозапись JSON-объектов с датой/временем в лог-файл.

### 5.4 E-mail (`WeightingApp.EmailPost`)
SMTP: custom (`UserSMTP/UserPort/UserUseSSL`) либо автоопределение: `smtp.yandex.ru` (SSL), `smtp.mail.ru` (SSL), `smtp.gmail.com`. Аутентификация — логин/пароль отправителя. Письма: «Данные о взвешивание» сразу после второго взвешивания (если `Settings_Email.SendFlag` и `PeriodFlag=false`) и периодические (`PeriodFlag=true`, период `TimePeriod` минут; счётчик `_MailByPeriod += 500` в `TerminalTimer`, запуск при кратности). Тело — блоки «Вес первого/второго/Нетто/Номер транспорта/Груз». Для аудита — `OneAtTimeAuditMail`/`PeriodicAuditMail` со списком фото.

### 5.5 «Сервер отчётов»
`Settings_ServerReport` (Enable, `IPAddress`, `Port`, `WeighingName`, `PhotoDirectory`, `AuditPhotoDirectory`, `ConnectionString`) — в этой версии только хранится/редактируется; кода отправки на сервер в декомпилированных сборках нет.

### 5.6 Локальный аудит (`Settings_AuditLoad`)
20-мс таймер: при весе > `limitOfStart` создаётся `audit_weighing`, фиксируется макс. вес, фото по таймеру/стабилизации, стабильный вес (`SaveAuditStableWeight`); при падении веса ниже порога — закрытие записи (`SaveAuditWeights`), письмо. Дополнительно в `SaveWeighting` — контроль времени нахождения ТС на территории (`MinLocation`/`MaxLocation`) и исторической тары (`HistoricalTarasDelta`).

---

## 6. Что не может работать в браузере; требования к edge-agent

**Нельзя в браузере (нужен локальный агент на станции):**
1. **COM/RS-232/485**: `SerialPort` для всех терминалов, KPO СКУД, табло, USB-считывателя IronLogic Z2; RTS/DTR, ReadTimeout, Win32 DCB (`MidlVDA12YA_Constant`, `Nevskiy` через `GetWin32PortStream`).
2. **Vendor OLE/DLL**: `Controller.ScAuto` (TenzoM), FizTech OLE, `condll.dll` (Мегапром), `avlpr.net_ie_3_1_2.dll` (распознавание), HCNetSDK (Hikvision), VLC (live view/снимки), `GrdlicApi`/Guardant.
3. **USB-донгл Guardant** и локальные программные лицензии станции.
4. **TCP-сокеты наружу**: Modbus TCP (502) терминала, socket-режим BT009/BT013/Midl/MeraVesy/CTTalfa/Nevskiy, TCP КПО и табло, socket-табло YHL/CAS.
5. **Файловая система**: `data\logs`, `charts\`, каталоги фото, `weightingmode.dat`, `kpo.ini`, XML-обмен с 1C, планировщик Windows.
6. **Прямой SQL Server**: EF6-контекст, произвольный SQL в экспорте и отчётах, хранимки TTN; браузеру нужен REST-слой.
7. **Печать FastReport** с локальными принтерами и выбором страниц (TTN/талоны/SP9-11/акты).
8. **Синхронные блокировки UI-потока** (`Thread.Sleep` в опросе терминала, 30-секундный Sleep перед POST в 1C, `Thread.Sleep(100)` между командами реле) — в браузере недопустимы, переносятся в асинхронный агент.
9. **Определение часового/локального времени, реестр** (`Nais_Weight` COM-объект `WeightingAppCom` отдаёт вес внешним программам через реестр).

**Что должен делать edge-agent (минимальный контракт для веба):**
- Опрос весового терминала (все модели, включая Modbus TCP holding 0..1) с частотой 500 мс; расчёт стабильности; публикация потока `{weight, stable, connected, error, rawPacket}` в локальный WebSocket/шину.
- Терминалы: команды запроса/обнуления, короткий/длинный/полный пакет, пакет осей (BT-13), БК (1..4).
- СКУД: KPO-команды R/K/S/W/M, автоматы светофоров и шлагбаумов с теми же задержками (10 с / 5 с), 10-кратные повторы реле, стабильность ИК 10 снимков.
- Табло: отправка веса по интервалу настроек (CAS CD-3000, YHL-50, Мегапром).
- Камеры: RTSP-поток для предпросмотра, снимок 1280×720, распознавание номера (avlpr), сохранение `Weighting_{id}_{first|second}_{n}.jpeg`.
- Оси: сбор точек с частотой `Interval`, фильтр/регрессия/поиск осей, запись результата и графиков.
- Идентификация: пропуска/ключи/штрихкод, статусы карт, закрытие разовых/просроченных пропусков.
- Гарантированная доставка на сервер: очередь взвешиваний, фото, 1C-статусы (`FirstWeight1C`/`SecondWeight1C`), e-mail, аудит — с ретраями и идемпотентностью (сейчас её нет: POST в 1C может дублироваться).
- Хранение/проксирование лицензии станции (Guardant) — сервер не сможет проверить донгл.
