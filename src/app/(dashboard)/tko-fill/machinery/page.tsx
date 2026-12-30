import { redirect } from 'next/navigation';

type SearchParams = Record<string, string | string[] | undefined>;

export default async function TkoFillMachineryPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const next = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (key === 'tab') continue;
    if (typeof value === 'string') {
      next.set(key, value);
    } else if (Array.isArray(value)) {
      for (const item of value) {
        next.append(key, item);
      }
    }
  }

  next.set('tab', 'machinery');
  redirect(`/tko-fill?${next.toString()}`);
}
