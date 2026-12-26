'use client';

import { ArrowShapeTurnUpRight, Plus, Xmark } from '@gravity-ui/icons';
import { Button, Input } from '@heroui/react';

import { ButtonIcon } from '@/components/ButtonIcon';
import type { AnalyticsMetricNoteNode } from '@/types/features/analyticsReports';

import { createEmptyNoteNode, NOTES_FIELD_MAX_LEN, NOTES_MAX_DEPTH } from '../utils/notesTree';

interface MetricNotesEditorProps {
  nodes: AnalyticsMetricNoteNode[];
  onChange: (next: AnalyticsMetricNoteNode[]) => void;
  readOnly?: boolean;
  depth?: number;
}

export function MetricNotesEditor({
  nodes,
  onChange,
  readOnly = false,
  depth = 0,
}: MetricNotesEditorProps) {
  const updateNode = (index: number, patch: Partial<AnalyticsMetricNoteNode>) => {
    onChange(nodes.map((node, i) => (i === index ? { ...node, ...patch } : node)));
  };

  return (
    <div className={depth === 0 ? 'flex flex-col gap-2 py-1' : 'flex flex-col gap-2'}>
      {nodes.length === 0 && depth === 0 ? (
        <p className="text-muted py-1 text-xs">Нет пунктов.</p>
      ) : null}

      {nodes.map((node, index) => (
        <div key={index} className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <Input
              aria-label="Ключ"
              variant="secondary"
              className="min-w-[140px] flex-1"
              maxLength={NOTES_FIELD_MAX_LEN}
              placeholder="Ключ"
              value={node.key}
              disabled={readOnly}
              onChange={(event) => updateNode(index, { key: event.target.value })}
            />
            <Input
              aria-label="Значение"
              variant="secondary"
              className="min-w-[140px] flex-1"
              maxLength={NOTES_FIELD_MAX_LEN}
              placeholder="Значение"
              value={node.value}
              disabled={readOnly}
              onChange={(event) => updateNode(index, { value: event.target.value })}
            />

            {!readOnly ? (
              <div className="flex shrink-0 items-center gap-1">
                {depth + 1 < NOTES_MAX_DEPTH ? (
                  <ButtonIcon
                    label="Добавить вложенный"
                    size="sm"
                    variant="secondary"
                    onPress={() =>
                      updateNode(index, { children: [...node.children, createEmptyNoteNode()] })
                    }
                  >
                    <ArrowShapeTurnUpRight className="size-3.5" />
                  </ButtonIcon>
                ) : null}
                <ButtonIcon
                  label="Удалить"
                  size="sm"
                  variant="tertiary"
                  className="text-danger"
                  onPress={() => onChange(nodes.filter((_, i) => i !== index))}
                >
                  <Xmark className="size-3.5" />
                </ButtonIcon>
              </div>
            ) : null}
          </div>

          {node.children.length > 0 ? (
            <div className="border-border ml-5 border-l-2 pl-3">
              <MetricNotesEditor
                nodes={node.children}
                depth={depth + 1}
                readOnly={readOnly}
                onChange={(nextChildren) => updateNode(index, { children: nextChildren })}
              />
            </div>
          ) : null}
        </div>
      ))}

      {!readOnly && (depth === 0 || nodes.length > 0) ? (
        <div>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onPress={() => onChange([...nodes, createEmptyNoteNode()])}
          >
            <Plus className="size-3.5" />
            Добавить пункт
          </Button>
        </div>
      ) : null}
    </div>
  );
}
