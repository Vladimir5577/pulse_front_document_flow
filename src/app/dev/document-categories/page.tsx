/**
 * Изолированный превью-маршрут. Не подключён к навигации.
 * URL: /dev/document-categories
 * Откат: удалить эту папку и src/dev/document-categories-preview/
 */
import { SettingsSectionsDemo } from '@/dev/document-categories-preview/DocumentCategoriesPreview';

export default function DocumentCategoriesPreviewPage() {
  return <SettingsSectionsDemo />;
}
