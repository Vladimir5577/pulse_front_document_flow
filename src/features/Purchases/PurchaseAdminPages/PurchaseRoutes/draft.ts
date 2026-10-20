import type {
  PurchaseRequestKind,
  PurchaseRouteSavePayload,
  PurchaseRouteStagePayload,
  PurchaseRouteTaskPayload,
  PurchaseRouteTemplate,
  PurchaseStagePurpose,
  PurchaseTaskAssignment,
} from '@/types/features/purchases';

/**
 * Черновик маршрута — то же дерево, что у сервера: этапы, внутри них задачи.
 *
 * Модель повторяет серверную намеренно. Плоская очередь, которая была здесь
 * раньше, читалась легче, но выражала не всё: ресёрч и каждый шаг исполнения
 * получались в единственном экземпляре, а порядок исполнения был зашит. Сервер
 * ни того, ни другого не требует, и упиралась в это именно форма.
 *
 * Порядок этапов — порядок списка; номера позиций считает сервер. Параллельность
 * подписей выражается тем, что задачи лежат в одном этапе.
 */

/** «Не выбрано» — словом, а не пустой строкой: пустой ключ в react-aria falsy. */
export const NOTHING = 'NOTHING';

export interface DraftTask {
  /** Ключ строки: у несохранённой задачи id нет, а React нужен стабильный. */
  key: string;
  /** USER здесь не бывает: людей поимённо вписывают не в регламент, а в заявку. */
  assignmentType: PurchaseTaskAssignment;
  /** Кого ждём, когда задача адресована ролью. */
  roleCode: string | null;
  /** Пул, из которого разбирающий выберет людей. */
  candidateRoleCode: string | null;
  title: string | null;
  requiresFileType: string | null;
  contractReview: string | null;
}

export interface DraftStage {
  key: string;
  purpose: PurchaseStagePurpose;
  title: string | null;
  allowsReject: boolean;
  allowsInStock: boolean;
  allowsExclude: boolean;
  /** Сколько минут этап может быть открыт. Пусто — срока нет. */
  reviewMinutes: number | null;
  tasks: DraftTask[];
}

export interface RouteDraft {
  name: string;
  description: string | null;
  allowedKinds: PurchaseRequestKind[];
  stages: DraftStage[];
}

let lastKey = 0;
const nextKey = (): string => `row-${++lastKey}`;

/** Оплата, поставка и закрытие идут после согласования и отказа не знают. */
export const isExecution = (purpose: PurchaseStagePurpose): boolean =>
  purpose === 'PAYMENT' || purpose === 'DELIVERY';

export const makeTask = (partial: Partial<Omit<DraftTask, 'key'>> = {}): DraftTask => ({
  key: nextKey(),
  assignmentType: 'ROLE',
  roleCode: null,
  candidateRoleCode: null,
  title: null,
  requiresFileType: null,
  contractReview: null,
  ...partial,
});

/**
 * Новый этап приходит с одной задачей: этап без задач сервер не примет, и пустой
 * он всё равно означал бы дырку в маршруте — заявка встала бы и никого не ждала.
 */
export const makeStage = (purpose: PurchaseStagePurpose = 'SIGN_OFF'): DraftStage => ({
  key: nextKey(),
  purpose,
  title: null,
  allowsReject: !isExecution(purpose),
  allowsInStock: false,
  allowsExclude: false,
  reviewMinutes: null,
  tasks: [makeTask()],
});

/**
 * Роль-пул: задачу ей не адресуют, из её носителей разбирающий набирает подписи.
 * Код известен фронту и так — на экране участников он подсвечен той же причиной.
 */
export const CANDIDATE_POOL_ROLE = 'PROFILE_DEPUTY';

/**
 * Собранный этап «людей назовёт разбирающий» — на своём месте, перед исполнением.
 *
 * Готовая заготовка, а не подсказка «сделайте так»: то, за чем в этот редактор
 * приходят чаще всего, складывалось из трёх полей в разных местах — назначение
 * этапа, тип подписи, пул, — и любое из трёх легко было не найти. Порядок тоже
 * не мелочь: встань этап после оплаты, форма отказалась бы сохранять.
 */
export const withDynamicApprovalStage = (
  stages: DraftStage[],
  poolRoleCode: string | null,
): DraftStage[] => {
  const stage: DraftStage = {
    key: nextKey(),
    purpose: 'SIGN_OFF',
    title: null,
    allowsReject: true,
    allowsInStock: false,
    allowsExclude: false,
    reviewMinutes: null,
    tasks: [makeTask({ assignmentType: 'DYNAMIC_USERS', candidateRoleCode: poolRoleCode })],
  };

  const firstExecution = stages.findIndex((existing) => isExecution(existing.purpose));

  return firstExecution === -1
    ? [...stages, stage]
    : [...stages.slice(0, firstExecution), stage, ...stages.slice(firstExecution)];
};

export const toDraft = (template: PurchaseRouteTemplate): RouteDraft => ({
  name: template.name,
  description: template.description,
  allowedKinds: template.allowedKinds,
  stages: template.stages.map((stage) => ({
    key: nextKey(),
    purpose: stage.purpose,
    title: stage.title,
    allowsReject: stage.allowsReject,
    allowsInStock: stage.allowsInStock,
    allowsExclude: stage.allowsExclude,
    reviewMinutes: stage.reviewMinutes ?? null,
    tasks: stage.tasks.map((task) => ({
      key: nextKey(),
      assignmentType: task.assignmentType,
      roleCode: task.roleCode,
      candidateRoleCode: task.candidateRoleCode,
      title: task.title,
      requiresFileType: task.requiresFileType,
      contractReview: task.contractReview,
    })),
  })),
});

/**
 * Задача в теле запроса. Код роли уезжает в то поле, которое читает сервер: у
 * ролевой задачи это адресат, у динамической — пул кандидатов, и путать их
 * нельзя, потому что смысл у них разный.
 */
const taskPayload = (task: DraftTask): PurchaseRouteTaskPayload => {
  const common = {
    title: task.title,
    requiresFileType: task.requiresFileType,
    contractReview: task.contractReview,
  };

  if (task.assignmentType === 'AUTHOR') {
    return { assignmentType: 'AUTHOR', ...common };
  }
  if (task.assignmentType === 'DYNAMIC_USERS') {
    return { assignmentType: 'DYNAMIC_USERS', candidateRoleCode: task.candidateRoleCode, ...common };
  }

  return { assignmentType: 'ROLE', roleCode: task.roleCode, ...common };
};

/** Тело запроса без версии: её подставляет тот, кто знает загруженную заготовку. */
export const toPayload = (draft: RouteDraft): Omit<PurchaseRouteSavePayload, 'version'> => ({
  name: draft.name.trim(),
  // Описание едет всегда: сервер заменяет заготовку целиком, и не присланное
  // описание он затирал — правка любого этапа стирала текст, которого форма
  // даже не показывала.
  description: draft.description !== null && draft.description.trim() !== ''
    ? draft.description.trim()
    : null,
  allowedKinds: draft.allowedKinds,
  stages: draft.stages.map((stage): PurchaseRouteStagePayload => ({
    purpose: stage.purpose,
    title: stage.title,
    allowsReject: stage.allowsReject,
    allowsInStock: stage.allowsInStock,
    allowsExclude: stage.allowsExclude,
    reviewMinutes: stage.reviewMinutes,
    tasks: stage.tasks.map(taskPayload),
  })),
});

/** Переставить элемент списка на строку вверх или вниз. */
export const move = <T>(items: T[], index: number, direction: -1 | 1): T[] => {
  const next = [...items];
  const target = index + direction;
  if (target < 0 || target >= next.length) {
    return items;
  }
  [next[index], next[target]] = [next[target], next[index]];

  return next;
};

/**
 * Маршрут одной строкой — проверка глазами, что вышло то, что задумано.
 *
 * Этап без выбранных адресатов в цепочку не попадает: называть его нечем, а
 * подставленное «не выбрано» читалось бы как настоящий шаг.
 */
export const chainSteps = (draft: RouteDraft, nameOf: (task: DraftTask) => string): string[] =>
  draft.stages
    .map((stage) => {
      if (stage.title !== null && stage.title.trim() !== '') {
        return stage.title.trim();
      }
      const names = stage.tasks.map(nameOf).filter((name) => name !== '');

      return names.join(' и ');
    })
    .filter((step) => step !== '');
