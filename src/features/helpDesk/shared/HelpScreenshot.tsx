import Image from 'next/image';

type HelpScreenshotProps = {
  alt: string;
  caption: string;
  src: string;
};

export function HelpScreenshot({ alt, caption, src }: HelpScreenshotProps) {
  return (
    <figure className="flex flex-col gap-2">
      <div className="border-border overflow-hidden rounded-xl border bg-default/30 shadow-sm">
        <Image
          alt={alt}
          className="h-auto w-full"
          height={900}
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 80vw, 1100px"
          src={src}
          width={1440}
        />
      </div>
      <figcaption className="text-muted text-center text-xs">{caption}</figcaption>
    </figure>
  );
}
