import type { CatalogProduct, CatalogSectionId } from './catalog';

const ART_MOTION =
  'h-full w-full transition-transform duration-500 ease-out motion-reduce:transition-none group-hover:scale-[1.06]';

export function ProductArt({ product }: { product: CatalogProduct }) {
  return <img src={`/purchases/${product.id}.png`} alt="" className={`${ART_MOTION} object-contain`} />;
}

export function SectionArt({ sectionId }: { sectionId: CatalogSectionId }) {
  return <img src={`/purchases/${sectionId}-section.png`} alt="" className={`${ART_MOTION} object-cover`} />;
}
