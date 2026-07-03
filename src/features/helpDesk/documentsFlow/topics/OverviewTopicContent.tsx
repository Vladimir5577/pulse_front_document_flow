import Link from 'next/link';
import { Button } from '@heroui/react';

export function OverviewTopicContent() {
  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <h2 className="text-foreground text-xl font-semibold">Обзор документооборота</h2>
        <p className="text-muted text-sm leading-relaxed">
          Раздел «Документооборот» предназначен для создания, отправки и обработки внутренних
          документов организации.
        </p>
      </header>

      <section className="flex flex-col gap-3 text-sm leading-relaxed">
        <h3 className="text-foreground text-base font-semibold">Основные разделы</h3>
        <ul className="text-muted flex list-disc flex-col gap-2 pl-5">
          <li>
            <strong className="text-foreground">Новый документ</strong> — выбор типа и создание
            документа.
          </li>
          <li>
            <strong className="text-foreground">Входящие документы</strong> — документы, назначенные вам
            для обработки.
          </li>
          <li>
            <strong className="text-foreground">Исходящие документы</strong> — созданные вами документы
            и черновики.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-3 text-sm leading-relaxed">
        <h3 className="text-foreground text-base font-semibold">Инструкции по разделам</h3>
        <ul className="text-muted flex list-disc flex-col gap-2 pl-5">
          <li>
            <Link className="text-accent hover:underline" href="/documents-flow/help?topic=create-document">
              Создание нового документа
            </Link>
          </li>
          <li>
            <Link className="text-accent hover:underline" href="/documents-flow/help?topic=incoming-documents">
              Входящие документы
            </Link>
          </li>
          <li>
            <Link className="text-accent hover:underline" href="/documents-flow/help?topic=outgoing-documents">
              Исходящие документы
            </Link>
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-3 text-sm leading-relaxed">
        <h3 className="text-foreground text-base font-semibold">Роли участников</h3>
        <ul className="text-muted flex list-disc flex-col gap-2 pl-5">
          <li>
            <strong className="text-foreground">Отправитель</strong> — создаёт документ и направляет его
            получателям.
          </li>
          <li>
            <strong className="text-foreground">Получатель</strong> — получает документ во входящих и
            меняет свой статус по маршруту.
          </li>
          <li>
            <strong className="text-foreground">Исполнитель</strong> — выполняет задачу по документу,
            если он указан в форме.
          </li>
        </ul>
      </section>

      <div className="flex flex-wrap gap-2">
        <Button
          render={(props) => <Link {...props} href="/documents-flow/help?topic=create-document" />}
          variant="primary"
        >
          Как создать документ
        </Button>
        <Button render={(props) => <Link {...props} href="/documents-flow" />} variant="outline">
          Создать документ
        </Button>
      </div>
    </div>
  );
}
