'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import { supabase, isUserAdmin } from './supabase'
import { Session, User } from '@supabase/supabase-js'

type AuthContextType = {
  session: Session | null
  user: User | null
  isLoading: boolean
  isAdmin: boolean
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  isLoading: true,
  isAdmin: false,
  signOut: async () => {}
})

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    // Initial session check
    const initializeAuth = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession()
        setSession(session)
        setUser(session?.user ?? null)
        
        if (session?.user) {
          // Debug output to check metadata structure
          console.log('User metadata:', session.user.user_metadata)
          console.log('App metadata:', session.user.app_metadata)
          
          // Check for admin flag in different possible locations
          const adminStatus = 
            session.user.user_metadata?.isAdmin === true || 
            session.user.app_metadata?.isAdmin === true ||
            session.user.raw_user_meta_data?.isAdmin === true;
          
          setIsAdmin(adminStatus)
        }
      } catch (error) {
        console.error('Error loading auth:', error)
      } finally {
        setIsLoading(false)
      }
    }

    initializeAuth()

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session)
        setUser(session?.user ?? null)
        
        if (session?.user) {
          const adminStatus = await isUserAdmin()
          setIsAdmin(adminStatus)
        } else {
          setIsAdmin(false)
        }
        
        setIsLoading(false)
      }
    )

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const signOut = async () => {
    await supabase.auth.signOut()
  }

  return (
    <AuthContext.Provider value={{ session, user, isLoading, isAdmin, signOut }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
} 