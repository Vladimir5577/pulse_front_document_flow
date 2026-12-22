import { AppealsMetricChart } from '@/features/Analytics/AnalyticsAppeals/AppealsMetricChart';
import { CitizenAppealsRootMetricKey } from '@/types/features/analyticsAppeals';

export default function AnalyticsAppealsVoicemailTotalPage() {
  return <AppealsMetricChart metricKey={CitizenAppealsRootMetricKey.VoicemailTotal} />;
}
