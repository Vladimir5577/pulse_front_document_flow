import { downloadAuthedFile } from '@/lib/download';
import type { CitizenAppealFile } from '@/types/features/citizenAppeals';

export async function downloadCitizenAppealFile(file: CitizenAppealFile): Promise<void> {
  await downloadAuthedFile(`${file.url}?download=1`, file.originalName);
}
