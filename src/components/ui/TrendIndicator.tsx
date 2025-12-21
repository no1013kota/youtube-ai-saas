interface TrendIndicatorProps {
  change: number
  showIcon?: boolean
}

export function TrendIndicator({ change, showIcon = true }: TrendIndicatorProps) {
  const isPositive = change > 0
  const isNeutral = change === 0
  
  const colorClass = isNeutral 
    ? 'text-gray-600' 
    : isPositive 
      ? 'text-green-600' 
      : 'text-red-600'
  
  const sign = isNeutral ? '' : isPositive ? '+' : ''
  
  return (
    <div className={`flex items-center text-sm ${colorClass}`}>
      {showIcon && (
        <span className="mr-1">
          {isNeutral ? '—' : isPositive ? '↗' : '↘'}
        </span>
      )}
      <span>{sign}{change.toFixed(2)}%</span>
      <span className="ml-1 text-gray-500">vs 30d</span>
    </div>
  )
}