/** Ключ localStorage с историей текущего чата. */
export const AI_CHAT_STORAGE_KEY = 'ai-chat-messages';

/**
 * Предел сообщений в контексте (вопросы и ответы вместе).
 * Дублируется на сервере (AI_MAX_MESSAGES): браузеру верить нельзя,
 * а токены оплачиваются по факту.
 */
export const MAX_CONTEXT_MESSAGES = 100;

/** За сколько сообщений до предела предупреждать пользователя. */
export const CONTEXT_WARNING_THRESHOLD = 15;

/** Максимальный размер картинки. В base64 она станет на треть толще. */
export const MAX_ATTACHMENT_SIZE = 4 * 1024 * 1024;

/**
 * Предел для текстовых файлов: их содержимое целиком уходит в промпт,
 * поэтому мегабайтный csv — это и переполненный контекст, и лишние деньги.
 */
export const MAX_TEXT_ATTACHMENT_SIZE = 200 * 1024;

/**
 * Предел для PDF. Больше картинки, потому что сканы тяжёлые, но с запасом
 * до AI_MAX_BODY_BYTES на сервере: base64 прибавляет к размеру треть.
 */
export const MAX_PDF_ATTACHMENT_SIZE = 6 * 1024 * 1024;

/**
 * Предел для Word и Excel по размеру самого файла. Он щедрее текстового:
 * внутри zip, и распакованного текста получается заметно меньше — а то, что
 * уедет в запрос, всё равно ограничено MAX_OFFICE_TEXT_LENGTH.
 */
export const MAX_OFFICE_ATTACHMENT_SIZE = 10 * 1024 * 1024;

/** Сколько символов разобранного документа готовы отправить модели. */
export const MAX_OFFICE_TEXT_LENGTH = 120_000;

/** Сколько строк берём с листа Excel: прайс на десять тысяч строк не влезет. */
export const MAX_OFFICE_ROWS_PER_SHEET = 500;
