import { describe, expect, it } from 'vitest';

import type { FileGroupFileItem, FileGroupSummary } from './api';
import {
  GROUP_ROOT_KEY,
  buildFolderPathMap,
  buildFolderTree,
  buildGroupTree,
  canDropKeysOnFolder,
  canDropKeysOnGroup,
  canGroupUpload,
  collectAncestorFolderIds,
  collectDescendantFolderIds,
  collectFolderKeys,
  dropTargetFolderId,
  eligibleTransferGroups,
  fileActionLabel,
  fileAccessLabel,
  fileExt,
  fileIdFromKey,
  fileKey,
  fileMetaLine,
  fileKind,
  filesLabel,
  filterGroupTree,
  findTreeNode,
  findTreePath,
  folderIdFromKey,
  folderKey,
  foldersLabel,
  readFileGroupContentView,
  readFileGroupSort,
  prepareTransferIds,
  sortFileGroupFiles,
  sortFileGroupFolders,
  sortTransferTargetGroups,
  formatFileSize,
  isEditableFile,
  isExcalidrawFile,
  isImageFile,
  isOfficeFile,
  membersLabel,
} from './fileGroupUtils';

const file = (partial: Partial<FileGroupFileItem>): FileGroupFileItem => ({
  id: 1,
  name: 'docs.docx',
  size: 2048,
  canWrite: false,
  folderId: null,
  authorId: null,
  writers: [],
  previewUrl: null,
  ...partial,
});

const groupSummary = (partial: Partial<FileGroupSummary>): FileGroupSummary => ({
  id: 1,
  name: 'Каталог',
  isOwner: false,
  canUpload: false,
  personal: false,
  memberCount: 1,
  createdAt: '2026-01-01T00:00:00Z',
  owner: { id: 100, fullName: 'Владелец' },
  ...partial,
});

describe('fileGroupUtils', () => {
  it('разбирает расширение и тип файла', () => {
    expect(fileExt('Смета.XLSX')).toBe('xlsx');
    expect(fileExt('без-точки')).toBe('');
    expect(isOfficeFile('a.docx')).toBe(true);
    expect(isOfficeFile('a.pdf')).toBe(true);
    expect(isExcalidrawFile('plan.EXCALIDRAW')).toBe(true);
    expect(isEditableFile('plan.excalidraw')).toBe(true);
    expect(isEditableFile('a.docx')).toBe(true);
    expect(isImageFile('a.PNG')).toBe(true);
    expect(isOfficeFile('a.zip')).toBe(false);
    expect(isEditableFile('a.zip')).toBe(false);
  });

  it('считает размер и действие', () => {
    expect(formatFileSize(900)).toBe('900 Б');
    expect(formatFileSize(4096)).toBe('4 КБ');
    expect(formatFileSize(3 * 1024 * 1024)).toBe('3.0 МБ');
    expect(fileActionLabel(file({ name: 'a.pdf', canWrite: true }))).toBe('Редактировать');
    expect(fileActionLabel(file({ name: 'a.pptx', canWrite: false }))).toBe('Открыть');
    expect(fileActionLabel(file({ name: 'a.excalidraw', canWrite: true }))).toBe('Редактировать');
    expect(fileActionLabel(file({ name: 'a.excalidraw', canWrite: false }))).toBe('Открыть');
    expect(fileAccessLabel(file({ name: 'a.excalidraw', canWrite: true }))).toBe('Можно править');
    expect(fileAccessLabel(file({ name: 'a.excalidraw', canWrite: false }))).toBe('Просмотр');
    expect(fileActionLabel(file({ name: 'a.png' }))).toBe('Просмотреть');
    expect(fileActionLabel(file({ name: 'a.zip' }))).toBe('Скачать');
  });

  it('не дублирует действие в подписи строки', () => {
    expect(fileMetaLine(file({ size: 4096 }))).toBe('4 КБ · только просмотр');
    expect(fileMetaLine(file({ size: 4096, canWrite: true }))).toBe('4 КБ · можно править');
    expect(fileMetaLine(file({ name: 'scheme.excalidraw', size: 2048, canWrite: true }))).toBe(
      '2 КБ · можно править',
    );
    expect(fileMetaLine(file({ name: 'a.zip', size: 10 }))).toBe('10 Б');
    expect(
      fileMetaLine(file({ canWrite: true, writers: [{ id: 7, fullName: 'Иванов И. И.' }] })),
    ).toBe('2 КБ · можно править · пишут: Иванов И. И.');
  });

  it('склоняет счётчики по-русски', () => {
    expect([0, 1, 2, 5, 11, 21, 111].map(membersLabel)).toEqual([
      '0 участников',
      '1 участник',
      '2 участника',
      '5 участников',
      '11 участников',
      '21 участник',
      '111 участников',
    ]);
    expect(foldersLabel(3)).toBe('3 папки');
    expect(filesLabel(1)).toBe('1 файл');
    expect(filesLabel(7)).toBe('7 файлов');
  });

  it('определяет семейство файла для иконки', () => {
    expect(fileKind('Схема.excalidraw')).toBe('diagram');
    expect(fileKind('План.DOCX')).toBe('word');
    expect(fileKind('a.xls')).toBe('excel');
    expect(fileKind('a.pptx')).toBe('slides');
    expect(fileKind('a.pdf')).toBe('pdf');
    expect(fileKind('a.JPG')).toBe('image');
    expect(fileKind('a.zip')).toBe('archive');
    expect(fileKind('a.txt')).toBe('other');
    expect(fileKind('без-расширения')).toBe('other');
  });

  it('строит дерево каталога из плоских списков', () => {
    const tree = buildGroupTree(
      'Каталог',
      [
        { id: 1, name: 'Договоры', parentId: null },
        { id: 2, name: '2026', parentId: 1 },
        { id: 3, name: 'Архив', parentId: 2 },
      ],
      [file({ id: 10, name: 'a.docx', folderId: 2 }), file({ id: 11, name: 'b.pdf', folderId: null })],
    );

    expect(tree.id).toBe(GROUP_ROOT_KEY);
    // папки идут перед файлами, в порядке сервера
    expect(tree.children?.map((node) => node.id)).toEqual([folderKey(1), fileKey(11)]);
    expect(tree.children?.[0].children?.[0].id).toBe(folderKey(2));
    expect(tree.children?.[0].children?.[0].children?.map((node) => node.id)).toEqual([
      folderKey(3),
      fileKey(10),
    ]);
  });

  it('не зацикливается на битом parentId', () => {
    const tree = buildGroupTree(
      'Каталог',
      [
        { id: 1, name: 'A', parentId: 2 },
        { id: 2, name: 'B', parentId: 1 },
      ],
      [],
    );
    // оба узла в цикле, корень пуст — но рендер не вешается
    expect(tree.children).toEqual([]);
  });

  it('фильтрует с сохранением пути до совпадения', () => {
    const tree = buildGroupTree(
      'Каталог',
      [
        { id: 1, name: 'Договоры', parentId: null },
        { id: 2, name: 'Счета', parentId: 1 },
        { id: 3, name: 'Фото', parentId: null },
      ],
      [file({ id: 10, name: 'Счёт-фактура.pdf', folderId: 2 })],
    );

    const filtered = filterGroupTree([tree], 'счёт');
    // корень → Договоры → Счета → файл: промежуточные папки остаются, соседи отсекаются
    expect(filtered[0].children?.map((node) => node.name)).toEqual(['Договоры']);
    expect(filtered[0].children?.[0].children?.map((node) => node.name)).toEqual(['Счета']);

    expect(filterGroupTree([tree], 'нет такого')).toEqual([]);
  });

  it('разбирает ключи узлов и путь до папки', () => {    expect(folderIdFromKey(GROUP_ROOT_KEY)).toBeNull();
    expect(folderIdFromKey(folderKey(7))).toBe(7);
    expect(folderIdFromKey(fileKey(7))).toBeUndefined();
    expect(fileIdFromKey(fileKey(7))).toBe(7);
    expect(fileIdFromKey(GROUP_ROOT_KEY)).toBeUndefined();

    const tree = buildGroupTree(
      'Каталог',
      [
        { id: 1, name: 'A', parentId: null },
        { id: 2, name: 'B', parentId: 1 },
      ],
      [],
    );
    expect(findTreePath(tree, null).map((node) => node.name)).toEqual(['Каталог']);
    expect(findTreePath(tree, 2).map((node) => node.name)).toEqual(['Каталог', 'A', 'B']);
    // папки, которой нет в дереве, — остаёмся на корне
    expect(findTreePath(tree, 99).map((node) => node.name)).toEqual(['Каталог']);
    expect(collectFolderKeys([tree])).toEqual([GROUP_ROOT_KEY, folderKey(1), folderKey(2)]);
  });

  it('принимает сброс только внутрь папки', () => {
    const tree = buildGroupTree(
      'Каталог',
      [{ id: 1, name: 'A', parentId: null }],
      [file({ id: 10, name: 'a.docx' })],
    );
    const folder = findTreeNode(tree, folderKey(1));
    const root = findTreeNode(tree, GROUP_ROOT_KEY);
    const fileNode = findTreeNode(tree, fileKey(10));

    expect(dropTargetFolderId(folder, 'on')).toBe(1);
    expect(dropTargetFolderId(folder, 'before')).toBe(1);
    expect(dropTargetFolderId(root, 'on')).toBeNull();
    // файл в корне: сброс на него — тоже в корень, не «внутрь файла»
    expect(dropTargetFolderId(fileNode, 'on')).toBeNull();
    expect(dropTargetFolderId(undefined, 'on')).toBeUndefined();
  });

  it('сортирует файлы по имени, типу и размеру, папки отдельно', () => {
    const files = [
      file({ id: 1, name: 'б.xlsx', size: 10 }),
      file({ id: 2, name: 'а.pdf', size: 30 }),
      file({ id: 3, name: 'файл 10.docx', size: 20 }),
      file({ id: 4, name: 'файл 2.docx', size: 20 }),
    ];
    expect(sortFileGroupFiles(files, { key: 'name', dir: 'asc' }).map((item) => item.name)).toEqual([
      'а.pdf',
      'б.xlsx',
      'файл 2.docx',
      'файл 10.docx',
    ]);
    expect(sortFileGroupFiles(files, { key: 'type', dir: 'asc' }).map((item) => item.id)).toEqual([
      4, 3, 2, 1,
    ]);
    expect(sortFileGroupFiles(files, { key: 'size', dir: 'desc' }).map((item) => item.id)).toEqual([
      2, 4, 3, 1,
    ]);

    const folders = [
      { id: 1, name: 'Я', parentId: null },
      { id: 2, name: 'А', parentId: null },
    ];
    const counts = new Map([[1, 1], [2, 5]]);
    expect(
      sortFileGroupFolders(folders, { key: 'size', dir: 'desc' }, (id) => counts.get(id) ?? 0).map(
        (item) => item.id,
      ),
    ).toEqual([2, 1]);
    expect(readFileGroupContentView('icons-lg')).toBe('icons-lg');
    expect(readFileGroupContentView('tiles')).toBe('list');
    expect(readFileGroupSort('size:desc')).toEqual({ key: 'size', dir: 'desc' });
    expect(readFileGroupSort('nope')).toEqual({ key: 'name', dir: 'asc' });
  });

  it('скрывает подпись доступа в личном каталоге и строит дерево только из папок', () => {
    expect(
      fileMetaLine(
        file({ size: 4096, canWrite: true, writers: [{ id: 1, fullName: 'Иванов И. И.' }] }),
        false,
      ),
    ).toBe('4 КБ');

    const folders = [
      { id: 1, name: 'Договоры', parentId: null },
      { id: 2, name: '2026', parentId: 1 },
      { id: 3, name: 'Архив', parentId: 2 },
    ];
    const folderTree = buildFolderTree(folders);
    expect(folderTree.map((node) => node.id)).toEqual([folderKey(1)]);
    expect(folderTree[0].children?.[0].id).toBe(folderKey(2));
    expect(folderTree[0].children?.[0].children?.[0].id).toBe(folderKey(3));

    const paths = buildFolderPathMap(folders);
    expect(paths.get(1)).toBe('Договоры');
    expect(paths.get(3)).toBe('Договоры / 2026 / Архив');

    const descendants = collectDescendantFolderIds(folders, 1);
    expect([...descendants].sort((a, b) => a - b)).toEqual([1, 2, 3]);

    expect(collectAncestorFolderIds(folders, 1)).toEqual([]);
    expect(collectAncestorFolderIds(folders, 2)).toEqual([1]);
    expect(collectAncestorFolderIds(folders, 3)).toEqual([2, 1]);
  });

  it('не зацикливается при сборе предков на битом parentId', () => {
    const folders = [
      { id: 1, name: 'A', parentId: 2 },
      { id: 2, name: 'B', parentId: 1 },
    ];
    expect(collectAncestorFolderIds(folders, 1)).toEqual([2]);
  });

  it('определяет право загрузки в каталог (canGroupUpload)', () => {
    expect(canGroupUpload(groupSummary({ id: 1, personal: true, isOwner: false, canUpload: false }))).toBe(true);
    expect(canGroupUpload(groupSummary({ id: 2, personal: false, isOwner: true, canUpload: false }))).toBe(true);
    expect(canGroupUpload(groupSummary({ id: 3, personal: false, isOwner: false, canUpload: true }))).toBe(true);
    expect(canGroupUpload(groupSummary({ id: 4, personal: false, isOwner: false, canUpload: false }))).toBe(false);
    expect(canGroupUpload(groupSummary({ id: 5, personal: undefined, isOwner: false, canUpload: undefined }))).toBe(false);
  });

  it('сортирует каталоги назначения: личный, свои общие, доступные для загрузки, остальные', () => {
    const readOnly = groupSummary({ id: 1, name: 'Только чтение', isOwner: false, canUpload: false });
    const sharedUploadA = groupSummary({ id: 2, name: 'Общий загрузка А', isOwner: false, canUpload: true });
    const ownedA = groupSummary({ id: 3, name: 'Мой общий А', isOwner: true, canUpload: false });
    const sharedUploadB = groupSummary({ id: 4, name: 'Общий загрузка Б', isOwner: false, canUpload: true });
    const personal = groupSummary({ id: 5, name: 'Мои файлы', personal: true, isOwner: true, canUpload: true });
    const ownedB = groupSummary({ id: 6, name: 'Мой общий Б', isOwner: true, canUpload: true });

    const input = [readOnly, sharedUploadA, ownedA, sharedUploadB, personal, ownedB];
    const sorted = sortTransferTargetGroups(input);

    expect(sorted.map((g) => g.id)).toEqual([5, 3, 6, 2, 4, 1]);
    // не мутирует исходный массив и сохраняет порядок внутри каждого уровня
    expect(input.map((g) => g.id)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('фильтрует допустимые каталоги переноса (eligibleTransferGroups)', () => {
    const personal = groupSummary({ id: 10, name: 'Мои файлы', personal: true, isOwner: true, canUpload: true });
    const owned = groupSummary({ id: 20, name: 'Мой каталог', isOwner: true, canUpload: true });
    const uploadable = groupSummary({ id: 30, name: 'Можно грузить', isOwner: false, canUpload: true });
    const readOnly = groupSummary({ id: 40, name: 'Только просмотр', isOwner: false, canUpload: false });
    const readOnlyMissingFlag = groupSummary({ id: 50, name: 'Без флага', isOwner: false, canUpload: undefined });

    const groups = [readOnly, uploadable, owned, readOnlyMissingFlag, personal];

    expect(
      eligibleTransferGroups(groups, { mode: 'copy', hasFolders: false }).map((g) => g.id),
    ).toEqual([10, 20, 30]);
    expect(
      eligibleTransferGroups(groups, { mode: 'move', hasFolders: false }).map((g) => g.id),
    ).toEqual([10, 20, 30]);

    // перенос/копирование папок доступен во все каталоги с правом загрузки (включая «Доступные мне» с canUpload)
    expect(
      eligibleTransferGroups(groups, { mode: 'copy', hasFolders: true }).map((g) => g.id),
    ).toEqual([10, 20, 30]);
    expect(
      eligibleTransferGroups(groups, { mode: 'move', hasFolders: true }).map((g) => g.id),
    ).toEqual([10, 20, 30]);
  });

  it('проверяет возможность сброса ключей на каталог в боковой панели (canDropKeysOnGroup)', () => {
    const personal = groupSummary({ id: 1, personal: true, isOwner: true, canUpload: true });
    const owned = groupSummary({ id: 2, isOwner: true, canUpload: true });
    const uploadable = groupSummary({ id: 3, isOwner: false, canUpload: true });
    const readOnly = groupSummary({ id: 4, isOwner: false, canUpload: false });

    // Сброс в корень текущего каталога зависит только от activeIsOwner
    expect(canDropKeysOnGroup(uploadable, [fileKey(10)], 3, true)).toBe(true);
    expect(canDropKeysOnGroup(uploadable, [fileKey(10)], 3, false)).toBe(false);
    expect(canDropKeysOnGroup(personal, [folderKey(5)], 1, false)).toBe(false);
    expect(canDropKeysOnGroup(personal, [], 1, true)).toBe(true);

    // Межкаталожный сброс только файлов: требуется canGroupUpload
    expect(canDropKeysOnGroup(personal, [fileKey(10)], 2, false)).toBe(true);
    expect(canDropKeysOnGroup(owned, [fileKey(10)], 1, true)).toBe(true);
    expect(canDropKeysOnGroup(uploadable, [fileKey(10)], 1, true)).toBe(true);
    expect(canDropKeysOnGroup(readOnly, [fileKey(10)], 1, true)).toBe(false);

    // Межкаталожный сброс папок (или смешанного выбора папка + файл): требуется canGroupUpload
    expect(canDropKeysOnGroup(personal, [folderKey(5)], 2, true)).toBe(true);
    expect(canDropKeysOnGroup(owned, [folderKey(5), fileKey(10)], 1, true)).toBe(true);
    expect(canDropKeysOnGroup(uploadable, [folderKey(5)], 1, true)).toBe(true);
    expect(canDropKeysOnGroup(uploadable, [fileKey(10), folderKey(5)], 1, true)).toBe(true);
    expect(canDropKeysOnGroup(readOnly, [folderKey(5)], 1, true)).toBe(false);

    // Пустой список ключей: папок нет, поэтому в другой каталог проверяется canGroupUpload
    expect(canDropKeysOnGroup(uploadable, [], 1, true)).toBe(true);
    expect(canDropKeysOnGroup(readOnly, [], 1, true)).toBe(false);
    expect(canDropKeysOnGroup(personal, [], null, false)).toBe(true);
  });

  it('запрещает сброс папки внутрь себя и своих потомков в активном каталоге (canDropKeysOnFolder)', () => {
    const owned = groupSummary({ id: 1, isOwner: true, canUpload: true });
    const otherOwned = groupSummary({ id: 2, isOwner: true, canUpload: true });
    const folders = [
      { id: 10, name: 'Корень', parentId: null },
      { id: 11, name: 'Дочерняя', parentId: 10 },
      { id: 12, name: 'Внучка', parentId: 11 },
      { id: 20, name: 'Соседняя', parentId: null },
    ];

    expect(canDropKeysOnFolder(owned, 10, [folderKey(10)], 1, true, folders)).toBe(false);
    expect(canDropKeysOnFolder(owned, 11, [folderKey(10)], 1, true, folders)).toBe(false);
    expect(canDropKeysOnFolder(owned, 12, [folderKey(10)], 1, true, folders)).toBe(false);
    expect(canDropKeysOnFolder(owned, 20, [folderKey(10)], 1, true, folders)).toBe(true);
    expect(canDropKeysOnFolder(owned, 12, [fileKey(99)], 1, true, folders)).toBe(true);
    // В другой каталог с тем же folderId ограничение по предкам активного каталога не применяется
    expect(canDropKeysOnFolder(otherOwned, 10, [folderKey(10)], 1, true, folders)).toBe(true);
  });

  it('prepareTransferIds: при move внутри каталога дедуплицирует детей до фильтрации no-op и не вытаскивает вложенные элементы из родителя', () => {
    const folders = [
      { id: 101, name: 'Корень-папка', parentId: null },
      { id: 102, name: 'Подпапка', parentId: 101 },
      { id: 103, name: 'Внутри-102', parentId: 102 },
    ];
    const files = [
      file({ id: 201, name: 'nested.docx', folderId: 101 }),
      file({ id: 202, name: 'deep.docx', folderId: 102 }),
    ];

    // Родитель f101 уже в корне (null); выбраны f101 + вложенный d201 (и подпапка f102) -> полный no-op
    expect(
      prepareTransferIds({
        mode: 'move',
        keys: [folderKey(101), fileKey(201)],
        sameGroup: true,
        targetFolderId: null,
        folders,
        files,
      }),
    ).toEqual({ folderIds: [], fileIds: [] });

    expect(
      prepareTransferIds({
        mode: 'move',
        keys: [folderKey(101), folderKey(102), fileKey(202)],
        sameGroup: true,
        targetFolderId: null,
        folders,
        files,
      }),
    ).toEqual({ folderIds: [], fileIds: [] });
  });

  it('prepareTransferIds: в режиме copy сохраняет верхнеуровневые элементы даже в той же папке и убирает вложенных детей', () => {
    const folders = [
      { id: 101, name: 'Папка', parentId: null },
      { id: 102, name: 'Подпапка', parentId: 101 },
    ];
    const files = [
      file({ id: 201, name: 'inside.docx', folderId: 101 }),
      file({ id: 202, name: 'root.docx', folderId: null }),
    ];

    expect(
      prepareTransferIds({
        mode: 'copy',
        keys: [folderKey(101), folderKey(102), fileKey(201), fileKey(202)],
        sameGroup: true,
        targetFolderId: null,
        folders,
        files,
      }),
    ).toEqual({ folderIds: [101], fileIds: [202] });
  });

  it('prepareTransferIds: при смешанном выборе no-op и переносимых элементов возвращает только переносимые верхнего уровня', () => {
    const folders = [
      { id: 101, name: 'Уже в корне', parentId: null },
      { id: 105, name: 'Невыбранный источник', parentId: null },
      { id: 104, name: 'Переносимая папка', parentId: 105 },
    ];
    const files = [
      file({ id: 201, name: 'внутри-101.docx', folderId: 101 }),
      file({ id: 202, name: 'уже-в-корне.docx', folderId: null }),
      file({ id: 203, name: 'из-104.docx', folderId: 104 }),
      file({ id: 204, name: 'из-105.docx', folderId: 105 }),
    ];

    // f101 + d201(в 101) + d202(в корне) = no-op; f104(в 105) + d203(в 104) -> переносится только f104; d204(в 105) -> переносится в корень
    expect(
      prepareTransferIds({
        mode: 'move',
        keys: [
          folderKey(101),
          fileKey(201),
          fileKey(202),
          folderKey(104),
          fileKey(203),
          fileKey(204),
        ],
        sameGroup: true,
        targetFolderId: null,
        folders,
        files,
      }),
    ).toEqual({ folderIds: [104], fileIds: [204] });
  });
});
