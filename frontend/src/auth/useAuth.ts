import { useContext } from 'react'
import { AuthContext } from './AuthContext'

/**
 * @returns curent auth context
 * @throws {Error} if called from outside of <AuthProvider>
 */
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}