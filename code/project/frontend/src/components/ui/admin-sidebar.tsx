'use client'

import React, { useState, useEffect } from "react"
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { useTheme } from '@/components/theme-provider'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'

interface AdminSidebarProps {
  user: any;
  signOut: () => Promise<void>;
  isCollapsed: boolean;
  setIsCollapsed: (collapsed: boolean) => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export function AdminSidebar({ 
  user, 
  signOut, 
  isCollapsed, 
  setIsCollapsed, 
  activeTab, 
  setActiveTab 
}: AdminSidebarProps) {
  const router = useRouter()
  const { theme, setTheme } = useTheme()
  const [isHovering, setIsHovering] = useState(false)
  const [showSignOutDialog, setShowSignOutDialog] = useState(false)

  // Auto-collapse behavior
  useEffect(() => {
    const shouldBeExpanded = isHovering
    
    const timer = setTimeout(() => {
      setIsCollapsed(!shouldBeExpanded)
    }, shouldBeExpanded ? 0 : 500)
    
    return () => clearTimeout(timer)
  }, [isHovering, setIsCollapsed])

  const handleSignOutClick = () => {
    setShowSignOutDialog(true)
  }

  const handleSignOut = async () => {
    try {
      await signOut();
      // Force navigation to the login page
      router.push('/login');
    } catch (error) {
      console.error("Error during sign out:", error);
    }
  }

  return (
    <>
      <div 
        className={`bg-white/30 backdrop-blur-sm border-r border-white/40 flex flex-col justify-center h-screen transition-all duration-300 ease-in-out overflow-hidden dark:bg-gray-800/20 dark:border-gray-700/30 ${isCollapsed ? 'w-16' : 'w-64'}`}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        {/* Main menu - now centered vertically */}
        <div className="flex-grow flex items-center justify-center overflow-x-hidden">
          <div className="w-full px-3 space-y-4">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'justify-start'} px-3 py-2 rounded-lg transition-colors ${
                activeTab === 'dashboard' 
                  ? 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/30' 
                  : 'text-gray-700 hover:bg-white/50 dark:text-gray-300 dark:hover:bg-gray-700/20'
              }`}
            >
              <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <rect x="3" y="3" width="7" height="9" rx="2" stroke="currentColor" strokeWidth="2" />
                <rect x="14" y="3" width="7" height="5" rx="2" stroke="currentColor" strokeWidth="2" />
                <rect x="14" y="12" width="7" height="9" rx="2" stroke="currentColor" strokeWidth="2" />
                <rect x="3" y="16" width="7" height="5" rx="2" stroke="currentColor" strokeWidth="2" />
              </svg>
              
              {!isCollapsed && (
                <span className="ml-3 truncate">Dashboard</span>
              )}
            </button>
            
            <button
              onClick={() => setActiveTab('users')}
              className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'justify-start'} px-3 py-2 rounded-lg transition-colors ${
                activeTab === 'users' 
                  ? 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/30' 
                  : 'text-gray-700 hover:bg-white/50 dark:text-gray-300 dark:hover:bg-gray-700/20'
              }`}
            >
              <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="9" cy="7" r="4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M23 21v-2a4 4 0 0 0-3-3.87" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              
              {!isCollapsed && (
                <span className="ml-3 truncate">Users</span>
              )}
            </button>

            <button
              onClick={() => setActiveTab('hospital')}
              className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'justify-start'} px-3 py-2 rounded-lg transition-colors ${
                activeTab === 'hospital' 
                  ? 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/30' 
                  : 'text-gray-700 hover:bg-white/50 dark:text-gray-300 dark:hover:bg-gray-700/20'
              }`}
            >
              <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M19 8h-2V5a2 2 0 0 0-2-2H9a2 2 0 0 0-2 2v3H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V10a2 2 0 0 0-2-2zM9 5h6v3H9V5zm4 10h-2v-2h2v2zm-6 0H5v-3h2v3zm10 0h-2v-3h2v3z" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M12 12v-1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              
              {!isCollapsed && (
                <span className="ml-3 truncate">Hospital Info</span>
              )}
            </button>
            
            <button
              onClick={() => setActiveTab('account')}
              className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'justify-start'} px-3 py-2 rounded-lg transition-colors ${
                activeTab === 'account' 
                  ? 'bg-blue-100 text-blue-800 border border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800/30' 
                  : 'text-gray-700 hover:bg-white/50 dark:text-gray-300 dark:hover:bg-gray-700/20'
              }`}
            >
              <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 15c-1.93 0-3.5-1.57-3.5-3.5S10.07 8 12 8s3.5 1.57 3.5 3.5S13.93 15 12 15z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M19.21 15.74l-1.33.67c-.12.06-.18.19-.18.32v.54c0 .16.13.29.29.29h1c.16 0 .29.13.29.29v.29c0 .16-.13.29-.29.29h-1a.29.29 0 00-.29.29v.54c0 .13.06.26.18.32l1.33.67c.15.07.32-.03.32-.19v-4.33c0-.16-.17-.26-.32-.19zM19.5 5h-15A2.5 2.5 0 002 7.5v9A2.5 2.5 0 004.5 19h15a2.5 2.5 0 002.5-2.5v-9A2.5 2.5 0 0019.5 5z" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              
              {!isCollapsed && (
                <span className="ml-3 truncate">Account</span>
              )}
            </button>

            <button
              onClick={handleSignOutClick}
              className={`w-full flex items-center ${isCollapsed ? 'justify-center' : 'justify-start'} px-3 py-2 rounded-lg transition-colors text-gray-700 hover:bg-white/30 dark:text-gray-300 dark:hover:bg-gray-700/20`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5 flex-shrink-0 text-red-500 dark:text-red-400"
              >
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
              
              {!isCollapsed && (
                <span className="ml-3 truncate">Sign Out</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Sign Out Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={showSignOutDialog}
        onClose={() => setShowSignOutDialog(false)}
        onConfirm={handleSignOut}
        title="Sign Out Confirmation"
        description="Are you sure you want to sign out from the admin dashboard?"
        confirmText="Sign Out"
        cancelText="Cancel"
        variant="destructive"
      />
    </>
  )
} 