import type { MetricCardProps } from '@/types/components'
import { ProBadge } from './ProBadge'
import { TrendIndicator } from './TrendIndicator'

export function MetricCard({ 
  label, 
  value, 
  change30d, 
  isProFeature = false,
  className = ''
}: MetricCardProps) {
  return (
    <div className={`bg-white rounded-lg shadow-sm border border-gray-200 p-6 ${className}`}>
      <div className="flex items-start justify-between mb-3">
        <div className="text-sm font-medium text-gray-600">{label}</div>
        {isProFeature && <ProBadge />}
      </div>
      <div className="text-2xl font-bold text-gray-900 mb-2">{value}</div>
      {change30d !== undefined && <TrendIndicator change={change30d} />}
    </div>
  )
}