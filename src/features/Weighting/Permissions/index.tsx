'use client';

import { Shield } from '@gravity-ui/icons';
import { Button, Card, Chip, Spinner } from '@heroui/react';
import { useEffect, useState } from 'react';

import { toast } from '@/components/Toast';
import type { WeighingRBACResponse } from '@/types/features/weighing';

import { WeightingPage } from '../WeightingPage';
import { WeightingSubNav } from '../WeightingSubNav';
import { WEIGHING_SETTINGS_TABS } from '../constants';
import { fetchWeighingPermissions } from '../permissionsApi';
import { fetchRBAC, saveGroupPermissions } from './api';

export default function Permissions() {
  const [matrix, setMatrix] = useState<WeighingRBACResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [canSave, setCanSave] = useState(false);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchRBAC(), fetchWeighingPermissions()])
      .then(([rbac, permissions]) => {
        if (cancelled) {
          return;
        }
        setMatrix(rbac);
        setCanSave(permissions.isRoot || permissions.permissions.includes('W009'));
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          toast.error(error instanceof Error ? error.message : 'Не удалось загрузить права');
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

  const toggle = (groupId: number, code: string) => {
    setMatrix((previous) => {
      if (!previous) {
        return previous;
      }
      return {
        ...previous,
        groups: previous.groups.map((group) => {
          if (group.id !== groupId) {
            return group;
          }
          const has = group.permissions.includes(code);
          return {
            ...group,
            permissions: has
              ? group.permissions.filter((item) => item !== code)
              : [...group.permissions, code],
          };
        }),
      };
    });
  };

  const handleSave = async () => {
    if (!matrix) {
      return;
    }

    setSaving(true);
    try {
      let latest = matrix;
      for (const group of matrix.groups) {
        if (group.id === 1) {
          continue;
        }
        latest = await saveGroupPermissions(group.id, group.permissions);
      }
      setMatrix(latest);
      toast.success('Права групп сохранены');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Не удалось сохранить права');
    } finally {
      setSaving(false);
    }
  };

  return (
    <WeightingPage
      description="Матрица доменных прав весовой. Группа администраторов (root) всегда имеет полный доступ и не редактируется. Изменения применяются к новым запросам после перелогина."
      eyebrow="Настройки"
      icon={<Shield className="size-5" />}
      subnav={<WeightingSubNav ariaLabel="Настройки весовой" items={WEIGHING_SETTINGS_TABS} />}
      title="Права групп"
      actions={
        <>
          <Chip color="accent" size="sm" variant="soft">
            W001–W011
          </Chip>
          {!canSave && !loading ? (
            <Chip size="sm" variant="secondary">
              Только просмотр
            </Chip>
          ) : null}
        </>
      }
    >
      <Card className="border-separator/60 bg-surface overflow-hidden rounded-xl border">
        <Card.Content>
          {loading ? (
            <div className="flex justify-center py-12">
              <Spinner color="accent" size="lg" />
            </div>
          ) : !matrix ? (
            <p className="text-muted text-sm">Матрица прав недоступна.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr>
                    <th className="border-separator border-b px-3 py-2 text-left font-medium">
                      Право
                    </th>
                    {matrix.groups.map((group) => (
                      <th
                        key={group.id}
                        className="border-separator border-b px-3 py-2 text-center font-medium whitespace-nowrap"
                      >
                        {group.name}
                        {group.id === 1 ? (
                          <span className="text-muted block text-[11px] font-normal">root</span>
                        ) : null}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.permissions.map((permission) => (
                    <tr key={permission.code} className="hover:bg-default/40">
                      <td className="border-separator border-b px-3 py-2">
                        <span className="font-mono text-xs">{permission.code}</span>{' '}
                        <span>{permission.name}</span>
                      </td>
                      {matrix.groups.map((group) => {
                        const checked = group.id === 1 || group.permissions.includes(permission.code);
                        return (
                          <td
                            key={`${group.id}-${permission.code}`}
                            className="border-separator border-b px-3 py-2 text-center"
                          >
                            <input
                              checked={checked}
                              className="accent-accent size-4"
                              disabled={!canSave || group.id === 1 || saving}
                              type="checkbox"
                              onChange={() => toggle(group.id, permission.code)}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card.Content>
        <Card.Footer className="flex items-center justify-between gap-3">
          <p className="text-muted text-xs">
            Операторы по умолчанию: взвешивание, журнал, пропуска. Экспорт, правка, настройки,
            ручной вес — только у администраторов.
          </p>
          <Button isDisabled={!canSave || !matrix || saving} onPress={() => void handleSave()}>
            {saving ? <Spinner color="current" size="sm" /> : null}
            Сохранить
          </Button>
        </Card.Footer>
      </Card>
    </WeightingPage>
  );
}
