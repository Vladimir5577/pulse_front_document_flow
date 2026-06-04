'use client';

import { File, Xmark } from '@gravity-ui/icons';
import { ItemCard, ItemCardGroup, PressableFeedback, Sheet } from '@heroui-pro/react';
import { Fragment, useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import {
  Button,
  Input,
  Label,
  ListBox,
  Select,
  Separator,
  TextArea,
  TextField,
} from '@heroui/react';

import { toast } from '@/components/Toast';
import { cn } from '@/lib/utils';

const SHEET_CONTENT_CLASS =
  'h-full w-screen max-w-none lg:w-[70vw] lg:max-w-[70vw]';

const SENDER_ORGANIZATION_OPTIONS = [
  { id: 'external', label: 'Сторонняя' },
  { id: 'internal', label: 'Внутренняя' },
] as const;

const pressableRow =
  'relative h-auto w-full cursor-pointer overflow-hidden text-left transition-colors hover:bg-default/20 active:bg-default-hover/50 outline-none focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent';

type SelectedDocumentType = {
  categoryId: string;
  itemId: string;
};

type DocumentTypeItem = {
  id: string;
  label: string;
  description?: string;
};

type DocumentCategory = {
  id: string;
  title: string;
  color: string;
  items: DocumentTypeItem[];
};

const CATEGORIES: DocumentCategory[] = [
  {
    id: 'regulatory',
    title: 'Распорядительные',
    color: 'var(--color-accent)',
    items: [
      {
        id: 'order',
        label: 'Приказ',
        description: 'Распорядительный документ руководителя',
      },
      { id: 'protocol', label: 'Протокол', description: 'Фиксация решений коллегиального органа' },
      { id: 'directive', label: 'Распоряжение', description: 'Оперативное распоряжение руководителя' },
      { id: 'decision', label: 'Решение', description: 'Решение уполномоченного органа' },
    ],
  },
  {
    id: 'contractual',
    title: 'Договорные',
    color: 'var(--color-warning)',
    items: [
      { id: 'contract', label: 'Договор', description: 'Гражданско-правовой договор' },
      { id: 'letter', label: 'Письмо', description: 'Официальная переписка' },
    ],
  },
  {
    id: 'internal',
    title: 'Внутренние',
    color: 'var(--chart-4)',
    items: [
      { id: 'memo-up', label: 'Докладная записка', description: 'Доклад руководителю' },
      { id: 'memo-service', label: 'Служебная записка', description: 'Внутреннее служебное сообщение' },
    ],
  },
  {
    id: 'reference',
    title: 'Справочные',
    color: 'var(--muted)',
    items: [
      { id: 'act', label: 'Акт', description: 'Документ, фиксирующий факт или событие' },
      { id: 'application', label: 'Заявление', description: 'Просьба или ходатайство' },
      { id: 'certificate', label: 'Справка', description: 'Подтверждение сведений' },
    ],
  },
  {
    id: 'regulations',
    title: 'Регламенты',
    color: 'var(--color-success)',
    items: [
      { id: 'instruction', label: 'Инструкция', description: 'Порядок выполнения работ' },
      { id: 'plan', label: 'План', description: 'Плановый документ' },
      { id: 'regulation', label: 'Положение', description: 'Нормативный внутренний документ' },
    ],
  },
  {
    id: 'other',
    title: 'Прочие',
    color: 'var(--surface-foreground)',
    items: [{ id: 'report', label: 'Отчёт', description: 'Отчётная документация' }],
  },
];

function SettingsRow({
  description,
  iconColor,
  isSelected,
  onSelect,
  title,
}: {
  description: string;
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
        <ItemCard.Title className="line-clamp-1 w-full max-w-full text-left">
          {title}
        </ItemCard.Title>
        {description ? (
          <ItemCard.Description className="mt-0.5 line-clamp-3 w-full max-w-full whitespace-normal text-left">
            {description}
          </ItemCard.Description>
        ) : null}
      </ItemCard.Content>
    </ItemCard>
  );
}

type DocumentCreateSheetProps = {
  documentTypeLabel: string;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
};

function DocumentCreateSheet({
  documentTypeLabel,
  isOpen,
  onOpenChange,
}: DocumentCreateSheetProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [senderOrganization, setSenderOrganization] = useState<string>('external');
  const [executors, setExecutors] = useState('');
  const [recipients, setRecipients] = useState('');
  const [dueDate, setDueDate] = useState('2026-06-08');
  const [titleError, setTitleError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) return;
    setTitle('');
    setDescription('');
    setSenderOrganization('external');
    setExecutors('');
    setRecipients('');
    setDueDate('2026-06-08');
    setTitleError(null);
  }, [isOpen]);

  const handleClose = () => {
    onOpenChange(false);
  };

  const sheetTitle = documentTypeLabel ? `Форма: ${documentTypeLabel}` : 'Форма';

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setTitleError('Название документа обязательно для заполнения');
      return;
    }
    setTitleError(null);
    toast.success(`Документ «${trimmedTitle}» создан (демо)`);
    onOpenChange(false);
  };

  return (
    <Sheet isOpen={isOpen} placement="right" onOpenChange={onOpenChange}>
      <Sheet.Backdrop variant="blur">
        <Sheet.Content className={SHEET_CONTENT_CLASS}>
          <Sheet.Dialog className="flex h-full min-h-0 flex-col">
            <Sheet.Header className="shrink-0 border-b border-separator px-4 py-4 sm:px-6">
              <div className="flex w-full flex-nowrap items-center gap-2">
                <Button
                  isIconOnly
                  aria-label="Закрыть"
                  className="shrink-0"
                  variant="ghost"
                  onPress={handleClose}
                >
                  <Xmark className="size-4" />
                </Button>
                <Sheet.Heading className="m-0 min-w-0 w-auto flex-1 truncate text-left text-base leading-snug font-semibold">
                  {sheetTitle}
                </Sheet.Heading>
              </div>
            </Sheet.Header>

            <Sheet.Body className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6">
              <form className="flex w-full flex-col gap-4" id="document-create-form" onSubmit={handleSubmit}>
                <TextField isRequired className="w-full" name="document-title">
                  <Label>Название документа</Label>
                  <Input
                    placeholder="Введите название документа"
                    value={title}
                    variant="secondary"
                    onChange={(event) => {
                      setTitle(event.target.value);
                      if (titleError) setTitleError(null);
                    }}
                  />
                  {titleError ? (
                    <p className="text-danger mt-1 text-xs" role="alert">
                      {titleError}
                    </p>
                  ) : null}
                </TextField>

                <TextField className="w-full" name="document-description">
                  <Label>Описание</Label>
                  <TextArea
                    placeholder="Введите описание документа"
                    rows={4}
                    value={description}
                    variant="secondary"
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </TextField>

                <Select
                  aria-label="Организация отправитель"
                  className="w-full"
                  value={senderOrganization}
                  onChange={(key) => setSenderOrganization(String(key))}
                >
                  <Label>Организация отправитель</Label>
                  <Select.Trigger>
                    <Select.Value />
                    <Select.Indicator />
                  </Select.Trigger>
                  <Select.Popover>
                    <ListBox>
                      {SENDER_ORGANIZATION_OPTIONS.map((option) => (
                        <ListBox.Item key={option.id} id={option.id} textValue={option.label}>
                          {option.label}
                          <ListBox.ItemIndicator />
                        </ListBox.Item>
                      ))}
                    </ListBox>
                  </Select.Popover>
                </Select>

                <div className="flex w-full flex-col gap-2 text-left">
                  <Label>Пользователи исполнители</Label>
                  <TextArea
                    className="w-full"
                    placeholder="Выберите исполнителей"
                    rows={3}
                    value={executors}
                    variant="secondary"
                    onChange={(event) => setExecutors(event.target.value)}
                  />
                  <p className="text-muted text-xs">
                    Нажмите на поле или кнопку ниже, чтобы выбрать исполнителей по организациям
                  </p>
                  <Button className="w-fit" size="sm" type="button" variant="outline">
                    Выбрать по организациям
                  </Button>
                </div>

                <div className="flex w-full flex-col gap-2 text-left">
                  <Label>Пользователи получатели</Label>
                  <TextArea
                    className="w-full"
                    placeholder="Выберите получателей"
                    rows={3}
                    value={recipients}
                    variant="secondary"
                    onChange={(event) => setRecipients(event.target.value)}
                  />
                  <p className="text-muted text-xs">
                    Нажмите на поле или кнопку ниже, чтобы выбрать получателей по организациям
                  </p>
                  <Button className="w-fit" size="sm" type="button" variant="outline">
                    Выбрать по организациям
                  </Button>
                </div>

                <TextField className="w-full" name="document-due-date">
                  <Label>Срок выполнения</Label>
                  <Input
                    className="w-full"
                    type="date"
                    value={dueDate}
                    variant="secondary"
                    onChange={(event) => setDueDate(event.target.value)}
                  />
                </TextField>

                <div className="flex w-full flex-col gap-2 text-left">
                  <Label>Файлы документа</Label>
                  <div className="border-border flex w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-10 text-center">
                    <p className="text-muted text-sm">
                      Перетащите файлы сюда или нажмите для выбора
                    </p>
                    <Button size="sm" type="button" variant="outline">
                      Выбрать файлы
                    </Button>
                  </div>
                  <p className="text-muted text-xs">
                    При ошибке валидации файлы нужно будет выбрать заново
                  </p>
                </div>
              </form>
            </Sheet.Body>

            <Sheet.Footer className="flex shrink-0 flex-col gap-4 border-t border-separator px-4 py-4 sm:px-6">
              <p className="text-muted text-left text-xs">
                Черновик не отправляется и виден только вам. «Создать и отправить» — документ сразу
                пойдёт по маршруту обработки.
              </p>
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
                <Button className="w-full sm:w-auto" type="button" variant="outline">
                  Сохранить как черновик
                </Button>
                <Button className="w-full sm:w-auto" form="document-create-form" type="submit" variant="primary">
                  Создать и отправить
                </Button>
                <Button className="w-full sm:w-auto" type="button" variant="tertiary" onPress={handleClose}>
                  Отмена
                </Button>
              </div>
            </Sheet.Footer>
          </Sheet.Dialog>
        </Sheet.Content>
      </Sheet.Backdrop>
    </Sheet>
  );
}

export function SettingsSectionsDemo() {
  const [selected, setSelected] = useState<SelectedDocumentType | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [selectedDocumentLabel, setSelectedDocumentLabel] = useState('');

  const isRowSelected = (categoryId: string, itemId: string) =>
    selected?.categoryId === categoryId && selected?.itemId === itemId;

  const handleSelect = (categoryId: string, itemId: string, documentLabel: string) => {
    setSelected({ categoryId, itemId });
    setSelectedDocumentLabel(documentLabel);
    setIsSheetOpen(true);
  };

  return (
    <>
      <div className="mx-auto w-full max-w-lg p-4 sm:max-w-2xl sm:p-6 lg:max-w-5xl xl:max-w-7xl">
        <div className="grid grid-cols-1 items-start gap-4 sm:gap-6 lg:grid-cols-2 lg:gap-x-6 lg:gap-y-4 xl:grid-cols-3">
          {CATEGORIES.map((category) => (
            <ItemCardGroup
              key={category.id}
              className="h-auto min-w-0 overflow-hidden"
              layout="list"
              variant="default"
            >
              <ItemCardGroup.Header className="text-left">
                <ItemCardGroup.Title className="w-full max-w-full text-left">
                  {category.title}
                </ItemCardGroup.Title>
              </ItemCardGroup.Header>
              {category.items.map((item, itemIndex) => (
                <Fragment key={item.id}>
                  {itemIndex > 0 ? <Separator /> : null}
                  <SettingsRow
                    description={item.description ?? ''}
                    iconColor={category.color}
                    isSelected={isRowSelected(category.id, item.id)}
                    onSelect={() => handleSelect(category.id, item.id, item.label)}
                    title={item.label}
                  />
                </Fragment>
              ))}
            </ItemCardGroup>
          ))}
        </div>
      </div>

      <DocumentCreateSheet
        documentTypeLabel={selectedDocumentLabel}
        isOpen={isSheetOpen}
        onOpenChange={setIsSheetOpen}
      />
    </>
  );
}