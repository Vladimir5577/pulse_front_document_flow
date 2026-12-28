import { useCallback, useState } from 'react';

import type { AnalyticsMetricNoteNode } from '@/types/features/analyticsReports';

import { cloneNotesTree, createEmptyNoteNode } from '../utils/notesTree';

export function useReportFormState(canEdit: boolean) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, AnalyticsMetricNoteNode[]>>({});
  const [expandedNoteIds, setExpandedNoteIds] = useState<Record<string, boolean>>({});

  const resetForm = useCallback(
    (
      initialValues: Record<string, string> = {},
      initialNotes: Record<string, AnalyticsMetricNoteNode[]> = {},
    ) => {
      setValues({ ...initialValues });
      const clonedNotes: Record<string, AnalyticsMetricNoteNode[]> = {};
      const initiallyExpanded: Record<string, boolean> = {};
      for (const [vmId, tree] of Object.entries(initialNotes)) {
        const cloned = cloneNotesTree(tree);
        clonedNotes[vmId] = cloned;
        if (cloned.length > 0) {
          initiallyExpanded[vmId] = true;
        }
      }
      setNotes(clonedNotes);
      setExpandedNoteIds(initiallyExpanded);
    },
    [],
  );

  const handleValueChange = useCallback((vmId: string, nextValue: string) => {
    setValues((prev) => ({ ...prev, [vmId]: nextValue }));
  }, []);

  const handleNotesChange = useCallback((vmId: string, nextNodes: AnalyticsMetricNoteNode[]) => {
    setNotes((prev) => ({ ...prev, [vmId]: nextNodes }));
  }, []);

  const handleToggleNotes = useCallback(
    (vmId: string) => {
      const willOpen = !expandedNoteIds[vmId];
      setExpandedNoteIds((prev) => ({ ...prev, [vmId]: willOpen }));
      if (willOpen && canEdit) {
        setNotes((prev) =>
          (prev[vmId]?.length ?? 0) > 0 ? prev : { ...prev, [vmId]: [createEmptyNoteNode()] },
        );
      }
    },
    [canEdit, expandedNoteIds],
  );

  return {
    values,
    notes,
    expandedNoteIds,
    resetForm,
    handleValueChange,
    handleNotesChange,
    handleToggleNotes,
  };
}
