import Link from 'next/link';
import { Button } from '@heroui/react';

import { HelpCallout, HelpScreenshot, HelpStep, HelpSteps } from '@/features/helpDesk/shared';

import { DOCUMENTS_FLOW_HELP_ASSETS } from '../constants';

export function OutgoingDocumentsTopicContent() {
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h2 className="text-foreground text-xl font-semibold">Исходящие документы</h2>
        <p className="text-muted text-sm leading-relaxed">
          Здесь отображаются документы, которые вы создали. Можно просматривать отправленные
          документы, редактировать черновики, менять получателей и публиковать документ в маршрут.
        </p>
      </header>

      <HelpSteps>
        <HelpStep description="Переход из бокового меню" title="Исходящие">
          <p>
            В боковом меню в группе <strong>Документооборот</strong> выберите{' '}
            <strong>Исходящие документы</strong>. Откроется таблица ваших документов с фильтром по
            названию; клик по строке открывает карточку справа.
          </p>
          <HelpScreenshot
            alt="Список исходящих документов"
            caption="Шаг 1. Список исходящих документов"
            src={`${DOCUMENTS_FLOW_HELP_ASSETS}/outgoing-01-list.png`}
          />
        </HelpStep>

        <HelpStep description="Поиск по названию" title="Поиск">
          <p>
          Введите часть названия в поле <strong>Название</strong> — список обновится автоматически.
          Для перехода между страницами используйте пагинацию внизу таблицы.
          </p>
          <HelpCallout title="Совет">
          Черновики и отправленные документы отображаются в одном списке. Статус виден в колонке
          таблицы и в карточке документа.
          </HelpCallout>
        </HelpStep>

        <HelpStep description="Вкладки и редактирование" title="Карточка">
          <p>
          Выберите строку в таблице — справа откроется карточка с вкладками{' '}
            <strong>Основное</strong>, <strong>Участники</strong> и <strong>Файлы</strong>. Для
          черновиков и неопубликованных документов доступно редактирование полей и участников.
          </p>
          <HelpScreenshot
            alt="Карточка исходящего документа"
            caption="Шаг 3. Карточка исходящего документа с редактированием"
            src={`${DOCUMENTS_FLOW_HELP_ASSETS}/outgoing-02-detail.png`}
          />
        </HelpStep>

        <HelpStep description="Сохранение и публикация" title="Публикация">
          <p>
          На вкладке <strong>Основное</strong> можно изменить название, описание, организацию,
          статус (черновик / новый) и срок выполнения — нажмите <strong>Сохранить</strong>. На вкладке{' '}
            <strong>Участники</strong> — исполнителей и получателей.
          </p>
          <p>
          Кнопка <strong>Опубликовать</strong> в шапке карточки отправляет документ по маршруту
          (если у вас есть права и документ ещё не опубликован).
          </p>
          <HelpCallout title="Важно" variant="warning">
          Для публикации нужен хотя бы один исполнитель или получатель. После публикации документ
          появится у получателей во входящих.
          </HelpCallout>
        </HelpStep>
      </HelpSteps>

      <section className="flex flex-col gap-3">
        <h3 className="text-foreground text-base font-semibold">Частые вопросы</h3>
        <dl className="flex flex-col gap-3 text-sm">
          <div>
            <dt className="text-foreground font-medium">Где мои черновики?</dt>
            <dd className="text-muted mt-1 leading-relaxed">
              Черновики, созданные через «Новый документ», видны в этом списке со статусом «Черновик».
              Незавершённые формы при создании хранятся отдельно в браузере до сохранения.
            </dd>
          </div>
          <div>
            <dt className="text-foreground font-medium">Почему нет кнопки «Опубликовать»?</dt>
            <dd className="text-muted mt-1 leading-relaxed">
              Документ уже опубликован, либо у вас нет прав на публикацию, либо не выполнены условия
              (участники, обязательные поля).
            </dd>
          </div>
        </dl>
      </section>

      <div className="flex flex-wrap gap-2 pt-2">
        <Button render={(props) => <Link {...props} href="/document-out" />} variant="primary">
          Перейти в исходящие
        </Button>
        <Button
          render={(props) => <Link {...props} href="/documents-flow/help?topic=incoming-documents" />}
          variant="outline"
        >
          Входящие документы
        </Button>
      </div>
    </div>
  );
}
