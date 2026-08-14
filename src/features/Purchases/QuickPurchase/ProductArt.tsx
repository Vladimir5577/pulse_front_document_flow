import type { CatalogProduct, CatalogSectionId } from './catalog';

export function ProductArt({ product }: { product: CatalogProduct }) {
  return <img src={`/purchases/${product.id}.png`} alt="" className="h-full w-full object-contain" />;
}

export function SectionArt({ sectionId }: { sectionId: CatalogSectionId }) {
  return <img src={`/purchases/${sectionId}-section.png`} alt="" className="h-full w-full object-cover" />;
}
