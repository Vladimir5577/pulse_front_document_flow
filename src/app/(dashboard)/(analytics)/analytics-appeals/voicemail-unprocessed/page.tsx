import { AppealsMetricChart } from '@/features/Analytics/AnalyticsAppeals/AppealsMetricChart';
import { CitizenAppealsRootMetricKey } from '@/types/features/analyticsAppeals';

export default function AnalyticsAppealsVoicemailUnprocessedTotalPage() {
  return <AppealsMetricChart metricKey={CitizenAppealsRootMetricKey.VoicemailUnprocessedTotal} />;
}
