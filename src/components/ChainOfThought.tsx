'use client';

import { Disclosure } from '@heroui/react';
import type { ReactNode } from 'react';

interface ChainOfThoughtProps {
  children: ReactNode;
  isExpanded?: boolean;
  onExpandedChange?: (isExpanded: boolean) => void;
  className?: string;
}

// Локальная визуальная реализация компонента HeroUI Pro "Chain Of Thought"
// (в установленной версии @heroui-pro/react beta.3 он отсутствует).
// Построен на OSS-компоненте Disclosure и повторяет разметку .chain-of-thought.
function ChainOfThoughtRoot({ children, isExpanded, onExpandedChange, className }: ChainOfThoughtProps) {
  return (
    <Disclosure
      className={`chain-of-thought w-full${className ? ` ${className}` : ''}`}
      isExpanded={isExpanded}
      onExpandedChange={onExpandedChange}
    >
      {children}
    </Disclosure>
  );
}

function ChainOfThoughtTrigger({ children }: { children: ReactNode }) {
  return (
    <Disclosure.Heading>
      <Disclosure.Trigger className="chain-of-thought__trigger text-muted border-default-200 hover:bg-default-100 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors">
        {children}
        <Disclosure.Indicator />
      </Disclosure.Trigger>
    </Disclosure.Heading>
  );
}

function ChainOfThoughtContent({ children }: { children: ReactNode }) {
  return (
    <Disclosure.Content>
      <Disclosure.Body className="chain-of-thought__content pt-3">{children}</Disclosure.Body>
    </Disclosure.Content>
  );
}

function ChainOfThoughtSteps({ children }: { children: ReactNode }) {
  return (
    <div className="chain-of-thought__steps border-default-200 ml-1.5 flex flex-col gap-3 border-l pl-4">
      {children}
    </div>
  );
}

function ChainOfThoughtStep({ label, children }: { label?: ReactNode; children: ReactNode }) {
  return (
    <div className="chain-of-thought__step relative">
      <span className="bg-default-300 ring-surface absolute top-1 -left-[21px] size-2 rounded-full ring-2" />
      {label ? (
        <div className="chain-of-thought__step-label text-muted mb-0.5 text-xs font-medium">{label}</div>
      ) : null}
      <div className="chain-of-thought__step-content text-sm">{children}</div>
    </div>
  );
}

export const ChainOfThought = Object.assign(ChainOfThoughtRoot, {
  Trigger: ChainOfThoughtTrigger,
  Content: ChainOfThoughtContent,
  Steps: ChainOfThoughtSteps,
  Step: ChainOfThoughtStep,
});
