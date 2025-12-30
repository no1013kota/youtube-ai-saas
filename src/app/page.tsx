import Link from 'next/link'

export default function HomePage() {
  return (
    <div className="container mx-auto px-4 py-16">
      <div className="max-w-4xl mx-auto text-center">
        <h1 className="text-5xl font-bold text-gray-900 mb-6">
          YouTube Analytics SaaS
        </h1>
        <p className="text-xl text-gray-600 mb-12">
          Comprehensive YouTube channel analytics and competitive research platform
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-2">📊 Dashboard</h3>
            <p className="text-gray-600 mb-4">Browse and analyze YouTube channels with advanced filtering</p>
            <Link href="/dashboard" className="text-blue-600 hover:text-blue-800 font-medium">
              View Dashboard →
            </Link>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-2">⭐ Favorites</h3>
            <p className="text-gray-600 mb-4">Save and track your favorite channels</p>
            <Link href="/favorites" className="text-blue-600 hover:text-blue-800 font-medium">
              My Favorites →
            </Link>
          </div>

          <div className="bg-white rounded-lg shadow-md p-6">
            <h3 className="text-lg font-semibold mb-2">🔐 Sign In</h3>
            <p className="text-gray-600 mb-4">Access Pro features and save preferences</p>
            <Link href="/auth/login" className="text-blue-600 hover:text-blue-800 font-medium">
              Sign In →
            </Link>
          </div>
        </div>

        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
          <h2 className="text-2xl font-bold mb-4">Features</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
            <div>
              <p className="text-sm text-gray-700">✅ Real-time YouTube channel analytics</p>
              <p className="text-sm text-gray-700">✅ Advanced Pro filtering (country, category, hashtags)</p>
              <p className="text-sm text-gray-700">✅ 30-day growth metrics and trends</p>
            </div>
            <div>
              <p className="text-sm text-gray-700">✅ Revenue estimation by category</p>
              <p className="text-sm text-gray-700">✅ Favorites system for tracking channels</p>
              <p className="text-sm text-gray-700">✅ Daily automated data updates</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}