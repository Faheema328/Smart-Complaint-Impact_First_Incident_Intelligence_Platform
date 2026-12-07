import React from 'react';
import { FileText, Clock, CheckCircle2 } from 'lucide-react';
import { MetricCard } from '../common/MetricCard';
import { calculateCitizenMetrics, TrackableReportItem } from '../../utils/citizenTracking';

interface CitizenMetricsStripProps {
  incidents: TrackableReportItem[];
}

export const CitizenMetricsStrip: React.FC<CitizenMetricsStripProps> = ({ incidents = [] }) => {
  const { total, investigating, resolved } = calculateCitizenMetrics(incidents);

  return (
    <div style={{
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
      gap: '1.25rem',
      width: '100%'
    }}>
      <MetricCard
        label="SUBMITTED REPORTS"
        value={total}
        subtext="Total campus reports filed"
        icon={<FileText size={18} />}
        accent="cyan"
      />

      <MetricCard
        label="UNDER INVESTIGATION"
        value={investigating}
        subtext="Active resolution lifecycle"
        icon={<Clock size={18} />}
        accent="violet"
      />

      <MetricCard
        label="RESOLVED"
        value={resolved}
        subtext="Successfully fixed campus issues"
        icon={<CheckCircle2 size={18} />}
        accent="emerald"
      />
    </div>
  );
};

export default CitizenMetricsStrip;
