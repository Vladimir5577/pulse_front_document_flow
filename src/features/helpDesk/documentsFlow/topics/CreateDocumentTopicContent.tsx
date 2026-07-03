import Link from 'next/link';
import { Button } from '@heroui/react';

import { HelpCallout, HelpScreenshot, HelpStep, HelpSteps } from '@/features/helpDesk/shared';

import { DOCUMENTS_FLOW_HELP_ASSETS } from '../constants';

export function CreateDocumentTopicContent() {
  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h2 className="text-foreground text-xl font-semibold">Создание нового документа</h2>
        <p className="text-muted text-sm leading-relaxed">
          Новый документ создаётся в два этапа: выбор типа и заполнение формы. Документ можно сразу
          отправить по маршруту или сохранить как черновик.
        </p>
      </header>

      <HelpSteps>
        <HelpStep description="Выбор типа документа" title="Тип">
          <p>
            В боковом меню в группе <strong>Документооборот</strong> нажмите кнопку{' '}
            <strong>+</strong> рядом с названием группы или перейдите в раздел напрямую. Откроется
            список типов документов, сгруппированных по категориям. Значок{' '}
            <strong>?</strong> в заголовке группы ведёт в эту справку.
          </p>
          <HelpScreenshot
            alt="Страница выбора типа документа"
            caption="Шаг 1. Выбор типа документа на странице «Новый документ»"
            src={`${DOCUMENTS_FLOW_HELP_ASSETS}/create-01-types.png`}
          />
          <HelpCallout title="Совет">
          Если у типа отображается метка «Черновик», у вас уже есть незавершённая форма этого типа —
          можно продолжить с того места, где остановились.
          </HelpCallout>
        </HelpStep>

        <HelpStep description="Название, описание, срок" title="Основное">
          <p>
          Нажмите на нужный тип — справа откроется форма создания. Заполните название (обязательно),
          описание, при необходимости укажите организацию отправителя и срок выполнения.
          </p>
          <HelpScreenshot
            alt="Форма создания документа"
            caption="Шаг 2. Форма создания документа с основными полями"
            src={`${DOCUMENTS_FLOW_HELP_ASSETS}/create-02-form.png`}
          />
          <div className="border-border overflow-hidden rounded-xl border">
            <table className="w-full text-left text-sm">
              <thead className="bg-default/40">
                <tr>
                  <th className="text-muted px-4 py-2 font-medium">Поле</th>
                  <th className="text-muted px-4 py-2 font-medium">Обязательно</th>
                  <th className="text-muted px-4 py-2 font-medium">Пояснение</th>
                </tr>
              </thead>
              <tbody className="divide-border divide-y">
                <tr>
                  <td className="px-4 py-2 font-medium">Название документа</td>
                  <td className="px-4 py-2">Да</td>
                  <td className="text-muted px-4 py-2">Отображается в списках входящих и исходящих</td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-medium">Описание</td>
                  <td className="px-4 py-2">Нет</td>
                  <td className="text-muted px-4 py-2">Подробности и контекст по документу</td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-medium">Организация отправителя</td>
                  <td className="px-4 py-2">Зависит от роли</td>
                  <td className="text-muted px-4 py-2">
                  Для администратора — выбор из списка; для остальных подставляется автоматически
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-medium">Срок выполнения</td>
                  <td className="px-4 py-2">Нет</td>
                  <td className="text-muted px-4 py-2">Дата, к которой документ должен быть обработан</td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-medium">Вложения</td>
                  <td className="px-4 py-2">Нет</td>
                  <td className="text-muted px-4 py-2">Файлы, прикрепляемые к документу</td>
                </tr>
              </tbody>
            </table>
          </div>
        </HelpStep>

        <HelpStep description="Исполнители и получатели" title="Участники">
          <p>
          Разверните блоки «Пользователи исполнители» и «Пользователи получатели». Выберите
          подразделение в дереве организаций и отметьте сотрудников. Поиск по фамилии работает по
          всем пользователям (от 2 символов).
          </p>
          <HelpScreenshot
            alt="Выбор получателей документа"
            caption="Шаг 3. Выбор получателей по дереву организаций"
            src={`${DOCUMENTS_FLOW_HELP_ASSETS}/create-03-recipients.png`}
          />
          <HelpCallout title="Важно" variant="warning">
          Для отправки документа нужен хотя бы один получатель. Исполнители указываются, если по
          документу предполагается выполнение задачи.
          </HelpCallout>
        </HelpStep>

        <HelpStep description="Черновик или маршрут" title="Отправка">
          <p>
          Внизу формы доступны два основных действия. <strong>Сохранить как черновик</strong> — документ
          не уходит получателям и виден только вам в исходящих.{' '}
            <strong>Создать и отправить</strong> — документ сразу попадает в маршрут обработки;
          получатели увидят его во входящих.
          </p>
          <p>
          После успешного создания вы перейдёте на карточку документа в исходящих, где можно проверить
          статус, участников и вложения.
          </p>
        </HelpStep>
      </HelpSteps>

      <section className="flex flex-col gap-3">
        <h3 className="text-foreground text-base font-semibold">Частые вопросы</h3>
        <dl className="flex flex-col gap-3 text-sm">
          <div>
            <dt className="text-foreground font-medium">Чем черновик отличается от отправленного документа?</dt>
            <dd className="text-muted mt-1 leading-relaxed">
              Черновик — личная заготовка. Отправленный документ видят получатели и он идёт по процессу
              согласования.
            </dd>
          </div>
          <div>
            <dt className="text-foreground font-medium">Что если не загрузились вложения?</dt>
            <dd className="text-muted mt-1 leading-relaxed">
              Документ может быть создан, но файлы не прикрепятся — появится предупреждение. Откройте
              карточку документа и загрузите файлы повторно.
            </dd>
          </div>
          <div>
            <dt className="text-foreground font-medium">Закрыл форму случайно — данные пропали?</dt>
            <dd className="text-muted mt-1 leading-relaxed">
              Незавершённая форма сохраняется как черновик в браузере для выбранного типа документа.
            </dd>
          </div>
        </dl>
      </section>

      <div className="flex flex-wrap gap-2 pt-2">
        <Button render={(props) => <Link {...props} href="/documents-flow" />} variant="primary">
          Перейти к созданию документа
        </Button>
        <Button render={(props) => <Link {...props} href="/document-in" />} variant="outline">
          Входящие документы
        </Button>
        <Button render={(props) => <Link {...props} href="/document-out" />} variant="outline">
          Исходящие документы
        </Button>
      </div>
    </div>
  );
}
