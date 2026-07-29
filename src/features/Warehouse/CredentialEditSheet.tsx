'use client';

import { Plus, TrashBin, Xmark } from '@gravity-ui/icons';
import type { Key } from '@heroui/react';
import { Button, Input, Label, ListBox, Select, Spinner, TextArea, TextField } from '@heroui/react';
import { Sheet } from '@heroui-pro/react';
import { useEffect, useState } from 'react';

import { useConfirm } from '@/components/Dialog';
import { toast } from '@/components/Toast';
import { WAREHOUSE_CREDENTIAL_KIND_LABELS } from '@/features/Warehouse/constants';
import { useAppDispatch } from '@/redux/hooks';
import {
  createWarehouseCredential,
  deleteWarehouseCredential,
  patchWarehouseCredential,
} from '@/redux/warehouse/warehouseThunk';
import type {
  WarehouseCredential,
  WarehouseCredentialInput,
  WarehouseCredentialKind,
  WarehouseCredentialPatch,
} from '@/types/features/warehouse';

const SHEET_CONTENT_CLASS = 'h-full w-screen max-w-none lg:w-[34vw] lg:max-w-[34vw]';

/**
 * Порядок видов доступа: сначала то, что заводят чаще всего, «Прочее» — последним,
 * как запасной вариант, а не как равноправный.
 */
const CREDENTIAL_KIND_ORDER: readonly WarehouseCredentialKind[] = [
  'admin',
  'rdp',
  'ssh',
  'wifi',
  'other',
];

interface CredentialFormState {
  kind: WarehouseCredentialKind;
  title: string;
  url: string;
  login: string;
  /**
   * ⚠ Пароль. Живёт только в этом состоянии и только до отправки: ни в redux,
   * ни в localStorage, ни в URL, ни в логах его быть не должно. Ради этого на
   * бэкенде и заведён отдельный `reveal` с записью в журнал просмотров.
   */
  secret: string;
  note: string;
}

const EMPTY_FORM: CredentialFormState = {
  kind: 'admin',
  title: '',
  url: '',
  login: '',
  secret: '',
  note: '',
};

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-muted text-xs">{label}</span>
      <span className="text-foreground text-sm break-words">{value}</span>
    </div>
  );
}

/**
 * Заведение, правка и удаление доступа к позиции.
 *
 * Зачем экран нужен: рядом живёт `CredentialsList`, но он умеет только читать и
 * показывать пароль. Ручки `POST`/`PATCH`/`DELETE /credentials` существовали, а
 * отправить в них было нечем — состав доступов правился мимо системы.
 *
 * ⚠ Пароль не покидает локальное состояние формы. В redux уходит только ответ
 * бэкенда, в котором секрета нет по построению; после отправки поле очищается,
 * закрытие панели стирает его тоже.
 *
 * ⚠ При правке ПУСТОЕ поле пароля означает «не менять», а не «стереть». Непустой
 * `secret` бэкенд считает сменой пароля и проставляет дату ротации, из-за чего
 * доступ уходит из отчёта «что менять после увольнения». Поэтому в патч поле
 * попадает, только когда его действительно заполнили: иначе каждое
 * переименование доступа выглядело бы ротацией и врало бы отчёту.
 */
export function CredentialEditSheet({
  holdingId,
  credential,
  isOpen,
  onClose,
}: {
  /** Позиция, к которой заводится доступ. Нужна при создании: доступ висит на строке закрепления. */
  holdingId: number;
  /** `null` — заводим новый доступ; иначе правим переданный. */
  credential: WarehouseCredential | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();

  const [form, setForm] = useState<CredentialFormState>(EMPTY_FORM);
  /** Затёртую запись правкой не переиспользуют — с неё заводят новый доступ. */
  const [replacing, setReplacing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Панель переиспользуется для разных доступов, поэтому поля подтягиваются
  // заново на каждый: иначе логин от предыдущего остался бы в форме и уехал бы
  // не в тот доступ. Закрытие сбрасывает форму по той же причине, что и смена
  // доступа, плюс из-за пароля: он не должен пережить закрытие панели даже в
  // памяти компонента, который остался смонтированным.
  useEffect(() => {
    setReplacing(false);
    setFormError(null);

    if (!isOpen || credential === null) {
      setForm(EMPTY_FORM);
      return;
    }

    setForm({
      kind: credential.kind,
      title: credential.title,
      url: credential.url ?? '',
      login: credential.login ?? '',
      // ⚠ Пароль в форму не подставляем никогда: в ответе бэкенда его нет,
      // а пустое поле здесь и означает «не менять».
      secret: '',
      note: credential.note ?? '',
    });
  }, [credential, isOpen]);

  const isWiped = credential !== null && credential.wipedAt !== null;
  /**
   * Что именно правим. Затёртая запись сюда не попадает: на неё бэкенд ответит
   * `credential_wiped`, и кнопка «Сохранить» была бы кнопкой ошибки.
   */
  const editing =
    credential !== null && credential.wipedAt === null && !replacing ? credential : null;
  const showWipedNotice = isWiped && !replacing;
  const busy = submitting || deleting;

  const heading = showWipedNotice
    ? 'Доступ затёрт'
    : editing !== null
      ? `Правка: ${editing.title}`
      : replacing
        ? 'Новый доступ вместо затёртого'
        : 'Новый доступ';

  const handleKindChange = (key: Key | null) => {
    if (key !== null) {
      setForm((prev) => ({ ...prev, kind: String(key) as WarehouseCredentialKind }));
    }
  };

  const handleSubmit = async () => {
    const title = form.title.trim();
    const url = form.url.trim();
    const login = form.login.trim();
    const note = form.note.trim();
    // Пароль тоже обрезаем по краям: случайный пробел из буфера обмена куда
    // вероятнее, чем пароль, который на пробел начинается или заканчивается,
    // а разглядеть его в поле типа `password` нельзя.
    const secret = form.secret.trim();

    if (title === '') {
      setFormError('Укажите название доступа — по нему его находят в списке.');
      return;
    }
    if (editing === null && secret === '') {
      setFormError('Укажите пароль: без него доступ нечего ни показывать, ни ротировать.');
      return;
    }

    /**
     * Патч собираем ТОЛЬКО из изменившегося. Отправить всю форму целиком нельзя
     * из-за пароля: он в неё не подставляется, и «полный» патч либо тащил бы
     * пустую строку (бэкенд ответит `secret_required`), либо ротировал бы доступ
     * на каждое сохранение.
     */
    const patch: WarehouseCredentialPatch = {};
    if (editing !== null) {
      if (form.kind !== editing.kind) {
        patch.kind = form.kind;
      }
      if (title !== editing.title) {
        patch.title = title;
      }
      // Очистка строкового поля — ПУСТАЯ СТРОКА, а не `null`: см. WarehouseCredentialPatch.
      if (url !== (editing.url ?? '')) {
        patch.url = url;
      }
      if (login !== (editing.login ?? '')) {
        patch.login = login;
      }
      if (note !== (editing.note ?? '')) {
        patch.note = note;
      }
      if (secret !== '') {
        patch.secret = secret;
      }

      if (Object.keys(patch).length === 0) {
        // Пустой патч бэкенд встретит ошибкой `update_fields_required`, то есть
        // красным тостом на действие, которым ничего и не меняли.
        setFormError('Менять нечего: поля прежние, а пустое поле пароля — это «не менять».');
        return;
      }
    }

    setFormError(null);
    setSubmitting(true);
    try {
      if (editing !== null) {
        await dispatch(patchWarehouseCredential(editing.id, patch));
        if (patch.secret === undefined) {
          toast.success('Доступ обновлён');
        } else {
          toast.success('Пароль сменён', {
            description: 'Это ротация: доступ ушёл из отчёта «что менять после увольнения».',
          });
        }
      } else {
        const input: WarehouseCredentialInput = {
          holdingId,
          kind: form.kind,
          title,
          secret,
        };
        // Пустые необязательные поля не отправляем вовсе: при создании «очищать»
        // нечего, а пустая строка в теле только выглядит как заполненное поле.
        if (url !== '') {
          input.url = url;
        }
        if (login !== '') {
          input.login = login;
        }
        if (note !== '') {
          input.note = note;
        }

        await dispatch(createWarehouseCredential(input));
        toast.success('Доступ добавлен');
      }

      // ⚠ Пароль стираем из состояния сразу после отправки: дальше он не нужен
      // нигде, а панель может остаться смонтированной ещё надолго.
      setForm((prev) => ({ ...prev, secret: '' }));
      onClose();
    } catch {
      // Ошибка уже показана toast-ом в apiFetch — форму оставляем открытой.
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (editing === null) {
      return;
    }

    const approved = await confirm({
      title: 'Удалить доступ?',
      message:
        'Если пароль уже кто-то смотрел, строка останется в списке ради журнала просмотров — сотрётся только сам пароль. Если не смотрел, строка исчезнет совсем.',
      confirmLabel: 'Удалить',
      danger: true,
    });
    if (!approved) {
      return;
    }

    setDeleting(true);
    try {
      const result = await dispatch(deleteWarehouseCredential(editing.id));

      // У ручки два разных исхода, и назвать их одним словом нельзя: во втором
      // случае доступ никуда не делся, у него лишь не стало пароля. Сказать
      // «удалён» про оставшуюся в списке строку значило бы соврать оператору.
      if (result.wiped) {
        toast.warning('Пароль затёрт, запись сохранена', {
          description:
            result.message ??
            'Доступ кто-то просматривал, поэтому строка осталась в списке — она держит журнал просмотров.',
        });
      } else {
        toast.success('Доступ удалён');
      }
      onClose();
    } catch {
      // Ошибка уже показана toast-ом в apiFetch.
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Sheet
      isDismissable={!busy}
      isOpen={isOpen}
      placement="right"
      onOpenChange={(open) => {
        if (!open && !busy) {
          onClose();
        }
      }}
    >
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="border-separator shrink-0 border-b px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  isDisabled={busy}
                  variant="ghost"
                  onPress={onClose}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 w-auto min-w-0 flex-1 truncate text-left text-base leading-snug font-semibold">
                  {heading}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              {showWipedNotice && credential !== null ? (
                <div className="flex flex-col gap-6">
                  <div className="border-warning flex flex-col gap-2 rounded-xl border px-3 py-3">
                    <p className="text-foreground text-sm font-medium">
                      Эту запись править нельзя.
                    </p>
                    <p className="text-muted text-sm">
                      Пароль кто-то смотрел, поэтому при удалении строка осталась: она держит
                      журнал просмотров. Журнал относится к ПРЕЖНЕМУ паролю — если вписать в ту
                      же строку новый, получится, что люди смотрели пароль, которого тогда не
                      существовало. Поэтому запись не переиспользуют, а заводят новый доступ;
                      надгробие остаётся в списке ради истории.
                    </p>
                  </div>

                  <section className="border-border grid grid-cols-1 gap-3 rounded-xl border p-3 sm:grid-cols-2">
                    <Field label="Название" value={credential.title} />
                    <Field label="Вид" value={WAREHOUSE_CREDENTIAL_KIND_LABELS[credential.kind]} />
                    <Field label="Ссылка" value={credential.url ?? '—'} />
                    <Field label="Логин" value={credential.login ?? '—'} />
                    <Field label="Затёрт" value={credential.wipedAt ?? '—'} />
                    <Field label="Примечание" value={credential.note ?? '—'} />
                  </section>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {replacing ? (
                    <p className="text-muted text-sm">
                      Заводим новый доступ вместо затёртого. Поля перенесены, пароль нужно ввести
                      заново — старого не осталось даже у сервера.
                    </p>
                  ) : null}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <TextField className="w-full" isDisabled={busy} name="credential-title">
                      <Label>Название *</Label>
                      <Input
                        aria-label="Название доступа"
                        placeholder="Например: админка роутера"
                        value={form.title}
                        variant="secondary"
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, title: event.target.value }))
                        }
                      />
                    </TextField>

                    <Select
                      aria-label="Вид доступа"
                      className="w-full"
                      isDisabled={busy}
                      value={form.kind}
                      onChange={handleKindChange}
                    >
                      <Label>Вид</Label>
                      <Select.Trigger>
                        <Select.Value />
                        <Select.Indicator />
                      </Select.Trigger>
                      <Select.Popover>
                        <ListBox>
                          {CREDENTIAL_KIND_ORDER.map((kind) => (
                            <ListBox.Item
                              key={kind}
                              id={kind}
                              textValue={WAREHOUSE_CREDENTIAL_KIND_LABELS[kind]}
                            >
                              {WAREHOUSE_CREDENTIAL_KIND_LABELS[kind]}
                              <ListBox.ItemIndicator />
                            </ListBox.Item>
                          ))}
                        </ListBox>
                      </Select.Popover>
                    </Select>

                    <TextField className="w-full" isDisabled={busy} name="credential-url">
                      <Label>Ссылка</Label>
                      <Input
                        aria-label="Ссылка"
                        placeholder="https://…"
                        value={form.url}
                        variant="secondary"
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, url: event.target.value }))
                        }
                      />
                      <p className="text-muted mt-1 text-xs">
                        Полный адрес со схемой — без неё ссылка в списке откроется внутрь портала.
                      </p>
                    </TextField>

                    <TextField className="w-full" isDisabled={busy} name="credential-login">
                      <Label>Логин</Label>
                      <Input
                        aria-label="Логин"
                        autoComplete="off"
                        value={form.login}
                        variant="secondary"
                        onChange={(event) =>
                          setForm((prev) => ({ ...prev, login: event.target.value }))
                        }
                      />
                    </TextField>
                  </div>

                  <TextField className="w-full" isDisabled={busy} name="credential-secret">
                    <Label>{editing === null ? 'Пароль *' : 'Новый пароль'}</Label>
                    <Input
                      aria-label="Пароль"
                      autoComplete="new-password"
                      placeholder={editing === null ? '' : 'Пусто — пароль не меняется'}
                      type="password"
                      value={form.secret}
                      variant="secondary"
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, secret: event.target.value }))
                      }
                    />
                    {editing === null ? (
                      <p className="text-muted mt-1 text-xs">
                        Хранится в зашифрованном виде. Показать его потом можно только отдельной
                        кнопкой, и каждый показ пишется в журнал.
                      </p>
                    ) : form.secret.trim() === '' ? (
                      <p className="text-muted mt-1 text-xs">
                        Пустое поле означает «пароль не меняем». Действующий пароль здесь не
                        показывается — для этого есть отдельная кнопка с записью в журнал.
                      </p>
                    ) : (
                      <p className="text-warning mt-1 text-xs">
                        Пароль будет заменён, и это считается ротацией: бэкенд проставит дату
                        смены, а доступ уйдёт из отчёта «что менять после увольнения» — там
                        останутся только несменённые.
                      </p>
                    )}
                  </TextField>

                  <TextField className="w-full" isDisabled={busy} name="credential-note">
                    <Label>Примечание</Label>
                    <TextArea
                      aria-label="Примечание"
                      placeholder="Где применяется, кто заводил"
                      rows={3}
                      value={form.note}
                      variant="secondary"
                      onChange={(event) =>
                        setForm((prev) => ({ ...prev, note: event.target.value }))
                      }
                    />
                  </TextField>

                  {formError !== null ? (
                    <p className="text-danger text-sm" role="alert">
                      {formError}
                    </p>
                  ) : null}
                </div>
              )}
            </Sheet.Body>

            <Sheet.Footer className="border-separator shrink-0 border-t px-4 py-3 sm:px-6">
              {showWipedNotice ? (
                <div className="flex w-full flex-wrap justify-end gap-2">
                  <Button variant="secondary" onPress={onClose}>
                    Закрыть
                  </Button>
                  <Button
                    variant="primary"
                    onPress={() => {
                      setReplacing(true);
                      setFormError(null);
                    }}
                  >
                    <Plus className="size-4" />
                    Завести новый доступ
                  </Button>
                </div>
              ) : (
                <div className="flex w-full flex-wrap items-center justify-end gap-2">
                  {editing !== null ? (
                    <Button
                      className="mr-auto"
                      isDisabled={busy}
                      variant="ghost"
                      onPress={() => void handleDelete()}
                    >
                      {deleting ? (
                        <Spinner size="sm" color="accent" />
                      ) : (
                        <TrashBin className="text-danger size-4" />
                      )}
                      Удалить
                    </Button>
                  ) : null}
                  <Button isDisabled={busy} variant="secondary" onPress={onClose}>
                    Отмена
                  </Button>
                  <Button isDisabled={busy} variant="primary" onPress={() => void handleSubmit()}>
                    {submitting ? <Spinner size="sm" color="accent" /> : null}
                    {editing !== null ? 'Сохранить' : 'Добавить'}
                  </Button>
                </div>
              )}
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}
