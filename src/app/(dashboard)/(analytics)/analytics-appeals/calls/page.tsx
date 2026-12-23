import { AppealsMetricChart } from '@/features/Analytics/AnalyticsAppeals/AppealsMetricChart';
import { CitizenAppealsRootMetricKey } from '@/types/features/analyticsAppeals';

export default function AnalyticsAppealsCallsTotalPage() {
  return <AppealsMetricChart metricKey={CitizenAppealsRootMetricKey.CallsTotal} />;
}
