'use client';

import { ArrowLeft, Printer } from '@gravity-ui/icons';
import { Button } from '@heroui/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';

import { DetailPanelSkeleton, DetailPageSkeleton } from '@/components/DetailSkeleton';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchPurchaseCategories } from '@/redux/purchases/purchaseCategoriesThunk';
import { fetchPurchaseDetail } from '@/redux/purchases/purchasesThunk';

import { ButtonIcon } from '@/components/ButtonIcon';

import { StatusChip } from '../components/StatusChip';
import { useOpenDecisionFromUrl, usePurchaseDecisionInbox } from '../hooks/usePurchaseDecisionInbox';
import { PurchaseDecisionModal } from '../modals/PurchaseDecisionModal';
import { PurchaseMemoModal } from '../modals/PurchaseMemoModal';

import { Activity } from './Activity';
import { CardInfo } from './CardInfo';
import { Contract } from './Contract';
import { Files } from './Files';
import { Positions } from './Positions';
import { Route } from './Route';

interface PurchaseDetailProps {
  purchaseId: number;
  /** Узкий экран: карточка вместо списка, кнопка возвращает к нему. */
  onBack?: () => void;
  /** Широкий экран: шеврон закрывает правую панель. */
  detailPanelToggle?: ReactNode;
}

export function PurchaseDetail({ purchaseId, onBack, detailPanelToggle }: PurchaseDetailProps) {
  const dispatch = useAppDispatch();
  const router = useRouter();
  const { detail, detailError, actionLoading } = useAppSelector((state) => state.purchases);
  const categories = useAppSelector((state) => state.purchases.categories);
  const categoriesLoaded = useAppSelector((state) => state.purchases.categoriesLoaded);
  const [memoOpen, setMemoOpen] = useState(false);

  const inbox = usePurchaseDecisionInbox({
    onDecided: () => {
      void dispatch(fetchPurchaseDetail(purchaseId));
    },
  });
  useOpenDecisionFromUrl(inbox.open, onBack ? purchaseId : null);

  useEffect(() => {
    void dispatch(fetchPurchaseDetail(purchaseId));
  }, [dispatch, purchaseId]);

  useEffect(() => {
    if (!categoriesLoaded) {
      void dispatch(fetchPurchaseCategories());
    }
  }, [categoriesLoaded, dispatch]);

  const shown = detail?.id === purchaseId ? detail : null;
  const lastRejectComment = shown?.status.value === 'REJECTED' ? shown.rejectComment : null;

  useEffect(() => {
    if (!shown || window.location.hash !== '#purchase-files') {
      return;
    }
    document.getElementById('purchase-files')?.scrollIntoView({ block: 'start' });
  }, [shown]);

  const embedded = onBack != null || detailPanelToggle != null;
  /* .widget__content в HeroUI — flex:1 + overflow:hidden. В колонке панели это
     схлопывает позиции, файлы и остальные секции до шапки. */
  const sections =
    '[&_[data-slot=widget]]:overflow-visible [&_[data-slot=widget-content]]:flex-none [&_[data-slot=widget-content]]:overflow-visible';

  // Ролевого гейта нет: приглашённый согласант может не иметь закупочных ролей,
  // право на просмотр решает бэкенд — при отказе придёт detailError.
  if (!shown) {
    if (detailError) {
      return (
        <div className="p-4 text-sm text-danger" role="alert">
          {detailError}
        </div>
      );
    }

    return embedded ? (
      <DetailPanelSkeleton
        tabs={false}
        leading={
          <>
            {onBack ? (
              <ButtonIcon label="Вернуться к списку" size="sm" variant="ghost" onPress={onBack}>
                <ArrowLeft className="size-5" />
              </ButtonIcon>
            ) : null}
            {detailPanelToggle}
          </>
        }
      />
    ) : (
      <DetailPageSkeleton
        leading={
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="secondary" onPress={() => router.push('/purchases')}>
              <ArrowLeft className="size-4" /> Назад к списку
            </Button>
          </div>
        }
      />
    );
  }

  return (
    <div className={embedded
      ? `min-h-0 flex-1 space-y-4 overflow-y-auto p-4 ${sections}`
      : `space-y-4 p-2 md:p-6 ${sections}`}>
      <PurchaseDecisionModal
        isOpen={inbox.isOpen}
        queue={inbox.queue}
        isLoading={inbox.queueLoading}
        initialPurchaseId={inbox.focusId}
        onDecided={inbox.handleDecided}
        onOpenChange={inbox.setOpen}
      />
      {embedded ? (
        <div className="flex items-start gap-1">
          {onBack ? (
            <ButtonIcon label="Вернуться к списку" size="sm" variant="ghost" onPress={onBack}>
              <ArrowLeft className="size-5" />
            </ButtonIcon>
          ) : null}
          {detailPanelToggle}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onPress={() => router.push('/purchases')}>
            <ArrowLeft className="size-4" /> Назад к списку
          </Button>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">Заявка №{shown.id}</h1>
        <StatusChip currentStage={shown.currentStage} status={shown.status} />
        <Button
          className="ml-auto"
          size="sm"
          variant="tertiary"
          onPress={() => setMemoOpen(true)}
        >
          <Printer className="size-4 text-foreground" />
          Служебная записка
        </Button>
      </div>

      <PurchaseMemoModal
        detail={shown}
        categories={categories}
        isOpen={memoOpen}
        onOpenChange={setMemoOpen}
      />

      {shown.status.value === 'REJECTED' ? (
        <div className="rounded-lg border border-danger bg-danger-50 p-4 text-sm" role="alert">
          <div className="font-medium text-danger">Возвращено на доработку</div>
          {lastRejectComment ? (
            <div className="mt-1 whitespace-pre-wrap">{lastRejectComment}</div>
          ) : null}
          {shown.actions.canEdit ? (
            <Button
              className="mt-3"
              size="sm"
              variant="primary"
              onPress={() => router.push(`/purchases/${shown.id}/edit`)}
            >
              Исправить и подать заново
            </Button>
          ) : null}
        </div>
      ) : null}

      {shown.status.value === 'CANCELLED' ? (
        <div className="rounded-lg border p-4 text-sm text-muted" role="alert">
          Заявка отменена.
        </div>
      ) : null}

      <CardInfo
        detail={shown}
        purchaseId={purchaseId}
        actionLoading={actionLoading}
        onOpenDecision={() => inbox.open(shown.id, shown)}
      />
      {shown.createdAs.value === 'FAST' ? null : (
        <Contract detail={shown} purchaseId={purchaseId} />
      )}
      <Files detail={shown} purchaseId={purchaseId} />
      <Positions detail={shown} />
      {/*<Route detail={shown} />*/}
      <Activity detail={shown} purchaseId={purchaseId} />
      <Link
        href={embedded ? `/purchases/${shown.id}` : `/purchases?purchase=${shown.id}`}
        className={`text-accent w-fit text-sm hover:underline ${embedded ? 'hidden lg:block' : ''}`}
      >
        {embedded ? 'Показать заявку на всю страницу' : 'Показать заявку в списке'}
      </Link>
    </div>
  );
}
