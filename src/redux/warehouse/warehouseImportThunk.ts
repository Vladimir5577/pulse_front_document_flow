import { toast } from '@/components/Toast';
import { WAREHOUSE_IMPORT_PATH, warehouseUrl } from '@/features/Warehouse/warehouseApi';
import { apiFetch } from '@/lib/api';
import type { WarehouseImportFormat, WarehouseImportReport } from '@/types/features/warehouse';
import type { AppDispatch, RootState } from '../store';
import {
  warehouseImportError,
  warehouseImportFinished,
  warehouseImportStart,
} from './warehouseImportSlice';

export interface UploadWarehouseImportInput {
  file: File;
  format: WarehouseImportFormat;
}

/**
 * Загрузка файла инвентаризации (`POST /import`, multipart: `file`, `format`).
 *
 * `Content-Type` вручную НЕ ставим — браузер сам подставит boundary, иначе multipart
 * не разберётся на бэкенде.
 * Ответ приходит в конверте `{report}` — разворачиваем: apiFetch приводит тип без
 * проверки, и забытый разворот TypeScript не поймает, а отчёт останется пустым.
 */
export const uploadWarehouseImport = (input: UploadWarehouseImportInput) =>
  async (dispatch: AppDispatch, getState: () => RootState) => {
    const formData = new FormData();
    formData.append('file', input.file);
    formData.append('format', input.format);

    dispatch(warehouseImportStart());
    try {
      const { report } = await apiFetch<{ report: WarehouseImportReport }>(
        warehouseUrl(WAREHOUSE_IMPORT_PATH),
        {
          method: 'POST',
          credentials: 'include',
          headers: { Authorization: `Bearer ${getState().auth.accessToken}` },
          body: formData,
        },
      );

      dispatch(warehouseImportFinished(report));
      toast.success('Файл разобран');
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : 'An unknown error occurred';
      dispatch(warehouseImportError(message));
      throw e;
    }
  };
