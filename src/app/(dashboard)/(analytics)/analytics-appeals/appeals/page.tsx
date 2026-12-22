import { AppealsMetricChart } from '@/features/Analytics/AnalyticsAppeals/AppealsMetricChart';
import { CitizenAppealsRootMetricKey } from '@/types/features/analyticsAppeals';

export default function AnalyticsAppealsAppealsTotalPage() {
  return <AppealsMetricChart metricKey={CitizenAppealsRootMetricKey.AppealsTotal} />;
}
