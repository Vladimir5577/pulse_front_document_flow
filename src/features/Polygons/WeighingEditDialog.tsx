'use client';

import { Button, Input, Label, Modal, Spinner, TextField } from '@heroui/react';
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { DialogImagePreview } from '@/components/DialogImagePreview';
import { toast } from '@/components/Toast';
import { fetchAuthedBlob } from '@/lib/download';
import { useAppDispatch } from '@/redux/hooks';
import { updatePolygonWeighing } from '@/redux/polygons/polygonsThunk';
import type { PolygonWeighingItem } from '@/types/features/polygons';

import {
  buildWeighingPhotoUrl,
  formatDateTimeRu,
  formatPlateInput,
  formatWeightKg,
  formatWeightTonnes,
  hasLatinLetters,
} from './utils';

const MAX_WEIGHT_KG = 2_000_000_000;

type WeighingEditDialogProps = {
  weighing: PolygonWeighingItem | null;
  onClose: () => void;
  onSaved: () => void;
};

function parseWeightKg(raw: string): { valid: boolean; value: number | null } {
  const cleaned = raw.replace(/\s+/g, '');
  if (!/^\d+$/.test(cleaned)) return { valid: false, value: null };
  const num = Number(cleaned);
  if (!Number.isSafeInteger(num) || num <= 0 || num > MAX_WEIGHT_KG) {
    return { valid: false, value: null };
  }
  return { valid: true, value: num };
}

export function WeighingEditDialog({ weighing, onClose, onSaved }: WeighingEditDialogProps) {
  const dispatch = useAppDispatch();
  const isOpen = weighing !== null;

  const [plate, setPlate] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [saving, setSaving] = useState(false);
  const [photoBlob, setPhotoBlob] = useState<Blob | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [isZoomOpen, setZoomOpen] = useState(false);

  useEffect(() => {
    if (!weighing) return;
    setPlate(weighing.plate);
    setWeightKg(String(weighing.weight_kg));
    setZoomOpen(false);
  }, [weighing]);

  useEffect(() => {
    if (!weighing || !weighing.has_photo) {
      setPhotoBlob(null);
      setPhotoUrl(null);
      setPhotoLoading(false);
      setPhotoFailed(false);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setPhotoBlob(null);
    setPhotoUrl(null);
    setPhotoLoading(true);
    setPhotoFailed(false);

    void fetchAuthedBlob(buildWeighingPhotoUrl(weighing.id))
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPhotoBlob(blob);
        setPhotoUrl(objectUrl);
      })
      .catch(() => {
        if (!cancelled) setPhotoFailed(true);
      })
      .finally(() => {
        if (!cancelled) setPhotoLoading(false);
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [weighing]);

  const cleanedPlate = useMemo(() => formatPlateInput(plate), [plate]);
  const plateTooLong = cleanedPlate.length > 64;
  const isUnknownPlate = cleanedPlate === 'UNKNOWN';
  const showLatinWarning = !isUnknownPlate && hasLatinLetters(plate);
  const weightParsed = useMemo(() => parseWeightKg(weightKg), [weightKg]);

  const canSubmit =
    weighing !== null &&
    cleanedPlate.length > 0 &&
    !plateTooLong &&
    weightParsed.valid &&
    weightParsed.value !== null &&
    !saving;

  const handleSubmit = useCallback(async () => {
    if (!canSubmit || !weighing || weightParsed.value === null) return;

    setSaving(true);
    try {
      await dispatch(
        updatePolygonWeighing(weighing.id, {
          plate: cleanedPlate,
          weight_kg: weightParsed.value,
        }),
      );
      toast.success('Взвешивание обновлено');
      onClose();
      onSaved();
    } catch {
      // apiFetch уже показал тост с ошибкой
    } finally {
      setSaving(false);
    }
  }, [canSubmit, cleanedPlate, dispatch, onClose, onSaved, weighing, weightParsed.value]);

  return (
    <>
      <Modal.Backdrop
        isDismissable={!saving && !isZoomOpen}
        isKeyboardDismissDisabled={isZoomOpen}
        isOpen={isOpen}
        onOpenChange={(open) => {
          if (!open && !saving && !isZoomOpen) onClose();
        }}
      >
        <Modal.Container placement="center">
          <Modal.Dialog
            className={
              weighing?.has_photo
                ? 'flex max-h-[90dvh] w-[96vw] max-w-lg flex-col'
                : 'flex max-h-[90dvh] w-[96vw] max-w-md flex-col'
            }
          >
            <Modal.CloseTrigger />
            <Modal.Header className="shrink-0">
              <Modal.Heading className="pe-8 text-base">Редактировать взвешивание</Modal.Heading>
            </Modal.Header>

            <Modal.Body className="min-h-0 overflow-y-auto">
              {weighing ? (
                <p className="text-muted mb-3 text-xs">
                  {[weighing.polygon?.name, formatDateTimeRu(weighing.weighed_at)]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              ) : null}

              {weighing?.has_photo ? (
                <div className="border-border bg-default/30 relative mb-4 flex h-52 w-full items-center justify-center overflow-hidden rounded-xl border">
                  {photoLoading ? (
                    <Spinner color="accent" size="md" />
                  ) : photoFailed ? (
                    <p className="text-muted text-xs">Не удалось загрузить фото</p>
                  ) : photoUrl ? (
                    <button
                      aria-label="Увеличить фото взвешивания"
                      className="relative h-full w-full cursor-zoom-in"
                      type="button"
                      onClick={() => setZoomOpen(true)}
                    >
                      <Image
                        fill
                        unoptimized
                        alt={`Фото взвешивания ${weighing.plate}`}
                        className="object-contain"
                        sizes="(max-width: 512px) 96vw, 512px"
                        src={photoUrl}
                      />
                    </button>
                  ) : null}
                </div>
              ) : null}

              <form
                className="flex flex-col gap-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void handleSubmit();
                }}
              >
                <TextField className="w-full" isInvalid={plateTooLong} isRequired>
                  <Label>Госномер</Label>
                  <Input
                    fullWidth
                    placeholder="Например, Т337ЕХ180"
                    value={plate}
                    onChange={(e) => setPlate(e.target.value)}
                  />
                  {plateTooLong ? (
                    <p className="text-danger mt-1 text-xs" role="alert">
                      Не более 64 символов
                    </p>
                  ) : showLatinWarning ? (
                    <p className="text-warning mt-1 text-xs">
                      В номере есть латинские буквы — автомобиль может не совпасть со справочником
                    </p>
                  ) : plate.trim() && cleanedPlate !== plate.trim() ? (
                    <p className="text-muted mt-1 text-xs">
                      Сохранится как: <span className="font-mono font-semibold">{cleanedPlate}</span>
                    </p>
                  ) : null}
                </TextField>

                <TextField
                  className="w-full"
                  isInvalid={weightKg.trim() !== '' && !weightParsed.valid}
                  isRequired
                >
                  <Label>Вес, кг</Label>
                  <Input
                    fullWidth
                    inputMode="numeric"
                    placeholder="Например, 21500"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                  />
                  {weightKg.trim() !== '' && !weightParsed.valid ? (
                    <p className="text-danger mt-1 text-xs" role="alert">
                      Укажите целое положительное число в килограммах
                    </p>
                  ) : weightParsed.value !== null ? (
                    <p className="text-muted mt-1 text-xs tabular-nums">
                      {formatWeightTonnes(weightParsed.value)}
                    </p>
                  ) : null}
                </TextField>

                <div className="flex justify-end gap-2 pt-2">
                  <Button isDisabled={saving} type="button" variant="tertiary" onPress={onClose}>
                    Отмена
                  </Button>
                  <Button isDisabled={!canSubmit} type="submit" variant="primary">
                    {saving ? <Spinner color="current" size="sm" /> : null}
                    Сохранить
                  </Button>
                </div>
              </form>
            </Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      {weighing?.has_photo ? (
        <DialogImagePreview
          blob={photoBlob ?? undefined}
          filename={`weighing-${weighing.id}.jpg`}
          heading={`${weighing.plate} · ${formatWeightKg(weighing.weight_kg)} (${formatDateTimeRu(weighing.weighed_at)})`}
          isOpen={isZoomOpen}
          url={photoBlob ? undefined : buildWeighingPhotoUrl(weighing.id)}
          onOpenChange={setZoomOpen}
        />
      ) : null}
    </>
  );
}
