import { describe, expect, it } from 'vitest';

import type { FileGroupFileItem } from './api';
import {
  GROUP_ROOT_KEY,
  buildFolderPathMap,
  buildFolderTree,
  buildGroupTree,
  collectDescendantFolderIds,
  collectFolderKeys,
  dropTargetFolderId,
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
  sortFileGroupFiles,
  sortFileGroupFolders,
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
  });
});
