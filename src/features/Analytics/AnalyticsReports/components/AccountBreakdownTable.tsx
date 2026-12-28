'use client';

import type {
  AccountReportPreviewAccount,
  AccountReportPreviewSection,
  BulkReportExistingReport,
} from '@/types/features/analyticsReports';

import { formatReportAmount, getExistingMetricValue } from '../utils/reportModalUtils';
import { ReportDiffValue } from './ReportDiffValue';

interface AccountBreakdownTableProps {
  title: string;
  rootMetricKey: string;
  accounts: AccountReportPreviewAccount[];
  section: AccountReportPreviewSection;
  existingReport: BulkReportExistingReport | null;
}

export function AccountBreakdownTable({
  title,
  rootMetricKey,
  accounts,
  section,
  existingReport,
}: AccountBreakdownTableProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-foreground text-xs font-semibold">{title}</div>
      <div className="border-border bg-surface overflow-x-auto rounded-lg border">
        <table className="w-full min-w-[400px] border-collapse text-xs">
          <thead>
            <tr className="border-border border-b text-left">
              <th className="text-muted px-3 py-2 font-semibold">Филиал</th>
              {accounts.map((account) => (
                <th
                  key={account.code}
                  className="text-muted px-3 py-2 text-right font-semibold whitespace-nowrap"
                  title={account.name || undefined}
                >
                  {account.code}
                </th>
              ))}
              <th className="text-muted px-3 py-2 text-right font-semibold whitespace-nowrap">
                Итого
              </th>
            </tr>
          </thead>
          <tbody>
            {section.rows.map((row) => (
              <tr key={row.metricKey} className="border-border/60 border-b">
                <td className="px-3 py-1.5 font-medium">{row.label}</td>
                {accounts.map((account) => {
                  const amount = row.byAccount[account.code] ?? 0;
                  return (
                    <td
                      key={account.code}
                      className={`px-3 py-1.5 text-right tabular-nums whitespace-nowrap ${
                        amount < 0 ? 'text-danger font-medium' : ''
                      }`}
                    >
                      {formatReportAmount(amount)}
                    </td>
                  );
                })}
                <td className="px-3 py-1.5 text-right font-semibold tabular-nums whitespace-nowrap">
                  <ReportDiffValue
                    value={row.total}
                    previousValue={getExistingMetricValue(existingReport, row.metricKey)}
                    format={formatReportAmount}
                    highlightNegative
                  />
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr className="bg-default/20 border-border border-t font-semibold">
              <td className="px-3 py-2">Итого</td>
              {accounts.map((account) => {
                const total = section.accountTotals[account.code] ?? 0;
                return (
                  <td
                    key={account.code}
                    className={`px-3 py-2 text-right tabular-nums whitespace-nowrap ${
                      total < 0 ? 'text-danger' : ''
                    }`}
                  >
                    {formatReportAmount(total)}
                  </td>
                );
              })}
              <td className="px-3 py-2 text-right tabular-nums whitespace-nowrap">
                <ReportDiffValue
                  value={section.grandTotal}
                  previousValue={getExistingMetricValue(existingReport, rootMetricKey)}
                  format={formatReportAmount}
                  highlightNegative
                />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
