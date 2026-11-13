# WeightingApp (legacy .NET WinForms) — экран настроек, лицензии, интеграции. Разбор для миграции в веб

**Источники (декомпиляция ILSpy):** `WeightingApp.exe` (73 506 строк), `WeightingApp.BL`, `WeightingApp.Data`, `WeightingApp.EmailPost`, `WeightingApp.C1Insertion`, `WeightingApp.Exports`, `WeightingApp.Scoreboard`, `WeightingApp.SKUD`, `WeightingApp.UsbKeyReader`, `WeightingAppCom`.
**Метод:** только чтение кода (`grep` + точечные выборки). Кириллица в дампе — mojibake, поэтому опираемся на имена полей, флаги, `Tag`, SQL, имена таблиц. Всё ниже — проверенные факты из кода; предположения помечены отдельно.
Некоторые типы (`CloudIotMqttExample`, `LogManager`, `NAISLogger`, `GrdlicApi`, `GuardantAPI`) живут во внешних сборках, которых нет в дампе — по ним зафиксировано только то, как их вызывает приложение.

---

## 1. Полная структура экрана настроек

### 1.1 Точка входа и жизненный цикл

- `FormMain_SettingsButtonClicked`: выставляет `RecognitionStopFlag = false`, ждёт остановки потока распознавания (`thread.Join(1500)`), открывает `FormSettings` **модально**, после закрытия — `LoadSettings()` и `CheckSettings()` у `WeightingCoreControl` (обе платформы), журнала и отчётов. Полного перезапуска приложения нет.
- `FormSettings` (1541×708, `MetroForm`, `Resizable=false`) — только оболочка: внутри docked `SettingsApp`.
- `SettingsApp` — единственный экран: `metroTabControl1` + вложенные `MetroTabControl` по подсистемам. Вкладки создаются в `CustomInitializeComponent()` **только при наличии модуля**: `Program.GuardantKey.<Флаг>` **ИЛИ** лицензия Guardant Station с именем, содержащим имя модуля, и `ValidUpToDate > now` (двойное условие продублировано во всём приложении).
- Далее `SettingsApp.CheckSettings()`: если пользователь **не** root — для каждой `MetroTabPage` ищется `GroupAccessPermission` по `control.Tag` и при `Assigned == false` страница отрывается от родителя (`control.Parent = null`). Root видит всё.
- **Сохранение — по-блочно.** У каждого блока своя иконка «сохранить» (`mbtn_SaveSettings` / `mbtn_Save`), которая сразу вызывает `SettingsQueries.Save*` в SQL Server. Общей кнопки «Применить/OK», единой валидации и транзакции на весь экран нет.
- **Применение.** Контролы правят те же объекты, что лежат в `AppStaticData.*` (передаются в конструкторы), поэтому часть настроек действует немедленно. Но COM/Socket/Modbus для весов, SKUD, табло, камер открываются в конструкторе `ConcreateTerminal` / `WeightingCoreControl` (создаются в `FormSplashScreen` → `FormMain` после логина) — переоткрытия в текущей сессии нет, т.е. фактически нужен повторный вход / перезапуск. `LoadSettings()` после закрытия экрана переприменяет только видимость/обязательность полей и права (`CheckSettings`).
- Точечные «перезапуски», которые реально есть в коде: `AuditloadControl.restartAuditService()` (служба Windows `AuditService`, старт с `IdWeightRoom` в аргументах), `CreateScheduledTask` (Task Scheduler `DeleteIntegrationFile1`), `NAISBackup.startServiceBackup()` (служба `NAISBackupService`, старт с `-conn <connection string>`), `AutoUpdater` (перезапуск приложения после скачивания).
- **Нет ограничения по ролям внутри подсистем** — только по тегам вкладок/контролов (см. §2.3). Root (`id_dir_UserGroups == 0` или `null`) видит и может всё.

### 1.2 Дерево вкладок (полный список, с тегами прав)

| Тег | Вкладка | Под-вкладки / контролы | Что настраивает |
|---|---|---|---|
| `S001` | Основные (`MainSettingsAppTPage` → `mtc_app_pages`) | `S001-TP001` → `AppSettingsControl`; `S001-TP002` → `DictionarySimpleControl(Users)`; `S001-TP003` → `DictionarySimpleControl(WeightRooms)`; `S001-TP004` → `DictionarySimpleControl(UserGroups)` + `PermissionsControl`; `mtp_ModuleActivate` | Организация, маски номеров, видимость/обязательность полей, нумерация счетов, БД, бэкап, каталог фото, лабораторные отметки; справочники пользователей/цехов/групп; активация модулей ключа |
| `S002` | Весы (`TerminalSettingsTPage` → `mtc_terminal`) | `TerminalControl` на платформу 1 и (при DoublePlatform) 2 | Модель весов, интерфейс, COM/socket/Modbus, скорость/биты/чётность/стоп-биты/handshake, RTS/DTR, сетевой адрес, интервал опроса, множитель веса, порог условного нуля |
| `S003` | СКУД (`mtc_skud`) | `S003-TP001` `SKUD.Settings`, `S003-TP002` `KeyReader` + `UsbKeyReader`, `S003-TP003` `TrafficLights`, `S003-TP004` `Barriers`, `S003-TP005` `InfraredSensors` — каждый на платформу 1/2 | Контроллер СКУД (COM/socket, адрес), считыватель ключей (Touch Memory / Wiegand-26), USB-считыватель IronLogic Z2, светофоры R1–R4, шлагбаумы K1–K4 (коды открытия/закрытия въезд/выезд, режим работы, начальное состояние), ИК-датчики S1–S6 (участие в контроле + инверсия) |
| `S004` | Табло (`mtc_scoreboard`) | 2× `Scoreboard` на платформу | Модель табло, RS232/RS422/RS485/Ethernet, COM или socket (IP:port), скорость/биты/чётность/стоп-биты/handshake, RTS/DTR, интервал опроса |
| `S005` | Звук (`mtc_Speech`) | `SpeechSettingControl` на платформу | Вкл, громкость 0–100, темп −10…+10, тип речи (`TypeOfSpeech.MS_Speech`), 8 текстов сообщений (лимит 150 символов, плейсхолдеры проверяются `CheckSpeechParameters`) |
| `S006` | Видео (`mtc_video`) | 6× `CameraSettings` на платформу | Имя, IP, порт, логин, пароль, `WaitTime`, `TryTimes`, тип потока для мини/полного окна (основной/дополнительный), путь к VLC |
| `S007` | Распознавание номеров (`mtc_number_recognition`) | `RecognitionModuleControl` + 2× `RecognitionCamSettingsControl` (4 канала: 2 на платформу) | Режим работы, папка лицензии распознавателя, мин./макс. ширина номера, `ThreadCount`, `RecogTime`, `Weight`; привязка канала к камере из настроек видео |
| `S008` | Обмен данными (`mtc_Data`) | `mtp_DataExport` → `ExportSettingControl`; `mtp_DataIntegration` → `IntegrationSettingControl`; `mtp_TboIntegration` (**тег `S113`**) → `TboSettingsControl` | Выгрузка в папку (CSV/XML/JSON по SQL-шаблонам), обмен XML с «1С-интегратором» (файлы + расписание), ТБО-интегратор |
| `S009` | Осевые нагрузки (`mtc_AxleTabControl`) | `AxleLoadControl` на платформу, таблица из 9 параметров | `Interval`, `InterAxle`, `LimitOfStart`, `Window`, `PeriodDelay`, `AxleMode`, `AxleNotification`, `MinAxle`, `Type`; `StoreData` всегда сохраняется как `false` |
| `S010` | Email | `EMailSenderControl` | Вкл, до 5 получателей, SMTP-аккаунт отправителя, порты Yandex/Mail/GMail, custom SMTP/порт/SSL, период (≤300 мин) |
| `S011` | Сервер отчётов | `ServerReportUserControl` | Вкл, IP, порт, имя весовой, каталог фото взвешивания, каталог фото аудита |
| `S012` | Аудит нагрузок (`mtc_Audit`) | `AuditloadControl` ×2 | Вкл, порог старта, каталог фото, `MinLocation`/`MaxLocation`, `HistoricalTarasDelta`, `PhotoPeriodSec` (0–20), `DriverOutSec` + перезапуск службы `AuditService` |
| `S014` | 1С | `InserterControl` | Вкл, IP, порт, логин, пароль, server, refr, путь к файлу БД, каталог фото |
| `S015` | КФХ | `KFKH_SettingsControl` | Только вкл/выкл модуля |
| `S017` | Лаборатория | `Lab_SettingsControl` | Только вкл/выкл (`Settings_Laboratory2`) |
| `S018` | Склад | `Store_SettingsControl` | Вкл, дата договора, привязки «склад + груз → остаток» (`dir_storage_ostatki`) |
| `S018` | Штрих-код | `BarCodeModuleControl` | Вкл, режим: самостоятельный / выдача / приёмка |
| — | Модули (`mtp_ModuleActivate`) | `ActivateModule` на каждый **неактивный** модуль | Ввод кода активации ячейки Guardant (см. §3.4) |
| — | ДП (`Dp_Page`) | — | Поле `Dp_Page` объявлено и добавляется по лицензии, но **никогда не инстанцируется**; `Dp_SettingsControl` в UI не используется. Режим ДП читается напрямую из `Settings_Dp` (id=1) |

Примечание: тег `S018` назначен **двум** разным страницам (Склад и Штрих-код) — коллизия в существующих данных прав, при миграции её нужно развести.

### 1.3 `AppSettingsControl` (S001-TP001) — состав

- **Организация**: `mtl_companyName` — выбор своей организации из справочника (`SettingApp.id_company`), её имя выводится в заголовок главного окна.
- **Маска ТС**: `mtgl_useTSMask` + `mtb_maskTSNumber` + предпросмотр `mtb_example`. Валидация регуляркой `^[X0D\s]+$` (допустимы `X`, `0`, `D`, пробелы); маска и флаг пишутся в `Settings_App.TSNumberMask/TSNumberMaskUse`.
- **Маска прицепа**: `mtb_maskTrailerNumber` + `mtb_exampleTrailer` (без отдельной регулярки).
- **Поля формы**: `mtb_conditionalZero` (порог «условного нуля», float, парсится `PropertyConverter.TryParseFloat`), `chBigFont` (`AppFontSize = 16` или `0`), `cb_UseRegion` (`UseRegion`), `mcbCountry` (`Country`, индекс), `chb_UseComObj` (`UseComObject` — включает COM-публикацию веса, см. §4.8), `UnionRecognizeAndKeysCB` (`UnionRecognizeSKUD`), `mtb_dirPhoto` (каталог фото; пустой/несуществующий путь — подтверждение пользователя).
- **Нумерация счетов**: `tbIncoive` → `SettingApp.InvoiceNumber`, `chisAutoInvoice` → `isAutoInvoice`; статические дефолты `AppStaticSettings.InvoiceDocumentMaskLength = 5`, `ActDocumentMaskLength = 5`.
- **Обязательность/видимость полей**: `mtgl_operationType` (`NeedOperationType`), `mtgl_cargoType`, `mtgl_placement`, `mtgl_fund`, `mtRequiredFields` (`NeedRequiredFields`), видимость `chPlacementVisible`, `chAxleLoadVisible`, `chDocNettoVisible`, `mtFund` (`VisibleFund`), `mtCargoType` (`VisibleCargoType`) — сохраняются отдельной кнопкой.
- **Лабораторные отметки (per weight room)**: `mtDocEnable`, `tbDifference` (кг), `chVesDoc`, `chNettoReq` → `Settings_Laboratory` текущего `IdWeightRoom`.
- **Подключение к БД**: server / database / user / password / `Integrated Security`; `CheckConnection()` валидирует непустые поля, `ConnectionManager.UpdateConfigConnectionString()` пишет строку в `<exe>.config` (есть восстановление из `.config.bak`). Пароль в поле маскируется `*`, при фокусе показывается реальный.
- **Резервное копирование**: вкл/выкл службы (`mpnl_backupDB` → `NAISBackupService`), путь бэкапа, интервал (`metroCmb_BackUpInterval`), путь восстановления, автозапуск службы при старте (`FlagPowerBackup`) → таблица `Setting_Backup`; кнопки «копировать/восстановить».
- **Импорт/экспорт настроек и справочников** (см. §1.6), **обновление ПО** (`UpdateButton`, см. §5.5).

### 1.4 Скоуп: глобально / на весовую / на платформу

| Скоуп | Таблицы / сущности |
|---|---|
| **Глобально (одна запись на БД портала)** | `Settings_App`, `Setting_Backup`, `Settings_Integration` (`GetIntegrationSettings()` без параметров), `Settings_ServerReport`, `Settings_Email` (список), `Settings_C1Integrator`, `Settings_KFKH` (id=1), `Settings_Store` (id=1), `Settings_Laboratory2`, `Settings_Dp` (id=1) |
| **На весовую (`id_dir_WeightRoom`)** | `Settings_Terminal`, `Settings_SKUD`, `Settings_Scoreboard`, `Settings_VideoSurveillance` (6 записей), `Settings_Speech`, `Settings_AxleLoad`, `Settings_AuditLoad`, `Settings_RecognitionModule`, `Settings_RecognitionMPixel` (4 записи), `Settings_BarCode`, `Settings_USBKeyReader`, `Settings_Export`, `Settings_Laboratory`, `dir_Users` |
| **Дополнительно на платформу (`PlatformNumber` 1/2)** | `Settings_Terminal`, `Settings_SKUD`, `Settings_Scoreboard`, `Settings_VideoSurveillance`, `Settings_Speech`, `Settings_AxleLoad`, `Settings_AuditLoad`, `Settings_RecognitionModule`, `Settings_BarCode`, `Settings_Export` |

Платформа 2 (двухпостовая весовая) целиком завязана на модуль `DoublePlatform` (флаг ключа или лицензия) — без него второй набор вкладок/контролов не создаётся.

### 1.5 Дефолты

При создании записи `dir_WeightRoom` срабатывает триггер `trigger_CreateWeightRoom`, который сам набивает дефолтные настройки для новой весовой (проверено по SQL в `DatabaseChecker`):

- `Settings_Terminal` ×2 (платформы 1 и 2): модель `0`, `RS232`, адрес `0`, `MultiplierWeight=1`, `COM1`, 9600/None/8/One, handshake None, RTS/DTR off, `Enable=0`, `TerminalInterval=500`, `WeightConditionalZero=0.5`, `UseSocket=0`, `SocketIP=127.0.0.1`, `SocketPort=0`.
- `Settings_SKUD` ×2: выкл., `RS232`, адрес `1`, `COM1`, 9600, шлагбаум `K1..K4`, светофор `R1..R4`, считыватель `W1..W3`, `ReaderViewMode=1`, ИК S1–S6 выкл., `SocketIP=127.0.0.1`, `SocketPort=0`.
- `Settings_VideoSurveillance` ×12 (6 камер × 2 платформы): выкл., `192.168.0.64:8000`, `admin/12345`, `WaitTime=3000`, `TryTimes=3`, `VlcDirectory=C:\Program Files\VideoLAN\VLC`.
- `Settings_Scoreboard` ×4 (2 табло × 2 платформы): выкл., модель `0`, `COM1`, 9600, интервал 500, `SocketIP=127.0.0.1`, `SocketPort=4196`.
- `Settings_USBKeyReader`: выкл., `COM1`, 9600.
- `Settings_Speech` ×2: `SpeechType=1`, выкл., `Volume=75`, `Rate=0`.
- `Settings_AxleLoad` ×2: выкл., `Interval=80`, `limitOfStart=400`, `window=3`, `periodDelay=15`, `StoreData=0`, `InterAxle=800`, `AxleMode=0`, `AxleNotification=0`, `MinAxle=0`, `Type=0`.
- `Settings_RecognitionMPixel` ×4: выкл., 720×576, набор геометрических порогов (85/5/168/168/208/202/136/100).
- `Settings_RecognitionModule` ×2: выкл., `WorkMode='1'`, `MaxPlateWidth=700`, `MinPlateWidth=60`, `ThreadCount=1`, `RecogTime=1`, `Weight=0.85`.
- `Settings_AuditLoad` ×2: выкл., `limitOfStart=0`, пустой каталог фото, `PhotoPeriodSec=5`, `DriverOutSec=0`.
- `Settings_KFKH`: выкл. Плюс набор `dir_defaultSettingsForPrint` (20 строк-реквизитов для печати ТТН).
- Глобально-сидовые значения выставляются миграциями `DatabaseChecker`: `Settings_App.Country=0`, `VisiblePlacement/VisibleFund/AxleLoadVisible/NeedCargoType/VesDocVisible/VisibleCargoType=0`, `NeedRequiredFields=0`, `AutoInvoiceveryNewDay=0`, `Settings_SKUD/Settings_Scoreboard.UseSocket=0, SocketIP=127.0.0.1, SocketPort=4196`.
- При первом запуске создаётся пользователь-администратор с паролем `MD5("0000")` и группой `1`; в справочники `dir_cargo/carrier/counterparty/storage/typeOfOperation` добавляется служебная запись `***`.

### 1.6 Импорт/экспорт настроек

- **Настройки**: кнопки `mtExport` / `mtImport` в `AppSettingsControl`. Экспорт: создаётся/пересоздаётся БД `ExportedSettings`, в неё копируются 25 таблиц `Settings_*` (Terminal, App, Backup, AuditLoad, BarCode, C1Integrator, Dp, Email, Export, Integration, KFKH, Laboratory, Laboratory2, PreAxleReport, VideoSurveillance, USBKeyReader, Store, Speech, SKUD, ServerReport, Scoreboard, RecognitionMPixel, RecognitionModule, AxleLoad), файл БД отсоединяется (`sp_detach_db`) → переносится как файл. Импорт: `AttachDBFile("ExportedSettings")`, затем обратное копирование с `DropExistedTables` (полная замена настроек).
- **Справочники**: `metroTile4` / `metroTile5` — то же через БД `ReferenceBook` для 12 таблиц `dir_cargo, dir_carrier, dir_counterparty, dir_driver, dir_provider, dir_storage, dir_typeOfCargo, dir_transport, dir_trailer, dir_kfkh_combine/combiner/plantation`.
- **Миграция из старой версии**: `metroTile1` → `GetDataFromWeightingRoom43` — импорт из FireBird (`*.fdb`, `FbConnection`) с выбором таблиц в дереве.
- Всё это — «файл БД рядом с приложением», без версионирования и без проверки схемы; жёстко прописаны пути `C:\Program Files (x86)\Microsoft SQL Server\MSSQL12.NAIS_SQL_SERVER\MSSQL\Data\...`.

---

## 2. Пользователи и доступ

### 2.1 Логин

`FormLogin`:
1. `ConnectionManager.TestConnection()`; если строки подключения нет / не работает — сообщение, диалог `FormConnection`, при отказе — запись в error log и выход.
2. Комбобокс **весовой**: `QueriesForDatabase.GetRooms()` → `dir_WeightRoom WHERE Deleted = 0`.
3. При выборе весовой — комбобокс **пользователей только этой весовой**: `GetRoomUsers(idRoom)` → `dir_Users WHERE Deleted = 0 AND id_dir_WeightRoom = idRoom`.
4. Кнопка «Вход»: `UserCheck(cmb_UserList.Text, CalculateHash.CalculateMD5Hash(tb_UserPwd.Text))` — SQL-сравнение `dir_Users.Password == <hash>`, т.е. **пароль = MD5(ASCII) в верхнем hex**, без соли, без итераций. Пароль хранится в БД в этом виде; в логике есть и «сброс» на `MD5("12345")` при импорте пользователей из 1С.
5. `Deleted == true` → отказ («учётная запись удалена/заблокирована»).
6. Заполняются статические поля процесса: `CurrentLogonUserId`, `CurrentLogonUserName`, `CurrentLogonWeightRoomName`, `IdWeightRoom` (**из карточки пользователя** `dir_Users.id_dir_WeightRoom`, не из выбранного комбобокса), `IdGroup`, `HasRootAccess = id_dir_UserGroups == 0 || !HasValue`; подгружаются русские имена полей (`GetRUSNameFields`).
7. В `user.config` (`Properties.Settings`, `UserScopedSetting`) запоминаются `SelectedRoom` и `SelectedUserName` — подставляются при следующем старте.
8. Успех → `FormSplashScreen` (прогресс + `DatabaseChecker.CheckAndUpdateDatabase()` + загрузка настроек), затем `FormMain`.

Особенности: нет блокировки после N попыток, нет таймаута сессии, нет токенов — «сессия» = статические поля на время жизни процесса. Кнопка «показать пароль» (`MouseDown/MouseUp`).

### 2.2 Справочники

`DictionarySimpleControl` (универсальный CRUD по метаданным `ReferenceBooksTable` / `GetListField`), вкладки:
- **Пользователи** (`dir_Users`): имя, пароль (`PasswordFieldReferenceBook`), весовая, группа, `Deleted` (мягкое удаление + «показать удалённые» + восстановление).
- **Весовые** (`dir_WeightRoom`): CRUD; создание записи через триггер наполняет все настройки (см. §1.5).
- **Группы** (`dir_UserGroups`): CRUD + встроенный `PermissionsControl` (см. §2.3).
- Видимость кнопок «удалить/восстановить» управляется правами `Dxxx-B003` / `Dxxx-B004`, остальные элементы — `Dxxx-B006` и т.п.

### 2.3 Группы и теги прав

Модель: `system_dir_AccessPermissions(Id, Name, ControlTag)` ↔ `com_dir_UserGroups_AccessPermissions(id_dir_UserGroup, id_system_dir_AccessPermission)`.
`GetUserGroupPermissions(groupId)`: если `groupId == 0` (root) — **все** права считаются `Assigned = true`; иначе `Assigned = есть связь`.

Соглашение по тегам (проверено по коду):
- `S0xx` / `S0xx-TPyy` — вкладка настроек и её под-вкладка (снятие вкладки целиком).
- `T00x` — вкладка главного меню (`T001` — взвешивание, `T002`… его под-вкладки, `T003`, `T004`, `T005` — «настройки»).
- `T001-A00x` — **разрешение действия** (например `T001-A002` — нулевой вес, `T001-A004` — ручной вес, `T001-A005` — ручная корректировка документа).
- `T001-B00x` — **видимость** элемента (в отличие от A, которое `Enabled`).
- `D0xx-B00x` — кнопки справочников (`B003` — удалить, `B004` — восстановить, `B006` — карточка).
- `D021-B007` — право **редактировать матрицу прав** (`PermissionsControl.IsEditable()`).

`PermissionsControl`: список toggle-переключателей по всем `system_dir_AccessPermissions`, поиск по имени, «отметить все» / «сбросить все», сохранение диффа (удаление снятых связей, создание новых). Кнопки скрыты, если нет права `D021-B007`. При сохранении прав **своей** группы вызывается `AppStaticData.ReloadAccessPermissions()` (права применяются без перезахода в настройки).

### 2.4 Привязка станции

Станция не имеет собственной конфигурации «это весовая №N»: привязка идёт через выбранного пользователя (`dir_Users.id_dir_WeightRoom`). Соответственно `IdWeightRoom` и вся загрузка настроек (`FormSplashScreen`) идут по весовой пользователя. `IdWeightRoom` далее передаётся в службы (`AuditService <id>`), в фильтры настроек и в `SaveAppSettings(..., CurrentLogonUserId)`.

---

## 3. Лицензирование

### 3.1 Два независимых механизма

1. **Локальный USB-ключ Guardant** (`GuardantAPI`, `GuardantUtils.CheckGuardantKey`) → `Program.GuardantKey` (`GuardantKeyStatusStruct` с флагами модулей).
2. **Станционные лицензии Guardant Station** (`GrdlicApi`, `GuardantStationCore`) → `List<StationLicenseInfo>` + `List<uint> Licenses`.

Проверка модуля в коде всегда дизъюнктивная: `Program.GuardantKey.<Флаг> || GuardantStationCore.AvailableLicenses.Any(a => a.Name.ToLower().Contains("<имя модуля>") && a.ValidUpToDate > DateTime.Now)`.

### 3.2 USB-ключ

- `Program.guardant.Init()`, `SetAccessCodes(2381998377, 1371284289, 0, 0)`; поиск: `GrdFMR.Local`, `DongleFlags = NProg|Ver|Mask`, `ProgramNumber = 5`, `Version = 1`, `BitMask = 12318`, `DongleType = GSII64`, затем `GuardantKeyFind` + `GuardantKeyLogin` + `GuardantKeyDataEncode`.
- Флаги читаются из **ячеек 1…29** (`GuardantKeyProtectCellRead`): 1 шлагбаум, 2 светофор, 3 ИК-датчики, 4 считыватель ключей, 5 видеонаблюдение, 6 архив видео, 7 распознавание номеров, 8 сервер отчётов, 9 КФХ, 10 «сочность», 11 аудит, 12 вторая платформа, 13 сеть, 14 выгрузка данных, 15 редактор, 16 звук, 17 инвентаризация, 18 контроль, 19 влажность, 20 табло, 21 несколько грузов, 22 интеграция данных, 23 штрих-код, 24 осевые нагрузки, 25 лаборатория, 26 облако, 28 интегратор 1С, 29 email. Ячейка 27 — `ActivateDate` (10 байт ASCII). `SKUD_Enable` и `DataManagement` — производные.
- Дополнительно битовая маска флагов шифруется в `AppStaticSettings.CodeActiveModulesBody` / `CodeActiveModulesCheck` (`EncryptionUtils.genericBitMaskBody/Check` + `EncryptIntActiveModuleBody/Check`, 4 случайных бита вставляются в поток — привязка к ключу).
- Срок: `GuardantKeyProtectGetTimeLimit(0)` → `GrdSystemTime`; если `year*12 + month < 1` — сообщение «лицензия истекла, до …», приложение завершается.

### 3.3 Станционные лицензии, активация, срок

- `GuardantStationCore.PrintLicenseInfo()` в `Main()`: `ProgramLicenses()` → `GrdlicApi.GrdGetLicenseInfo` (локальный режим) + `LicenseActivatorGrd.Update(licenseId)` (сервер `guardant.nais.ru:9000`) → разбор JSON (`JsonReaderWriterFactory`) `licenses → licenseInfo → products → features`: `name`, `number`, `validUpToDate` (unix-время), `expired`. Битые (`isBroken == 1`) пропускаются.
- `ActivateLicense(code)` → `LicenseActivator.Activate(code)`.
- **Программный режим** (`Program.IsProgrammicalLicenseMode`): включается, если при работе с USB-ключом выброшено исключение (`catch` в `CheckGuardantKey`). В этом режиме приложение стартует, только если есть лицензия с именем «… станция …» и `Expired == "false"`; иначе показывается `StationActivationForm` (ввод кода → `ActivateLicense` → `conf.cf = "0"` → `Environment.Exit(1)`).
- **Поведение без ключа**: если не программный режим и `KeyInit == false` — сообщение «ключ не обнаружен» + запись в error log + `Application.Exit()`. Если лицензии истекают **менее чем через 2 месяца** — при старте `StationNotificationForm` со списком; «больше не показывать» пишет `conf.cf = "1"` (проверяется при следующем старте).
- Без соответствующего модуля вкладка настроек просто не создаётся, а функциональность в рантайме отключается той же дизъюнкцией. `ServerReportUserControl` при отсутствии лицензии принудительно сохраняет `Enable = false`; `FormMain.CheckServerReportActive()` делает то же при старте.
- `FormHelp` показывает 20 модулей с состоянием (шлагбаум, светофор, ИК, считыватель, видео, табло, звук, выгрузка, осевые, распознавание, аудит, сервер отчётов, интеграция, вторая платформа, email, 1С, штрих-код, лаборатория, склад, «Электронный архив»/«Весовая»), ID ключа (`GuardantKey.KeyID` либо `Licenses.First()`), версию сборки, руководства (`Docs\UserManual.pdf`, `Docs\Администратора …pdf`).

### 3.4 Активация модулей из UI

`ActivateModule(ModuleName, CellNumber)` — карточка на каждый **отсутствующий** модуль в `mtp_ModuleActivate`: номер ячейки и ввод кода (`GuardantKeyProtectCellRead` → `GuardantKeyProtectCellActivate(cell, code)` → повторное чтение). Ячейки: шлагбаум 1, светофор 2, ИК 3, ключи 4, видео 5, табло 20, звук 16, выгрузка 14, вторая платформа 12, сервер отчётов 8, интеграция 22, осевые 24, распознавание 7, аудит 11, email 29, 1С 28, КФХ 9, редактор 15.

---

## 4. Интеграции

### 4.1 MQTT / НАИС ДП

- Клиент: `uPLibrary.Networking.M2Mqtt.MqttClient`, общий на приложение — `AppStaticData.OurMqttClient`; создаётся один раз в `WeightingCoreControl` через `CloudIotMqttExample.StartMqtt()`; `opts.PassportKeyNumber = GuardantStationCore.Licenses.First()`.
- Проверенные имена опций: `opts.sub_chat_topic`, `opts.UptimeTimer`, `opts.FullPacketTimer`, `opts.ShortPacketTimer`, `opts.FullFastPacketTimer`, `opts.MaxWeightTimer`, `opts.SensorsTimer`, `opts.GrafikTimer`, `opts.TempTimer`, `opts.PassportKeyNumber`. Хост/порт/логин/пароль брокера, JWT и сертификаты задаются **внутри** `CloudIotMqttExample` (сборки нет в дампе) — по декомпилированному коду их не восстановить.
- Режим ДП берётся из `Settings_Dp`: `Enable` + `DpMode` (1 или 2, в UI не редактируется — `Dp_SettingsControl` не подключён). `CloudIotMqttExample.DpEnabled/DpMode` используются во всех ветках отправки.
- Пакеты: `GetFullLongFastPacket()` (FLP, содержит `terminalNumber`), `GetBCPacket(i)` — до 4 пакетов для модели весов «10»; `SendPackettoMqttBridge` публикует их через `publishMsgsEvent`. При `DpMode == 2` дополнительно отправляются короткий пакет, график, температура, датчики, максимальный вес. Поддерживаемые модели весов для ДП: `1`, `6`, `10`.
- Чаты: темы `<sub_chat_topic>_answer` (ответы) и `<sub_chat_topic>_system_answer` (системные), публикация `publishChatMsgsMosquito`. Идентификация в чате: `"{guardantKey}>{companyName}>{terminalNumber}"`.
- Таймеры настраиваются из `opts` в `SetTimersInterval()`; при ошибке — `StopTimers()`.

### 4.2 Интегратор 1С

- Настройки `Settings_C1Integrator` (глобально, одна запись): `Enable`, `IP`, `Port`, `UserName`, `Password`, `Server`, `Refr`, `PathToDB`, `PathToImage`.
- Транспорт: `url = http://{ip}:{port}/operations/sendobject`, `POST`, `application/x-www-form-urlencoded`, заголовок `Accept-Language: ru`. Поля: `weight, TransportNumber, WaighindDate, Cargo, Carrier, Counterparty, Store, OperationType, user, password, file, typeOfConnection (file|srv), server, refr, PathToFoto, Photo1..Photo4, delete, nameDelUser, weightingID, TTN_Number, NumberOfWeighting, license`.
- Тест соединения: тот же POST с `TransportNumber = "connectionWithDB"`, `typeOfConnection` = `file`/`srv`; отдельный таймер `timerWakeUpServer` шлёт `testConnection` (номер весов), результат — цвет кнопки «Отправить в 1С».
- Триггеры: автоматически при сохранении взвешивания (`SendDatasFor1CEvent`, только если `Inserter.connectionEstablished`), вручную кнопкой и по расписанию `timerSendAllTo1c` (`SendDatasAsyncOnButton`).
- Ответ разбирается как `"[имя, id, bool]"` (снимаются скобки, сплит по запятой) и через `GetDatasForExtendedFilter` обновляет флаги `weighing.FirstWeight1C` / `SecondWeight1C` (`wakeUp`/`success` → соединение установлено).
- Особенности, которые надо знать при миграции: **`Thread.Sleep(30000)` перед каждым POST**; `Timeout` 120 000 мс для `connectionWithDB`, 45 000 мс иначе; `SendUserDatasAsync` бросает `NotImplementedException`; фото копируются в `PathToImage` как `Weighting_{id}_{n}_{1..4}.jpeg`; реконнект — `autoReconnect1c_Tick` каждым тиком, но не чаще, чем раз в 250 с; повторной очереди/ретраев на неудачную отправку нет (ошибка только логируется в отдельный `LogManager("WeightingApp1cInserter")`); `license` в запросе передаётся пустой строкой.

### 4.3 Выгрузка в папку / 1С-файлы

`ExportSettingControl` + `Settings_Export` (на платформу и весовую):
- `Enable`, `FilePath` (каталог, проверяется на существование), `ForDefinedPeriod` / `WithPeriodBeginning` (период: произвольные даты, сегодня/месяц/год/«с 2010»), `TimePeriod` (минуты для таймера), `IsQeuryConfirmed` (спрашивать подтверждение перед выгрузкой).
- `ExportFileSettings[]`: `PatternName`, `FileName`, `FileExtension` (**CSV / XML / JSON**, enum `FileTypeEnum`), `Export` (флаг), `CommandText` — произвольный SQL, который выполняется как есть; если в нём есть плейсхолдеры `{0}`/`{1}` — подставляются `beginTime`/`endTime` (`CheckCommandText`). Результат пишется `FileExporter.ExportFile(каталог, sql, имя, формат)`.
- Это, по сути, «конструктор выгрузок произвольным SQL» — при миграции в веб требуется переписать в отчётные запросы (SQL произвольной формы из веб-морды = дыра).

### 4.4 Email

- `Settings_Email` (глобально, список ≤5 строк) + `EmailPosterViewModel` (`Enable`, `TimePeriod`, `PortYandex/PortMail/PortGMail`).
- Поля строки: `AdresantName`, `AdresantMail`, `SendFlag` (отправлять), `PeriodFlag` (периодическая сводка), `UserMail`, `UserPassword`, `UserSmtp`, `UserPort`, `UserUseSSL`, `CustomMail`, `EventTypeId`, `TimePeriod`.
- Отправка (`MailPoster.SendMailAsync`): если `CustomMail` — `Host/Port/SSL` из настроек; иначе хост угадывается по домену отправителя: `yandex` → `smtp.yandex.ru` (SSL), `mail`/`inbox` → `smtp.mail.ru`, `gmail` → `smtp.gmail.com`. Учётные данные — email/пароль отправителя.
- Триггеры: `SendFlag && !PeriodFlag` — письмо сразу после второго взвешивания; `PeriodFlag` — сводка по таймеру (`TimePeriod`, мин; проверка `_MailByPeriod % (TimePeriod*1000*60)`), период выборки — `GetPeriodFromDate()`. Тема письма фиксирована («Данные по взвешиванию»), тело — брутто/тара/нетто/транспорт/груз, формируется в коде.
- Аудит-письма: `OneAtTimeAuditMail` / `PeriodicAuditMail` используют **`EventTypeId == 1`** и умеют вложения (`FormatAuditWeighingtoMail` → `attachments` → `MailModel.Attachments`). Но UI сохранения всегда пишет `EventTypeId = 0`, а колонка `clmnEventType` скрыта (`Visible = false`) → **через экран настроек аудит-письма настроить нельзя** (только SQL). В `MailPoster` блок вложений пуст (`if (!string.IsNullOrEmpty(Attachments)) { }`) → обычные письма уходят без вложений.
- Пароли SMTP хранятся в БД открытым текстом.

### 4.5 Серверный отчёт

`Settings_ServerReport` (глобально): `Enable`, `IPAddress`, `Port`, `WeighingName`, `PhotoDirectory` (каталог приёма фото взвешивания), `AuditPhotoDirectory`. Выключение принудительно, если нет модуля `ReportServer` (и в конструкторе контрола, и при старте `CheckServerReportActive()`).

### 4.6 Резервное копирование

`NAISBackup` + служба Windows `NAISBackupService`: старт `serviceController.Start(new[]{"-conn", ConnectionManager.CurrentConnection})`, статус через `ServiceControllerStatus`. Настройки — `Setting_Backup(PathBackup, RestorePath, IntervalBackup, FlagPowerBackup)`; при старте приложения служба поднимается автоматически, если `FlagPowerBackup` и она не запущена.

### 4.7 Обмен данными с «1С-интегратором» по XML + ТБО

`IntegrationSettingControl` (`Settings_Integration`, глобально):
- `Enable`, `IsDownloadExecuted` (загрузка), `IsUploadExecuted` (выгрузка), `UploadFilePath` / `DownloadFilePath` (`*.xml`, файл должен существовать), `IntegrationMode`: `0` — произвольный период (`beginTime`..`endTime`), `1` — предопределённый (сегодня/месяц/год/«с 2010»/последние 10 дней), `2` — «каждые N секунд»; `TimePeriod` (выгрузка, мин), `DownloadPeriodTime` (загрузка, мин), `DeleteDate` (HH:mm — ежедневная очистка файла через Task Scheduler `DeleteIntegrationFile1` → `DeleteIntegrationFile.bat`).
- Состав выгрузки: флаги `WithCounterparty`, `WithCargo`, `WithStorage`, `WithUsers`, `WithWeighing`, `WithAdditionalCharachteristics`. Корневой элемент содержит имя формата и версию `1.3.32.1`; блок `info{dateStart, readed=false}`; далее разделы (контрагенты с ИНН/КПП/ОКПО/р-с/БИК, грузы, характеристики груза со ссылкой на груз, склады, пользователи, взвешивания с ~22 реквизитами, включая `DocNetto`, если включена лаборатория).
- Инкрементальность: если в файле `readed == false`, следующий период начинается с `dateStart - 1 сек` (пересечение в 1 секунду).
- Загрузка (`SaveFrom1CtoDB`): чтение XML, поиск по `Ref` (GUID), создание отсутствующих записей в `dir_cargo`, `dir_driver`, `dir_typeOfTransport`, `dir_storage`, `dir_counterparty`, `dir_Users` — **новые пользователи создаются с паролем `MD5("12345")`** и текущей весовой.
- ТБО (`TboSettingsControl`, тег `S113`): отдельный конфиг в файле `selectedItems.json` (`ApiKey`, `ObjKey`, `Suffix` в формате `±HH:00` от −12 до +12, `SelectedItemsIds` — привязка к грузам), лог в `RichTextBox`, период и кнопка «выполнить».

### 4.8 COM-публикация веса

`WeightingAppCom.dll`: COM-класс `MyClass` (`{CD144173-AD8A-4D0A-928F-7EB41C1561FF}`, интерфейс `IMyClass`) — методы `returnWeight()` и `clearRegistry()`. Вес передаётся через реестр: `HKCU\Nais_Weight\weight`. Включается флагом `Settings_App.UseComObject` (чекбокс `chb_UseComObj`). Внешние системы (1С, старые АРМ) читают вес этим способом.

---

## 5. Логи и диагностика

1. **Логи приложения**: `Program.Logger = new LogManager(<exe>\data\logs\, "WeightingApp")`, два потока — `AddToActionsLog` (события: старт с датой/ms, вход/выход пользователя, Uptime) и `AddToErrorLog` (исключения). Отдельные логгеры: `WeightingApp1cInserter` (интегратор 1С), `NAISLogger.LogException/WriteLine` (слой BL/устройства). Конкретные имена файлов внутри `LogManager` задаются в его сборке (её нет в дампе).
2. **Ротация**: `Program.ZipOldLogs()` при каждом старте — файлы `data\logs\*` старше 3 суток пакуются в `data\logs\logs_<дата>.zip` и удаляются с диска.
3. **Необработанные исключения**: подписки на `Application.ThreadException`, `AppDomain.UnhandledException`, `Application_ThreadException` → `AddToErrorLog`; исключение при старте в `Main` дополнительно пишется в `<exe>\LogFiles\<дата>.txt` (стек + разделитель).
4. **Один экземпляр**: мьютексы `Global\WeightingApp5` и `WeightingApp`; второй запуск → `Avoid2Form`.
5. **Автообновление**: `UpdateButton` в `AppSettingsControl` создаёт/читает `UpdateConfig.xml` (`Host`, `Login`, `Password`; в коде прописан `ftp://83.221.199.144:50110/test.xml`, логин/пароль вшиты в исходник), затем `AutoUpdater.Start(host, NetworkCredential)`. Обработчик предлагает обновление, отдельно трактует «обязательную» версию (`Mandatory.MinimumVersion`), после `DownloadUpdate` — `Application.Exit()`.
6. **Проверка/починка БД**: `DatabaseChecker.CheckAndUpdateDatabase()` на каждом старте — создание и миграция таблиц/колонок (`auto_invoice`, `dp_messages`, `dir_TerminalAxle`, `Settings_Laboratory2`, `Settings_BarCode`, `Settings_Dp`, `Sp9Doc/Sp11Doc/Sp14Doc`, `Entity`, триггеры, новые колонки `Settings_*`), сидовые записи и удаление устаревших триггеров; ошибки глушатся `catch` и частично логируются.
7. **Проверка соединения**: `ConnectionManager.TestConnection()` / `UpdateConfigConnectionString()` / восстановление из `<exe>.config.bak`; диалог `FormConnection`; в настройках — кнопка «проверить подключение».
8. **Чат**: `ChatForm` поверх MQTT — история в памяти (`chatHistory`, `newchatHistory`), при закрытии окно прячется (`e.Cancel = true`, кроме выключения ОС); новое сообщение при скрытом окне поднимает событие `OnMessageRecieve` (иконка/уведомление). Требует MQTT; без него — запись в error log «чат недоступен».
9. **Окно задач/алертов**: `MetroTaskWindow` + `TaskWindowMessageControl` (текст задачи); кнопка `bAlert` в главной форме краснеет по `e.isAlert` из `jsonRespond`.
10. **Аудит взвешиваний**: `audit_weighing` + форма `FormAuditRedactor` (правка первого/второго веса аудита с фиксацией `ModifyDate`, `ModifiedByUserId`), отдельная служба `AuditService` (стартует с `IdWeightRoom`), настройки в `S012`.
11. **Диагностические артефакты**: `weightingmode.dat` (однопоточный/поточный режим, `"1,1"` / `"0,0"`), `conf.cf` (0/1 — скрыть напоминание о лицензиях), `selectedItems.json` (ТБО), `UpdateConfig.xml`.

---

## 6. Что должно стать серверным, а что остаётся на станции

### 6.1 Обязательно на сервер (общая БД / веб-приложение)

| Область | Почему |
|---|---|
| Пользователи, пароли (перехешировать в bcrypt/argon2), группы, теги прав, справочники, весовые | Сейчас живут в SQL и правятся из UI; MD5 без соли и «root = группа 0» недопустимы в вебе |
| Матрица прав (`system_dir_AccessPermissions` + связи групп) | Должна быть единым источником для веба и станций |
| `Settings_App`: организация, маски ТС/прицепа, нумерация счетов, видимость/обязательность полей, «условный ноль», шрифт, `UseComObject`, `UnionRecognizeSKUD` | Бизнес-правила формы взвешивания, одинаковые для всех постов |
| Интеграции: `Settings_Integration`, `Settings_C1Integrator`, `Settings_Export`, `Settings_ServerReport`, ТБО-конфиг | Это серверные обмены; сейчас выполняются на каждой станции независимо → дубли и гонки. Перенос в сервис даёт единую очередь, ретраи, идемпотентность |
| `Settings_Email` (SMTP-аккаунты, получатели, расписания) | Секреты не должны лежать на каждой станции; отправка — централизованно |
| Лицензии: реестр станций, номера лицензий, сроки, флаги модулей | Активация/продление и контроль сроков — серверная задача; на станции остаётся только «проверить разрешение» |
| `Setting_Backup`, расписания бэкапов | Серверная инфраструктура |
| Привязка «станция → весовая → пользователь» | Сейчас выводится из карточки пользователя; в вебе нужна явная сущность станции |
| Настройки оборудования, которые являются **паспортом поста** и нужны для отчётности: модель весов, модель табло, модель СКУД, набор камер, привязка канала распознавания к камере | Нужны серверу для диагностики и единого UI, но применяются станцией |

### 6.2 Остаётся на станции (локальный агент / драйверный слой)

Непереносимо физически либо бессмысленно на сервере:

- **Весы**: `ComName`, `Baudrate`, `Databits`, `Parity`, `Stopbits`, `Handshake`, `RTS`, `DTR`, `TerminalInterval`, `TerminalModelValue`, `NetworkAddress` (адрес прибора), `MultiplierWeight`, `WeightConditionalZero`, `IsModbus` + `IP/Port` Modbus, `UseSocket` + `SocketIP/SocketPort`.
- **СКУД**: COM/socket-параметры контроллера, `NetworkAddress`, коды реле шлагбаума (`K1..K4` — открытие/закрытие въезд/выезд), `BarrierWorkMode`, `BarrierState`, коды светофора (`R1..R4`), `TrafficLightWorkMode`, `TrafficState`, `ReaderIn/Center/Out`, `ReaderViewMode` (Touch Memory / Wiegand-26), `ReaderWorkMode`, `Control_S1..S6` + `Invert_S1..S6`, `UseTrafficLightDelay`/`TrafficLightDelayValue` — всё это описывает конкретную проводку на объекте.
- **Табло**: модель, интерфейс (RS232/422/485/Ethernet), COM или `SocketIP/SocketPort`, скорость/формат кадра, `ScoreboardInterval`.
- **Камеры**: `IP`, `Port`, `Login`, `Password`, `WaitTime`, `TryTimes`, `VlcDirectory`, тип потока для окон (привязка к физическим URL потоков).
- **Распознавание (локальная часть)**: `RecognitionLicenseFolder` (лицензия SDK на машине), `ThreadCount`, `RecogTime`, геометрия номера (частично можно на сервер).
- **USB-считыватель ключей IronLogic Z2**: COM-порт и формат.
- **Осевые нагрузки / аудит**: параметры сбора с прибора (`Interval`, `Window`, `PeriodDelay`, `LimitOfStart`, `InterAxle`) — это тайминги железа; каталоги фото (`PhotoDirectory`) — локальные/сетевые пути.
- **Служба аудита** (`AuditService`) и её `restartAuditService`.
- **Пути файловой системы**: `VlcDirectory`, каталог фото, `Docs\*`, `UpdateConfig.xml` с FTP-логином, `data\logs\`, `<exe>.config` (строка подключения), `PathToImage` для копий фото в 1С.
- **COM-публикация веса** (`WeightingAppCom`, `HKCU\Nais_Weight`) — интерфейс к внешним Windows-приложениям; на вебе заменяется API/WebSocket-потоком веса.
- **Guardant USB-ключ** — физическая привязка к рабочему месту; в вебе ему соответствует серверная лицензия + локальный «отпечаток» станции.
- **MQTT-клиент ДП** — требует прямого доступа к весам (пакеты `FullLongFastPacket`/`BCPacket`), поэтому остаётся в локальном агенте; серверу можно отдавать уже разобранные данные.

### 6.3 Промежуточный вариант (конфиг с сервера, применение локально)

Модель оборудования и «паспорт поста» (какая модель весов, сколько камер, какие реле) хранится на сервере и редактируется в вебе; локальный агент получает её, применяет к железу и репортит статус. Тогда COM-порт/IP-адрес остаются в локальном конфиге агента, а настройки модулей, расписания обменов, права и лицензии — на сервере. Это устраняет главную проблему текущей схемы: настройки уже в БД, но каждая станция исполняет интеграции сама, без координации и ретраев.

---

### Приложение: что в коде не найдено (не додумывать при миграции)

- Настройки хоста/порта/учётных данных MQTT-брокера, JWT, сертификаты, GPS — внутри `CloudIotMqttExample` (нет в декомпиляции).
- Форматы файлов логов (`LogManager`) и состав `NAISLogger` — нет сборок.
- Механика `GrdlicApi`/`GuardantAPI` (сетевые вызовы, коды ошибок) — только точки вызова.
- Отдельные экраны «ДП» не реализованы (`Dp_SettingsControl` не подключён), «ТБО» частично (лог-панель без сохранения).
- Оффлайн-активация станции без интернета: `ActivateLicense` всегда ходит на `guardant.nais.ru:9000`.
