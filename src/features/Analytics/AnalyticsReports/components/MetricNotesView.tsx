'use client';

import type { AnalyticsMetricNoteNode } from '@/types/features/analyticsReports';

interface MetricNotesViewProps {
  nodes: readonly AnalyticsMetricNoteNode[];
}

export function MetricNotesView({ nodes }: MetricNotesViewProps) {
  const visibleNodes = nodes.filter((node) => {
    const key = (node.key ?? '').trim();
    const value = (node.value ?? '').trim();
    const children = Array.isArray(node.children) ? node.children : [];
    return key !== '' || value !== '' || children.length > 0;
  });

  if (visibleNodes.length === 0) {
    return null;
  }

  return (
    <ul className="list-disc space-y-1 pl-5 text-sm">
      {visibleNodes.map((node, index) => {
        const key = (node.key ?? '').trim();
        const value = (node.value ?? '').trim();
        const children = Array.isArray(node.children) ? node.children : [];

        return (
          <li key={index}>
            {key ? <strong className="font-semibold">{key}</strong> : null}
            {key && value ? <span> — </span> : null}
            {value ? <span>{value}</span> : null}
            {children.length > 0 ? (
              <div className="mt-1">
                <MetricNotesView nodes={children} />
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
