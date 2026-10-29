import { describe, expect, it } from 'vitest';

import type { FileGroupFileItem } from './api';
import {
  fileActionLabel,
  fileExt,
  fileMetaLine,
  filesLabel,
  foldersLabel,
  formatFileSize,
  isImageFile,
  isOfficeFile,
  membersLabel,
} from './fileGroupUtils';

const file = (partial: Partial<FileGroupFileItem>): FileGroupFileItem => ({
  id: 1,
  name: 'docs.docx',
  size: 2048,
  canWrite: false,
  writers: [],
  ...partial,
});

describe('fileGroupUtils', () => {
  it('разбирает расширение и тип файла', () => {
    expect(fileExt('Смета.XLSX')).toBe('xlsx');
    expect(fileExt('без-точки')).toBe('');
    expect(isOfficeFile('a.docx')).toBe(true);
    expect(isOfficeFile('a.pdf')).toBe(true);
    expect(isImageFile('a.PNG')).toBe(true);
    expect(isOfficeFile('a.zip')).toBe(false);
  });

  it('считает размер и действие', () => {
    expect(formatFileSize(900)).toBe('900 Б');
    expect(formatFileSize(4096)).toBe('4 КБ');
    expect(formatFileSize(3 * 1024 * 1024)).toBe('3.0 МБ');
    expect(fileActionLabel(file({ name: 'a.pdf', canWrite: true }))).toBe('Редактировать');
    expect(fileActionLabel(file({ name: 'a.pptx', canWrite: false }))).toBe('Открыть');
    expect(fileActionLabel(file({ name: 'a.png' }))).toBe('Просмотреть');
    expect(fileActionLabel(file({ name: 'a.zip' }))).toBe('Скачать');
  });

  it('не дублирует действие в подписи строки', () => {
    expect(fileMetaLine(file({ size: 4096 }))).toBe('4 КБ · только просмотр');
    expect(fileMetaLine(file({ size: 4096, canWrite: true }))).toBe('4 КБ · можно править');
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
});
