import { notFound } from 'next/navigation';

import { DictionaryWorkbench } from '@/features/Weighting/Dictionaries/DictionaryWorkbench';
import { getWeighingDictionary } from '@/features/Weighting/Dictionaries/dictionarySchema';

interface WeighingDictionaryPageProps {
  params: Promise<{ code: string }>;
}

export default async function WeighingDictionaryPage({ params }: WeighingDictionaryPageProps) {
  const { code } = await params;
  const definition = getWeighingDictionary(code);

  if (!definition) {
    notFound();
  }

  return <DictionaryWorkbench definition={definition} />;
}
