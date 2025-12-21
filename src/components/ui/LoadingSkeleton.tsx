/**
 * Loading Skeleton - Loading states and skeleton screens for improved UX
 * Provides skeleton components for various content types during loading
 */

import React from 'react';

// Base skeleton component with animation
export function Skeleton({ 
  className = '',
  width,
  height,
  rounded = false,
  ...props 
}: {
  className?: string;
  width?: string | number;
  height?: string | number;
  rounded?: boolean;
} & React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div 
      className={`animate-pulse bg-gray-200 ${rounded ? 'rounded-full' : 'rounded'} ${className}`}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height
      }}
      {...props}
    />
  );
}

// Channel card skeleton
export function ChannelCardSkeleton() {
  return (
    <div className="bg-white rounded-lg shadow-sm p-6 animate-pulse">
      <div className="flex items-start space-x-4">
        {/* Avatar skeleton */}
        <Skeleton width={48} height={48} rounded className="flex-shrink-0" />
        
        <div className="flex-1 space-y-3">
          {/* Title skeleton */}
          <Skeleton height={16} width="75%" />
          
          {/* Stats skeleton */}
          <div className="flex space-x-4">
            <Skeleton height={12} width={64} />
            <Skeleton height={12} width={80} />
            <Skeleton height={12} width={56} />
          </div>
          
          {/* Description skeleton */}
          <div className="space-y-2">
            <Skeleton height={12} width="100%" />
            <Skeleton height={12} width="85%" />
            <Skeleton height={12} width="60%" />
          </div>

          {/* Tags skeleton */}
          <div className="flex space-x-2">
            <Skeleton height={20} width={60} className="rounded-full" />
            <Skeleton height={20} width={80} className="rounded-full" />
            <Skeleton height={20} width={45} className="rounded-full" />
          </div>
        </div>
        
        {/* Action button skeleton */}
        <Skeleton width={32} height={32} rounded className="flex-shrink-0" />
      </div>
    </div>
  );
}

// Channel grid skeleton
export function ChannelGridSkeleton({ count = 12 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <ChannelCardSkeleton key={i} />
      ))}
    </div>
  );
}

// Channel table row skeleton
export function ChannelTableRowSkeleton() {
  return (
    <tr className="animate-pulse">
      <td className="px-6 py-4">
        <div className="flex items-center">
          <Skeleton width={40} height={40} rounded className="mr-3" />
          <div>
            <Skeleton height={14} width={120} className="mb-1" />
            <Skeleton height={12} width={80} />
          </div>
        </div>
      </td>
      <td className="px-6 py-4">
        <Skeleton height={14} width={32} />
      </td>
      <td className="px-6 py-4">
        <Skeleton height={14} width={48} />
      </td>
      <td className="px-6 py-4">
        <Skeleton height={14} width={64} />
      </td>
      <td className="px-6 py-4">
        <Skeleton height={14} width={56} />
      </td>
      <td className="px-6 py-4">
        <Skeleton width={24} height={24} />
      </td>
    </tr>
  );
}

// Channel table skeleton
export function ChannelTableSkeleton({ rows = 10 }: { rows?: number }) {
  return (
    <div className="bg-white shadow rounded-lg overflow-hidden">
      <table className="min-w-full">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-6 py-3">
              <Skeleton height={16} width={80} />
            </th>
            <th className="px-6 py-3">
              <Skeleton height={16} width={60} />
            </th>
            <th className="px-6 py-3">
              <Skeleton height={16} width={70} />
            </th>
            <th className="px-6 py-3">
              <Skeleton height={16} width={90} />
            </th>
            <th className="px-6 py-3">
              <Skeleton height={16} width={50} />
            </th>
            <th className="px-6 py-3">
              <Skeleton height={16} width={40} />
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-gray-200">
          {Array.from({ length: rows }).map((_, i) => (
            <ChannelTableRowSkeleton key={i} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Video card skeleton
export function VideoCardSkeleton() {
  return (
    <div className="bg-white rounded-lg shadow-sm overflow-hidden animate-pulse">
      {/* Thumbnail skeleton */}
      <Skeleton height={180} className="w-full rounded-t-lg" />
      
      <div className="p-4">
        {/* Title skeleton */}
        <Skeleton height={16} width="90%" className="mb-2" />
        <Skeleton height={16} width="75%" className="mb-3" />
        
        {/* Channel info skeleton */}
        <div className="flex items-center space-x-3 mb-3">
          <Skeleton width={24} height={24} rounded />
          <Skeleton height={12} width={80} />
        </div>
        
        {/* Stats skeleton */}
        <div className="flex space-x-4 text-sm">
          <Skeleton height={12} width={60} />
          <Skeleton height={12} width={80} />
        </div>
      </div>
    </div>
  );
}

// Video grid skeleton
export function VideoGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <VideoCardSkeleton key={i} />
      ))}
    </div>
  );
}

// Channel header skeleton
export function ChannelHeaderSkeleton() {
  return (
    <div className="bg-white shadow-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Banner skeleton */}
        <Skeleton height={200} className="w-full rounded-lg mb-6" />
        
        <div className="pb-8">
          <div className="flex items-start space-x-6">
            {/* Avatar skeleton */}
            <Skeleton width={120} height={120} rounded />
            
            <div className="flex-1 space-y-4">
              {/* Channel name skeleton */}
              <Skeleton height={32} width="60%" />
              
              {/* Handle skeleton */}
              <Skeleton height={16} width="30%" />
              
              {/* Description skeleton */}
              <div className="space-y-2">
                <Skeleton height={14} width="100%" />
                <Skeleton height={14} width="85%" />
                <Skeleton height={14} width="70%" />
              </div>
              
              {/* Stats skeleton */}
              <div className="flex space-x-6">
                <Skeleton height={16} width={80} />
                <Skeleton height={16} width={100} />
                <Skeleton height={16} width={60} />
              </div>
            </div>
            
            {/* Action buttons skeleton */}
            <div className="space-y-3">
              <Skeleton height={36} width={120} />
              <Skeleton height={36} width={100} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Metrics cards skeleton
export function MetricCardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white rounded-lg shadow-sm p-6 animate-pulse">
          <div className="flex items-center justify-between mb-4">
            <Skeleton height={16} width={80} />
            <Skeleton width={24} height={24} />
          </div>
          <Skeleton height={28} width="70%" className="mb-2" />
          <div className="flex items-center">
            <Skeleton height={12} width={60} />
            <Skeleton height={16} width={24} className="ml-2" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Form skeleton
export function FormSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div>
        <Skeleton height={16} width={80} className="mb-2" />
        <Skeleton height={40} width="100%" />
      </div>
      <div>
        <Skeleton height={16} width={100} className="mb-2" />
        <Skeleton height={40} width="100%" />
      </div>
      <div>
        <Skeleton height={16} width={60} className="mb-2" />
        <Skeleton height={120} width="100%" />
      </div>
      <Skeleton height={44} width={120} />
    </div>
  );
}

// Dashboard skeleton
export function DashboardSkeleton() {
  return (
    <div className="space-y-8">
      {/* Header skeleton */}
      <div className="flex justify-between items-center">
        <Skeleton height={32} width={200} />
        <Skeleton height={36} width={120} />
      </div>
      
      {/* Metrics cards skeleton */}
      <MetricCardsSkeleton />
      
      {/* Filters skeleton */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i}>
              <Skeleton height={16} width={60} className="mb-2" />
              <Skeleton height={36} width="100%" />
            </div>
          ))}
        </div>
      </div>
      
      {/* Table skeleton */}
      <ChannelTableSkeleton />
    </div>
  );
}

// Loading spinner component
export function LoadingSpinner({ 
  size = 'md',
  className = '' 
}: {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const sizeClasses = {
    sm: 'h-4 w-4',
    md: 'h-8 w-8',
    lg: 'h-12 w-12'
  };

  return (
    <div className={`animate-spin ${sizeClasses[size]} ${className}`}>
      <svg 
        className="h-full w-full text-indigo-600" 
        xmlns="http://www.w3.org/2000/svg" 
        fill="none" 
        viewBox="0 0 24 24"
      >
        <circle 
          className="opacity-25" 
          cx="12" 
          cy="12" 
          r="10" 
          stroke="currentColor" 
          strokeWidth="4"
        />
        <path 
          className="opacity-75" 
          fill="currentColor" 
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
    </div>
  );
}

// Loading overlay component
export function LoadingOverlay({ 
  isLoading,
  children,
  text = 'Loading...' 
}: {
  isLoading: boolean;
  children: React.ReactNode;
  text?: string;
}) {
  return (
    <div className="relative">
      {children}
      {isLoading && (
        <div className="absolute inset-0 bg-white bg-opacity-75 flex items-center justify-center z-50">
          <div className="text-center">
            <LoadingSpinner size="lg" className="mx-auto mb-4" />
            <p className="text-gray-600">{text}</p>
          </div>
        </div>
      )}
    </div>
  );
}

// Inline loading component
export function InlineLoading({ 
  text = 'Loading...',
  size = 'sm' 
}: {
  text?: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div className="flex items-center space-x-2 text-gray-600">
      <LoadingSpinner size={size} />
      <span className={`${size === 'sm' ? 'text-sm' : 'text-base'}`}>{text}</span>
    </div>
  );
}

export default {
  Skeleton,
  ChannelCardSkeleton,
  ChannelGridSkeleton,
  ChannelTableSkeleton,
  VideoCardSkeleton,
  VideoGridSkeleton,
  ChannelHeaderSkeleton,
  MetricCardsSkeleton,
  FormSkeleton,
  DashboardSkeleton,
  LoadingSpinner,
  LoadingOverlay,
  InlineLoading
};