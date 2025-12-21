'use client'

import { useState } from 'react'

interface UpgradePromptProps {
  feature: string
  description?: string
  onClose?: () => void
}

export function UpgradePrompt({ 
  feature, 
  description = "This feature requires a Pro subscription.",
  onClose 
}: UpgradePromptProps) {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={onClose}>
      <div className="bg-white rounded-lg p-6 max-w-md mx-4" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center mb-4">
          <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center mr-4">
            <LockIcon className="w-6 h-6 text-yellow-600" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-gray-900">Pro Feature</h3>
            <p className="text-sm text-gray-600">{feature}</p>
          </div>
        </div>
        
        <p className="text-gray-700 mb-6">{description}</p>
        
        <div className="flex space-x-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            onClick={() => window.open('/upgrade', '_blank')}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            Upgrade to Pro
          </button>
        </div>
      </div>
    </div>
  )
}

export function ProFeatureLock({ 
  feature, 
  className = "" 
}: { 
  feature: string
  className?: string 
}) {
  const [showPrompt, setShowPrompt] = useState(false)

  return (
    <>
      <button
        onClick={() => setShowPrompt(true)}
        className={`inline-flex items-center text-gray-400 hover:text-gray-600 ${className}`}
        title={`${feature} - Pro feature`}
      >
        <LockIcon className="w-4 h-4" />
      </button>
      
      {showPrompt && (
        <UpgradePrompt
          feature={feature}
          description={`${feature} is available with a Pro subscription. Upgrade now to unlock advanced filtering capabilities.`}
          onClose={() => setShowPrompt(false)}
        />
      )}
    </>
  )
}

function LockIcon({ className }: { className: string }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 1C15.31 1 18 3.69 18 7V10H19C19.55 10 20 10.45 20 11V21C20 21.55 19.55 22 19 22H5C4.45 22 4 21.55 4 21V11C4 10.45 4.45 10 5 10H6V7C6 3.69 8.69 1 12 1ZM16 10V7C16 4.79 14.21 3 12 3S8 4.79 8 7V10H16Z" />
    </svg>
  )
}