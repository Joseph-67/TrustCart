import {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react'
import api from '@/lib/api'

export type UserRole =
  | 'BUYER'
  | 'SELLER'
  | 'CLIENT'
  | 'FREELANCER'
  | 'SERVICE_PROVIDER'
  | 'ADMIN'

export interface User {
  id: string
  email: string
  fullName: string
  avatarUrl?: string
  stellarPublicKey?: string
  roles: UserRole[]
  createdAt: string
}

interface AuthContextValue {
  user: User | null
  token: string | null
  isLoading: boolean
  isAuthenticated: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (data: SignUpData) => Promise<void>
  signOut: () => void
  refreshUser: () => Promise<void>
}

interface SignUpData {
  fullName: string
  email: string
  password: string
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const stored = localStorage.getItem('tc_user')
      return stored ? (JSON.parse(stored) as User) : null
    } catch {
      return null
    }
  })
  const [token, setToken] = useState<string | null>(
    () => localStorage.getItem('tc_token'),
  )
  const [isLoading, setIsLoading] = useState(false)

  // Validate stored token on mount
  useEffect(() => {
    if (token && !user) {
      refreshUser().catch(() => signOut())
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const persist = (u: User, t: string) => {
    setUser(u)
    setToken(t)
    localStorage.setItem('tc_user', JSON.stringify(u))
    localStorage.setItem('tc_token', t)
  }

  const signIn = useCallback(async (email: string, password: string) => {
    setIsLoading(true)
    try {
      const { data } = await api.post<{ user: User; token: string }>(
        '/auth/signin',
        { email, password },
      )
      persist(data.user, data.token)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const signUp = useCallback(async (payload: SignUpData) => {
    setIsLoading(true)
    try {
      const { data } = await api.post<{ user: User; token: string }>(
        '/auth/signup',
        payload,
      )
      persist(data.user, data.token)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const signOut = useCallback(() => {
    setUser(null)
    setToken(null)
    localStorage.removeItem('tc_user')
    localStorage.removeItem('tc_token')
  }, [])

  const refreshUser = useCallback(async () => {
    const { data } = await api.get<{ user: User }>('/auth/me')
    setUser(data.user)
    localStorage.setItem('tc_user', JSON.stringify(data.user))
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        isAuthenticated: !!user && !!token,
        signIn,
        signUp,
        signOut,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
