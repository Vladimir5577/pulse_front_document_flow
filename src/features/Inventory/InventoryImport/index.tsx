'use client';

import { FileArrowUp } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

import {
  resetInventoryImport,
  selectInventoryImport,
} from '@/redux/inventory/inventoryImportSlice';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';

import { ImportBatchSummary } from './ImportBatchSummary';
import { ImportRowsTable } from './ImportRowsTable';
import { ImportUploadForm } from './ImportUploadForm';

/**
 * Мастер импорта выгрузок 1С. Списка загрузок в API нет — экран работает
 * с одним батчем за раз: форма загрузки → сводка + строки → apply → «другой файл».
 */
export default function InventoryImport() {
  const dispatch = useAppDispatch();
  const { batch, submitting } = useAppSelector(selectInventoryImport);

  const handleReset = () => {
    dispatch(resetInventoryImport());
  };

  if (batch === null) {
    return (
      <div className="p-2 md:p-6">
        <Widget className="w-full">
          <Widget.Header className="flex h-auto flex-col gap-1 py-3">
            <p className="text-base font-semibold">Импорт выгрузок 1С</p>
            <p className="text-muted text-sm">
              Загрузите оборотно-сальдовую ведомость или ведомость материалов на сотрудниках —
              файл разберётся в строки, которые можно сопоставить и превратить в документ
              ввода остатков.
            </p>
          </Widget.Header>
          <Widget.Content className="bg-transparent p-4 shadow-none [box-shadow:none]">
            <ImportUploadForm />
          </Widget.Content>
        </Widget>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 p-2 md:p-6">
      <div className="flex justify-end">
        <Button isDisabled={submitting} size="sm" variant="secondary" onPress={handleReset}>
          <FileArrowUp className="size-4" />
          Загрузить другой файл
        </Button>
      </div>
      <ImportBatchSummary />
      <ImportRowsTable />
    </div>
  );
}
