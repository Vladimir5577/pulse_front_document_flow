export const DOCUMENTS_FLOW_API = '/spa/api/documents-flow';

export function documentsFlowUrl(path: string, query?: URLSearchParams): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = `${DOCUMENTS_FLOW_API}${normalizedPath}`;
  if (!query || query.toString() === '') {
    return base;
  }

  return `${base}?${query.toString()}`;
}
