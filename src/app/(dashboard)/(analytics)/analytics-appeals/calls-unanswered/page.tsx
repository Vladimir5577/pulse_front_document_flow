import { AppealsMetricChart } from '@/features/Analytics/AnalyticsAppeals/AppealsMetricChart';
import { CitizenAppealsRootMetricKey } from '@/types/features/analyticsAppeals';

export default function AnalyticsAppealsCallsUnansweredPage() {
  return <AppealsMetricChart metricKey={CitizenAppealsRootMetricKey.CallsUnansweredTotal} />;
}
