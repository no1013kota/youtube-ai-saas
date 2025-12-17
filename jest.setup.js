import '@testing-library/jest-dom'

// Mock environment variables
process.env.NODE_ENV = 'test'

// Global test setup
beforeAll(() => {
  // Setup any global test configuration here
})

afterEach(() => {
  // Clean up after each test
  jest.clearAllMocks()
})

// Mock console methods for cleaner test output
const originalConsoleError = console.error
const originalConsoleWarn = console.warn

beforeAll(() => {
  console.error = (...args) => {
    if (
      typeof args[0] === 'string' &&
      (args[0].includes('[QuotaTracker]') || 
       args[0].includes('YouTube API'))
    ) {
      return
    }
    originalConsoleError(...args)
  }

  console.warn = (...args) => {
    if (
      typeof args[0] === 'string' &&
      (args[0].includes('[QuotaTracker]') || 
       args[0].includes('YouTube API'))
    ) {
      return
    }
    originalConsoleWarn(...args)
  }
})

afterAll(() => {
  console.error = originalConsoleError
  console.warn = originalConsoleWarn
})