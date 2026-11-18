import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react'
import { ApiError } from '../services/apiClient'
import {
  getSession,
  login as loginRequest,
  logout as logoutRequest,
  register as registerRequest,
  type AuthSession,
  type RegisterPayload,
} from '../services/authService'

interface AuthContextValue {
  session: AuthSession | null
  isLoading: boolean
  isSubmitting: boolean
  error: string
  login: (email: string, password: string) => Promise<boolean>
  register: (payload: RegisterPayload) => Promise<boolean>
  logout: () => Promise<void>
  clearError: () => void
  refreshSession: () => Promise<AuthSession | null>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    getSession(controller.signal)
      .then(setSession)
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') {
          return
        }
        setSession(null)
        if (requestError instanceof ApiError && requestError.status === 401) {
          return
        }
        setError(
          requestError instanceof ApiError
            ? requestError.message
            : 'Unable to restore your TaskFlow session.',
        )
      })
      .finally(() => setIsLoading(false))

    return () => controller.abort()
  }, [])

  const refreshSession = useCallback(async () => {
    setError('')
    try {
      const currentSession = await getSession()
      setSession(currentSession)
      return currentSession
    } catch (requestError) {
      setSession(null)
      if (requestError instanceof ApiError && requestError.status === 401) {
        return null
      }
      setError(getAuthError(requestError))
      return null
    }
  }, [])

  const login = async (email: string, password: string) => {
    if (isSubmitting) return false
    setIsSubmitting(true)
    setError('')

    try {
      await loginRequest(email, password)
      const currentSession = await refreshSession()
      if (!currentSession) {
        setError('Sign-in could not be confirmed. Check your credentials and try again.')
        return false
      }
      return true
    } catch (requestError) {
      setSession(null)
      setError(getAuthError(requestError))
      return false
    } finally {
      setIsSubmitting(false)
    }
  }

  const register = async (payload: RegisterPayload) => {
    if (isSubmitting) return false
    setIsSubmitting(true)
    setError('')

    try {
      await registerRequest(payload)
      return true
    } catch (requestError) {
      setError(getAuthError(requestError))
      return false
    } finally {
      setIsSubmitting(false)
    }
  }

  const logout = async () => {
    if (isSubmitting) return
    setIsSubmitting(true)
    setError('')

    try {
      await logoutRequest()
      setSession(null)
    } catch (requestError) {
      if (requestError instanceof ApiError && requestError.status === 401) {
        setSession(null)
        return
      }
      setError(getAuthError(requestError))
    } finally {
      setIsSubmitting(false)
    }
  }

  const value = {
    session,
    isLoading,
    isSubmitting,
    error,
    login,
    register,
    logout,
    clearError: () => setError(''),
    refreshSession,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

function getAuthError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.details.length > 0) {
      return error.details.map((detail) => detail.message).join(' ')
    }
    return error.message
  }
  return 'Authentication request failed. Please try again.'
}
