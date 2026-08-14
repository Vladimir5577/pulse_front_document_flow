import type { CatalogCategoryId, CatalogProduct, CatalogSectionId } from './catalog';

const SECTION_PHOTO: Partial<Record<CatalogSectionId, string>> = {
  water: '/purchases/water-section.png',
};

const PRODUCT_PHOTO: Partial<Record<string, string>> = {
  'water-20l': '/purchases/water-20l.png',
  'water-pump': '/purchases/water-pump.png',
  'water-empty': '/purchases/water-empty.png',
};

const FILL: Record<CatalogCategoryId, string> = {
  paper: '#e8eef7',
  writing: '#d7e8f8',
  fastening: '#ece4d8',
  folders: '#dceee4',
  glue: '#f3e4d6',
  notes: '#f7edc8',
  tools: '#e4e4ea',
  water: '#d4eaf4',
};

export function ProductArt({ product }: { product: CatalogProduct }) {
  const photo = PRODUCT_PHOTO[product.id];
  if (photo) {
    return <img src={photo} alt="" className="h-full w-full object-cover" />;
  }

  const { categoryId, name } = product;

  return (
    <svg viewBox="0 0 160 120" className="h-full w-full" aria-hidden>
      <rect width="160" height="120" fill={FILL[categoryId]} />
      {categoryId === 'paper' ? (
        <>
          <rect x="44" y="18" width="72" height="84" rx="2" fill="#fff" stroke="#c5d0e0" />
          <rect x="44" y="18" width="72" height="14" fill="#3b6fb6" />
          <rect x="54" y="44" width="52" height="4" fill="#d0d7e2" />
          <rect x="54" y="54" width="40" height="4" fill="#d0d7e2" />
        </>
      ) : null}
      {categoryId === 'writing' ? (
        <>
          <rect x="74" y="16" width="12" height="78" rx="3" fill="#1d4f91" />
          <polygon points="74,94 86,94 80,110" fill="#c9a227" />
          <rect x="48" y="36" width="18" height="48" rx="2" fill="#f4c430" />
        </>
      ) : null}
      {categoryId === 'fastening' ? (
        <>
          <ellipse cx="80" cy="58" rx="28" ry="18" fill="none" stroke="#8a8f98" strokeWidth="6" />
          <rect x="96" y="36" width="22" height="14" rx="2" fill="#5b6570" />
        </>
      ) : null}
      {categoryId === 'folders' ? (
        <>
          <path d="M36 38 h40 l8 8 h40 v56 h-88 z" fill="#3f8f6b" />
          <rect x="44" y="54" width="72" height="40" fill="#fff" opacity="0.35" />
        </>
      ) : null}
      {categoryId === 'glue' ? (
        <>
          <rect x="68" y="28" width="24" height="64" rx="4" fill="#e07a2f" />
          <rect x="72" y="20" width="16" height="14" rx="2" fill="#f2c089" />
        </>
      ) : null}
      {categoryId === 'notes' ? (
        <>
          <rect x="50" y="28" width="60" height="60" rx="2" fill="#ffe566" />
          <rect x="58" y="42" width="44" height="4" fill="#e0c84a" />
          <rect x="58" y="52" width="36" height="4" fill="#e0c84a" />
        </>
      ) : null}
      {categoryId === 'tools' ? (
        <>
          <circle cx="80" cy="58" r="28" fill="#fff" stroke="#9aa0aa" />
          <line x1="80" y1="58" x2="80" y2="38" stroke="#333" strokeWidth="3" />
          <line x1="80" y1="58" x2="98" y2="58" stroke="#c45c26" strokeWidth="2" />
        </>
      ) : null}
      <title>{name}</title>
    </svg>
  );
}

export function SectionArt({ sectionId }: { sectionId: CatalogSectionId }) {
  const photo = SECTION_PHOTO[sectionId];
  if (photo) {
    return <img src={photo} alt="" className="h-full w-full object-cover" />;
  }

  return (
    <svg viewBox="0 0 320 200" className="h-full w-full" aria-hidden>
      <rect width="320" height="200" fill="#e8eef7" />
      <rect x="48" y="36" width="88" height="112" rx="3" fill="#fff" stroke="#c5d0e0" />
      <rect x="48" y="36" width="88" height="18" fill="#3b6fb6" />
      <rect x="62" y="72" width="60" height="5" fill="#d0d7e2" />
      <rect x="62" y="86" width="48" height="5" fill="#d0d7e2" />
      <rect x="188" y="32" width="16" height="108" rx="4" fill="#1d4f91" />
      <polygon points="188,140 204,140 196,164" fill="#c9a227" />
      <rect x="216" y="56" width="22" height="72" rx="3" fill="#f4c430" />
      <path d="M250 70 h36 l6 6 h20 v70 h-62 z" fill="#3f8f6b" />
    </svg>
  );
}
