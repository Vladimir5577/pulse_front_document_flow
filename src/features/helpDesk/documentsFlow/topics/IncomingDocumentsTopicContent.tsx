import Link from 'next/link';
import { Button } from '@heroui/react';

import { HelpCallout, HelpScreenshot, HelpStep, HelpSteps } from '@/features/helpDesk/shared';

import { DOCUMENTS_FLOW_HELP_ASSETS } from '../constants';

export function IncomingDocumentsTopicContent() {
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h2 className="text-foreground text-xl font-semibold">Входящие документы</h2>
        <p className="text-muted text-sm leading-relaxed">
          Раздел показывает документы, назначенные вам как получателю. Здесь можно найти нужный
          документ, открыть карточку и изменить свой статус по маршруту обработки.
        </p>
      </header>

      <HelpSteps>
        <HelpStep description="Переход из бокового меню" title="Входящие">
          <p>
            В боковом меню в группе <strong>Документооборот</strong> выберите пункт{' '}
            <strong>Входящие документы</strong>. Откроется список с таблицей слева и панелью
            фильтров над ней — название, создатель и дата создания (см. скриншот).
          </p>
          <HelpScreenshot
            alt="Список входящих документов"
            caption="Шаг 1. Список входящих документов с фильтрами"
            src={`${DOCUMENTS_FLOW_HELP_ASSETS}/incoming-01-list.png`}
          />
        </HelpStep>

        <HelpStep description="Фильтры и таблица" title="Поиск">
          <p>
          Используйте поля над таблицей, чтобы сузить список. Фильтрация применяется автоматически
          при вводе.
          </p>
          <div className="border-border overflow-hidden rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead className="bg-default/40">
                <tr>
                  <th className="text-muted px-4 py-2 font-medium">Фильтр</th>
                  <th className="text-muted px-4 py-2 font-medium">Назначение</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                <tr>
                  <td className="px-4 py-2 font-medium">Название</td>
                  <td className="text-muted px-4 py-2">Поиск по названию документа</td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-medium">Создатель (ФИО)</td>
                  <td className="text-muted px-4 py-2">Кто создал документ</td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-medium">Дата создания</td>
                  <td className="text-muted px-4 py-2">Диапазон дат создания документа</td>
                </tr>
              </tbody>
            </table>
          </div>
          <HelpCallout title="Совет">
          На узком экране часть колонок таблицы скрывается — основные поля остаются видимыми. Выберите
          строку, чтобы открыть карточку справа.
          </HelpCallout>
        </HelpStep>

        <HelpStep description="Вкладки и детали" title="Карточка">
          <p>
          Кликните по строке в таблице — справа откроется панель с деталями. В шапке отображаются
          название, статус документа и ваш статус как получателя. Вкладки:{' '}
            <strong>Основное</strong>, <strong>Участники</strong>, <strong>Файлы</strong>.
          </p>
          <HelpScreenshot
            alt="Карточка входящего документа"
            caption="Шаг 3. Карточка документа: вкладки и основная информация"
            src={`${DOCUMENTS_FLOW_HELP_ASSETS}/incoming-02-detail.png`}
          />
        </HelpStep>

        <HelpStep description="Ваш статус по маршруту" title="Статус">
          <p>
          Если вам доступно изменение статуса, на вкладке «Основное» появится блок{' '}
            <strong>Изменить ваш статус</strong>. Выберите нужное значение — статус сохранится сразу
          после выбора.
          </p>
          <HelpCallout title="Важно" variant="warning">
          Доступные статусы зависят от типа документа и текущего этапа маршрута. Если блок не
          отображается, изменение статуса для вас недоступно.
          </HelpCallout>
        </HelpStep>
      </HelpSteps>

      <section className="flex flex-col gap-3">
        <h3 className="text-foreground text-base font-semibold">Дополнительно</h3>
        <ul className="text-muted flex list-disc flex-col gap-2 pl-5 text-sm leading-relaxed">
          <li>
            Вкладка <strong>Участники</strong> — исполнители и получатели документа, ссылка на историю
            изменений.
          </li>
          <li>
            Вкладка <strong>Файлы</strong> — вложения и комментарии к документу.
          </li>
          <li>
            Адрес страницы сохраняет выбранный документ: можно поделиться ссылкой с параметром{' '}
            <code className="text-foreground">?doc=…</code>.
          </li>
        </ul>
      </section>

      <div className="flex flex-wrap gap-2 pt-2">
        <Button render={(props) => <Link {...props} href="/document-in" />} variant="primary">
          Перейти во входящие
        </Button>
        <Button
          render={(props) => <Link {...props} href="/documents-flow/help?topic=create-document" />}
          variant="outline"
        >
          Как создать документ
        </Button>
      </div>
    </div>
  );
}
