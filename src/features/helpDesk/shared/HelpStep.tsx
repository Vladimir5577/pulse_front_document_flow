import type { ReactNode } from 'react';

type HelpStepProps = {
  children: ReactNode;
  number: number;
  title: string;
};

export function HelpStep({ children, number, title }: HelpStepProps) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="bg-accent/15 text-accent-soft-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums"
        >
          {number}
        </span>
        <h3 className="text-foreground pt-0.5 text-base font-semibold">{title}</h3>
      </div>
      <div className="text-foreground flex flex-col gap-3 pl-10 text-sm leading-relaxed">{children}</div>
    </section>
  );
}
