'use client';

import { CircleQuestion, File } from '@gravity-ui/icons';
import { ItemCard, ItemCardGroup, PressableFeedback } from '@heroui-pro/react';
import { Button, Chip, Separator, Spinner, Tooltip } from '@heroui/react';
import Link from 'next/link';
import { Fragment, useEffect, useMemo, useState, type CSSProperties } from 'react';

import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/redux/hooks';
import { fetchDocumentTypes } from '@/redux/documentsFlow/documentsFlowThunk';
import type { DocumentTypeDto } from '@/types/features/documentsFlow';

import { DocumentCreateSheet } from './DocumentCreateSheet';
import { groupDocumentTypes } from './documentTypeGroups';
import { useDocumentCreateDraftIndicators } from './useDocumentCreateDraftIndicators';

const pressableRow =
  'relative h-auto w-full cursor-pointer overflow-hidden text-left transition-colors hover:bg-default/20 active:bg-default-hover/50 outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

function DocumentTypeRow({
  description,
  hasDraft,
  iconColor,
  isSelected,
  onSelect,
  title,
}: {
  description: string;
  hasDraft: boolean;
  iconColor: string;
  isSelected: boolean;
  onSelect: () => void;
  title: string;
}) {
  return (
    <ItemCard<'button'>
      className={cn(
        pressableRow,
        isSelected && 'bg-accent/15 hover:bg-accent/20 active:bg-accent/20',
      )}
      render={(props) => (
        <button
          type="button"
          {...props}
          aria-label={title}
          aria-pressed={isSelected}
          onClick={(event) => {
            props.onClick?.(event);
            onSelect();
          }}
        />
      )}
      variant="default"
    >
      <PressableFeedback.Ripple />
      <ItemCard.Icon>
        <File className="size-4 shrink-0" style={{ color: iconColor } as CSSProperties} />
      </ItemCard.Icon>
      <ItemCard.Content className="min-w-0 flex-1 items-start text-left">
        <div className="flex w-full min-w-0 items-center gap-2">
          <ItemCard.Title className="line-clamp-1 min-w-0 flex-1 text-left">
            {title}
          </ItemCard.Title>
          {hasDraft ? (
            <Chip className="shrink-0" color="warning" size="sm" variant="soft">
              Черновик
            </Chip>
          ) : null}
        </div>
        {description ? (
          <ItemCard.Description className="mt-0.5 line-clamp-3 w-full max-w-full whitespace-normal text-left">
            {description}
          </ItemCard.Description>
        ) : null}
      </ItemCard.Content>
    </ItemCard>
  );
}

export default function DocumentCreatePage() {
  const dispatch = useAppDispatch();
  const { items: types, loading, error } = useAppSelector((state) => state.documentsFlow.documentTypes);
  const userId = useAppSelector((state) => state.auth.user?.id);
  const { draftTypeIds, refreshDraftIndicators } = useDocumentCreateDraftIndicators(userId);
  const [selectedType, setSelectedType] = useState<DocumentTypeDto | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  useEffect(() => {
    void dispatch(fetchDocumentTypes());
  }, [dispatch]);

  const groupedTypes = useMemo(() => groupDocumentTypes(types ?? []), [types]);

  const handleSelect = (type: DocumentTypeDto) => {
    setSelectedType(type);
    setIsSheetOpen(true);
  };

  return (
    <>
      <div className="mx-auto w-full max-w-7xl p-4 sm:p-6">
        {loading ? (
          <div className="flex min-h-40 items-center justify-center">
            <Spinner size="lg" color="accent" />
          </div>
        ) : null}
        {error ? <p className="text-danger text-sm">{error}</p> : null}
        {!loading && groupedTypes.length > 0 ? (
          <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-foreground text-lg font-semibold">Типы документов</h1>
              <Tooltip delay={200}>
                <Button
                  isIconOnly
                  aria-label="Справка по созданию документа"
                  render={(props) => (
                    <Link {...props} href="/documents-flow/help?topic=create-document" />
                  )}
                  size="sm"
                  variant="ghost"
                >
                  <CircleQuestion className="size-4" />
                </Button>
                <Tooltip.Content>Справка</Tooltip.Content>
              </Tooltip>
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
              {groupedTypes.map(({ group, types: groupTypes }) => (
                <ItemCardGroup
                  key={group.id}
                  className="h-full min-w-0 overflow-hidden"
                  layout="list"
                  variant="default"
                >
                  <ItemCardGroup.Header className="flex items-center justify-between gap-3 text-left">
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: group.color } as CSSProperties}
                      />
                      <ItemCardGroup.Title className="text-muted truncate text-xs font-semibold uppercase tracking-wide">
                        {group.title}
                      </ItemCardGroup.Title>
                    </div>
                    <span className="text-muted shrink-0 text-xs tabular-nums">{groupTypes.length}</span>
                  </ItemCardGroup.Header>
                  {groupTypes.map((type, index) => (
                    <Fragment key={type.id}>
                      {index > 0 ? <Separator /> : null}
                      <DocumentTypeRow
                        description={type.description ?? ''}
                        hasDraft={draftTypeIds.includes(type.id)}
                        iconColor={group.color}
                        isSelected={selectedType?.id === type.id}
                        onSelect={() => handleSelect(type)}
                        title={type.name}
                      />
                    </Fragment>
                  ))}
                </ItemCardGroup>
              ))}
            </div>
          </div>
        ) : null}
        {!loading && types && types.length === 0 ? (
          <p className="text-muted text-sm">Типы документов не найдены.</p>
        ) : null}
      </div>

      <DocumentCreateSheet
        documentType={selectedType}
        isOpen={isSheetOpen}
        onDraftChange={refreshDraftIndicators}
        onOpenChange={setIsSheetOpen}
      />
    </>
  );
}
