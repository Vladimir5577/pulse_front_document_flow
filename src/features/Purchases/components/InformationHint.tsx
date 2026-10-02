'use client';

import { CircleInfo } from '@gravity-ui/icons';
import { Popover } from '@heroui/react';
import { useEffect, useRef, useState } from 'react';

export function InformationHint({
  text,
  heading = 'Описание позиции',
}: {
  text: string;
  heading?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const onMove = (event: MouseEvent) => {
      const node = triggerRef.current;
      if (!node) {
        return;
      }
      const box = node.getBoundingClientRect();
      const over =
        event.clientX >= box.left
        && event.clientX <= box.right
        && event.clientY >= box.top
        && event.clientY <= box.bottom;
      if (!over) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousemove', onMove);
    return () => document.removeEventListener('mousemove', onMove);
  }, [isOpen]);

  return (
    <Popover isOpen={isOpen} onOpenChange={setIsOpen}>
      <Popover.Trigger
        ref={triggerRef}
        aria-label={heading}
        className="text-accent ml-1 shrink-0"
        onMouseEnter={() => setIsOpen(true)}
      >
        <CircleInfo className="size-3.5" />
      </Popover.Trigger>
      <Popover.Content
        className="pointer-events-none max-w-sm"
        isNonModal
        placement="top"
        triggerRef={triggerRef}
      >
        <Popover.Dialog>
          <Popover.Heading>{heading}</Popover.Heading>
          <p className="mt-2 whitespace-pre-wrap text-sm">{text}</p>
        </Popover.Dialog>
      </Popover.Content>
    </Popover>
  );
}
