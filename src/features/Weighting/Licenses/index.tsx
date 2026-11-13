'use client';

import { Key } from '@gravity-ui/icons';
import { Button, Card, Chip, Input, Label, Modal, Spinner, Table, TextField } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type { WeighingLicense, WeighingLicensePayload } from '@/types/features/weighing';

import { WeightingPage } from '../WeightingPage';
import { WeightingSubNav } from '../WeightingSubNav';
import { WEIGHING_SETTINGS_TABS } from '../constants';
import { fetchWeighingPermissions } from '../permissionsApi';
import { createLicense, deleteLicense, fetchLicenses, updateLicense } from './api';

const EMPTY_FORM: WeighingLicensePayload = {
  name: '',
  moduleCode: '',
  validUntil: null,
  seats: 1,
  active: true,
  notes: '',
};

const COLUMNS = [
  { id: 'name', name: 'Название' },
  { id: 'module', name: 'Модуль' },
  { id: 'valid', name: 'Действует до' },
  { id: 'seats', name: 'Мест' },
  { id: 'state', name: 'Статус' },
  { id: 'notes', name: 'Примечание' },
  { id: 'actions', name: '' },
] as const;

function formatDate(value: string | null): string {
  if (!value) {
    return 'бессрочно';
  }
  return new Date(value).toLocaleDateString('ru-RU');
}

export default function Licenses() {
  const [items, setItems] = useState<WeighingLicense[]>([]);
  const [loading, setLoading] = useState(true);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState<WeighingLicense | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState<WeighingLicensePayload>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchLicenses(), fetchWeighingPermissions()])
      .then(([licenses, permissions]) => {
        if (cancelled) {
          return;
        }
        setItems(licenses);
        setCanEdit(permissions.isRoot || permissions.permissions.includes('W009'));
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : 'Не удалось загрузить лицензии');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setIsOpen(true);
  };

  const openEdit = (license: WeighingLicense) => {
    setEditing(license);
    setForm({
      name: license.name,
      moduleCode: license.moduleCode,
      validUntil: license.validUntil,
      seats: license.seats,
      active: license.active,
      notes: license.notes,
    });
    setIsOpen(true);
  };

  const update = <K extends keyof WeighingLicensePayload>(
    key: K,
    value: WeighingLicensePayload[K],
  ) => {
    setForm((previous) => ({ ...previous, [key]: value }));
  };

  const handleSave = async () => {
    if (form.name.trim() === '' || form.moduleCode.trim() === '') {
      toast.error('Укажите название и код модуля');
      return;
    }
    setSaving(true);
    try {
      const next = editing
        ? await updateLicense(editing.id, form)
        : await createLicense(form);
      setItems(next);
      setIsOpen(false);
      toast.success(editing ? 'Лицензия обновлена' : 'Лицензия добавлена');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить лицензию');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (license: WeighingLicense) => {
    if (!window.confirm(`Удалить лицензию «${license.name}»?`)) {
      return;
    }
    setSaving(true);
    try {
      setItems(await deleteLicense(license.id));
      toast.success('Лицензия удалена');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось удалить лицензию');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WeightingPage
      description="Реестр лицензий и модулей весовой: срок действия, количество рабочих мест и примечания. Это учётная карточка, а не проверка аппаратного ключа Guardant."
      eyebrow="Настройки"
      icon={<Key className="size-5" />}
      subnav={<WeightingSubNav ariaLabel="Настройки весовой" items={WEIGHING_SETTINGS_TABS} />}
      title="Лицензии и модули"
      actions={
        <>
          <Chip size="sm" variant="secondary">
            {items.length} записей
          </Chip>
          {!canEdit && !loading ? (
            <Chip size="sm" variant="secondary">
              Только просмотр
            </Chip>
          ) : null}
          <Button isDisabled={!canEdit} size="sm" variant="primary" onPress={openCreate}>
            Добавить лицензию
          </Button>
        </>
      }
    >
      <Card className="border-separator/60 bg-surface overflow-hidden rounded-xl border">
        <div className="border-separator/50 flex items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="text-sm font-semibold">Реестр лицензий</h2>
          <span className="text-muted text-xs">срок действия и рабочие места</span>
        </div>
        <Card.Content className="p-0">
          {loading ? (
            <div className="flex justify-center py-12">
              <Spinner color="accent" size="lg" />
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-12 text-center">
              <span className="bg-default/60 text-muted grid size-10 place-items-center rounded-xl">
                <Key className="size-5" />
              </span>
              <p className="text-sm font-medium">Лицензии не заведены</p>
              <p className="text-muted max-w-sm text-xs">
                Добавьте модуль и срок действия, чтобы видеть состав поставки.
              </p>
              <Button isDisabled={!canEdit} size="sm" variant="secondary" onPress={openCreate}>
                Добавить лицензию
              </Button>
            </div>
          ) : (
            <Table variant="primary">
              <Table.ScrollContainer>
                <Table.Content aria-label="Лицензии" className="min-w-[900px]">
                  <Table.Header columns={[...COLUMNS]}>
                    {(column) => (
                      <Table.Column isRowHeader={column.id === 'name'}>
                        {column.name}
                      </Table.Column>
                    )}
                  </Table.Header>
                  <Table.Body>
                    {items.map((license, index) => (
                      <Table.Row
                        key={license.id}
                        id={String(license.id)}
                        className={index === items.length - 1 ? '[&_td]:border-b-0' : ''}
                      >
                        <Table.Cell>
                          <span className="font-medium">{license.name}</span>
                        </Table.Cell>
                        <Table.Cell>
                          <code className="text-muted text-xs">{license.moduleCode}</code>
                        </Table.Cell>
                        <Table.Cell>{formatDate(license.validUntil)}</Table.Cell>
                        <Table.Cell>{license.seats}</Table.Cell>
                        <Table.Cell>
                          <Chip
                            color={license.active ? 'success' : 'default'}
                            size="sm"
                            variant="soft"
                          >
                            {license.active ? 'Активна' : 'Выключена'}
                          </Chip>
                        </Table.Cell>
                        <Table.Cell>
                          <span className="text-muted text-xs">{license.notes || '—'}</span>
                        </Table.Cell>
                        <Table.Cell>
                          <div className="flex justify-end gap-2">
                            <Button
                              isDisabled={!canEdit || saving}
                              size="sm"
                              variant="tertiary"
                              onPress={() => openEdit(license)}
                            >
                              Изменить
                            </Button>
                            <Button
                              isDisabled={!canEdit || saving}
                              size="sm"
                              variant="danger-soft"
                              onPress={() => void handleDelete(license)}
                            >
                              Удалить
                            </Button>
                          </div>
                        </Table.Cell>
                      </Table.Row>
                    ))}
                  </Table.Body>
                </Table.Content>
              </Table.ScrollContainer>
            </Table>
          )}
        </Card.Content>
      </Card>

      <Modal isOpen={isOpen} onOpenChange={setIsOpen}>
        <Modal.Backdrop>
          <Modal.Container>
            <Modal.Dialog className="sm:max-w-xl">
              <Modal.CloseTrigger />
              <Modal.Header>
                <Modal.Heading>{editing ? 'Изменить лицензию' : 'Новая лицензия'}</Modal.Heading>
              </Modal.Header>
              <Modal.Body>
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextField className="w-full">
                    <Label>Название</Label>
                    <Input
                      fullWidth
                      value={form.name}
                      onChange={(event) => update('name', event.target.value)}
                    />
                  </TextField>
                  <TextField className="w-full">
                    <Label>Код модуля</Label>
                    <Input
                      fullWidth
                      value={form.moduleCode}
                      onChange={(event) => update('moduleCode', event.target.value)}
                    />
                  </TextField>
                  <TextField className="w-full">
                    <Label>Действует до</Label>
                    <Input
                      fullWidth
                      type="date"
                      value={form.validUntil ?? ''}
                      onChange={(event) => update('validUntil', event.target.value || null)}
                    />
                  </TextField>
                  <TextField className="w-full">
                    <Label>Рабочих мест</Label>
                    <Input
                      fullWidth
                      inputMode="numeric"
                      value={String(form.seats)}
                      onChange={(event) => update('seats', Number(event.target.value) || 1)}
                    />
                  </TextField>
                  <TextField className="w-full sm:col-span-2">
                    <Label>Примечание</Label>
                    <Input
                      fullWidth
                      value={form.notes}
                      onChange={(event) => update('notes', event.target.value)}
                    />
                  </TextField>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      checked={form.active}
                      className="accent-accent size-4"
                      type="checkbox"
                      onChange={() => update('active', !form.active)}
                    />
                    Лицензия активна
                  </label>
                </div>
              </Modal.Body>
              <Modal.Footer>
                <Button isDisabled={saving} onPress={() => void handleSave()}>
                  {saving ? <Spinner color="current" size="sm" /> : null}
                  Сохранить
                </Button>
                <Button variant="tertiary" onPress={() => setIsOpen(false)}>
                  Отмена
                </Button>
              </Modal.Footer>
            </Modal.Dialog>
          </Modal.Container>
        </Modal.Backdrop>
      </Modal>
    </WeightingPage>
  );
}
