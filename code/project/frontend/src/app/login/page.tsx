'use client'

import { useState, useEffect } from 'react'
import { Auth } from '@supabase/auth-ui-react'
import { ThemeSupa } from '@supabase/auth-ui-shared'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/lib/auth-context'
import Link from 'next/link'
import { Card, CardContent, CardHeader, CardFooter } from "@/components/ui/card"
import { Loader } from '@/components/ui/loader'

export default function LoginPage() {
  const router = useRouter()
  const { user, isLoading, isAdmin } = useAuth()
  const [authView, setAuthView] = useState<'sign_in' | 'sign_up'>('sign_in')
  
  useEffect(() => {
    // If user is logged in, redirect based on role
    if (user && !isLoading) {
      if (isAdmin) {
        // If admin, redirect to admin dashboard
        router.push('/admin/dashboard')
      } else {
        // If regular user, redirect to main nursechat page
        router.push('/')
      }
    }
  }, [user, isLoading, isAdmin, router])

  if (isLoading) {
    return (
      <div className="fixed inset-0 z-50 bg-white/30 backdrop-blur-sm dark:bg-gray-900/30 flex items-center justify-center">
        <Loader size="medium" color="primary" />
      </div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-md relative">
        <div className="absolute inset-0 bg-gradient-to-br from-green-500/30 via-amber-500/30 to-blue-500/30 blur-xl opacity-70 rounded-2xl"></div>
        
        <Card className="w-full relative shadow-lg flex flex-col overflow-hidden bg-white/60 backdrop-blur-md border-2 border-white/30 rounded-2xl">
          <CardHeader className="py-3 px-6 bg-white/40 border-b border-white/30">
            <div className="flex justify-center">
              <Link href="/" className="text-center inline-flex items-center justify-center hover:opacity-80 transition-opacity">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none" 
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-6 h-6 text-green-600 mr-2 flex-shrink-0"
                >
                  <path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3" />
                  <path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4" />
                  <circle cx="20" cy="10" r="2" />
                </svg>
                <h1 className="text-xl font-bold text-gray-800 flex items-center">NurseChat</h1>
              </Link>
            </div>
          </CardHeader>

          <CardContent className="p-6">
            <div className="bg-white/30 backdrop-blur-sm border border-white/30 rounded-xl shadow-sm p-5">
              <div className="mb-5 text-center">
                <p className="text-sm text-gray-600">
                  {authView === 'sign_in' 
                    ? 'Enter your credentials to continue' 
                    : 'Create an account to access NurseChat features'}
                </p>
              </div>
              
              <Auth
                supabaseClient={supabase}
                appearance={{
                  theme: ThemeSupa,
                  variables: {
                    default: {
                      colors: {
                        brand: 'rgba(59, 130, 246, 0.7)',
                        brandAccent: 'rgba(37, 99, 235, 0.8)',
                        inputBackground: 'rgba(255, 255, 255, 0.5)',
                        inputBorder: 'rgba(255, 255, 255, 0.4)',
                        inputBorderFocus: 'rgba(59, 130, 246, 0.7)',
                        inputBorderHover: 'rgba(255, 255, 255, 0.5)',
                        inputText: '#111827',
                        inputLabelText: '#374151',
                        inputPlaceholder: 'rgba(75, 85, 99, 0.8)',
                        messageText: 'rgba(55, 65, 81, 0.9)',
                        anchorTextColor: '#2563eb',
                        anchorTextHoverColor: '#1d4ed8',
                      },
                      borderWidths: {
                        buttonBorderWidth: '1px',
                        inputBorderWidth: '1px',
                      },
                      radii: {
                        borderRadiusButton: '9999px',
                        buttonBorderRadius: '9999px',
                        inputBorderRadius: '0.75rem',
                      },
                    },
                  },
                  className: {
                    button: 'bg-gradient-to-r from-blue-500/40 to-green-500/40 hover:from-blue-500/50 hover:to-green-500/50 text-white font-medium backdrop-blur-md shadow-sm border border-white/30 transition-all duration-200',
                    input: 'backdrop-blur-sm bg-white/40 text-gray-900 shadow-sm',
                    label: 'text-gray-800 font-medium',
                    message: 'text-gray-800',
                    anchor: 'text-blue-600 hover:text-blue-700',
                    container: 'bg-transparent',
                    divider: 'bg-white/30',
                  },
                }}
                view={authView}
                providers={[]}
                redirectTo={`${window.location.origin}/login`}
                localization={{
                  variables: {
                    sign_in: {
                      email_label: 'Email Address',
                      password_label: 'Password',
                      button_label: 'Sign in',
                      link_text: 'Already have an account? Sign in'
                    },
                    sign_up: {
                      email_label: 'Email Address',
                      password_label: 'Create Password',
                      button_label: 'Create Account',
                      link_text: 'Need an account? Register here'
                    }
                  }
                }}
              />
            </div>
          </CardContent>
          
          <CardFooter className="py-3 px-6 border-t border-white/30 bg-white/40 flex justify-center">
            <p className="text-xs text-gray-500">
                ✨ Empowering healthcare professionals with AI ✨
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  )
} 