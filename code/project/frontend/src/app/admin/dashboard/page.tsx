'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth-context'
import { useTheme } from '@/components/theme-provider'
import { supabase } from '@/lib/supabase'
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog'
import { AdminSidebar } from '@/components/ui/admin-sidebar'
import { AdminHeader } from '@/components/ui/admin-header'
import { DashboardOverview } from '@/components/admin/dashboard-overview'
import { UserManagement } from '@/components/admin/user-management'
import { AccountSettings } from "@/components/admin/account-settings"
import { FullScreenLoader } from '@/components/ui/loader'

export default function AdminDashboard() {
  const router = useRouter()
  const { user, isLoading, isAdmin, signOut } = useAuth()
  const [users, setUsers] = useState([])
  const [isLoadingUsers, setIsLoadingUsers] = useState(false)
  const [isUpdatingUser, setIsUpdatingUser] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [showForfeitDialog, setShowForfeitDialog] = useState(false)
  const [pendingUserId, setPendingUserId] = useState(null)
  const [pendingCurrentStatus, setPendingCurrentStatus] = useState(null)
  const [dialogTitle, setDialogTitle] = useState('')
  const [dialogDescription, setDialogDescription] = useState('')
  const [dialogConfirmText, setDialogConfirmText] = useState('OK')
  const [dialogVariant, setDialogVariant] = useState<'default' | 'destructive'>('default')
  
  // Sidebar state
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false)
  const [activeTab, setActiveTab] = useState('dashboard')

  // Tabs for different sections of the dashboard
  const tabs = [
    { id: "dashboard", label: "Dashboard" },
    { id: "users", label: "Users" },
    { id: "hospital", label: "Hospital Info" },
    { id: "account", label: "Account Settings" },
  ]

  useEffect(() => {
    // If not loading and either not logged in or not admin, redirect
    if (!isLoading) {
      if (!user) {
        router.push('/login')
      } else if (!isAdmin) {
        router.push('/unauthorized')
      }
    }
  }, [user, isLoading, isAdmin, router])

  useEffect(() => {
    // If user is admin, fetch users automatically
    if (user && isAdmin && !isLoading) {
      fetchUsers();
    }
  }, [user, isAdmin, isLoading]);

  const fetchUsers = async () => {
    try {
      // Show loading state in the button only, not full screen
      setIsLoadingUsers(true)
      setError('')
      
      // We'll keep any success message visible for a few seconds rather than clearing it immediately
      setTimeout(() => {
      setSuccessMessage('')
      }, 2000)
      
      // Get the current session
      const { data: { session } } = await supabase.auth.getSession()
      const accessToken = session?.access_token
      
      if (!accessToken) {
        throw new Error('No access token available')
      }
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
      
      const response = await fetch('/api/admin/users', {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Cache-Control': 'no-cache'
        },
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to fetch users')
      }
      
      const data = await response.json()
      setUsers(data)
      setSuccessMessage('Users loaded successfully')
    } catch (error) {
      if (error.name === 'AbortError') {
        setError('Request timed out. Please try again.')
      } else {
      setError(error.message || 'Failed to fetch users')
      }
    } finally {
      setIsLoadingUsers(false)
    }
  }

  const performAdminStatusUpdate = async (userId, currentStatus) => {
    try {
      setIsUpdatingUser(true)
      setError('')
      setSuccessMessage('')
      
      // Get the current session
      const { data: { session } } = await supabase.auth.getSession()
      const accessToken = session?.access_token
      
      if (!accessToken) {
        throw new Error('No access token available')
      }
      
      const newStatus = !currentStatus
      
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout
      
      const response = await fetch('/api/admin/update-admin-status', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${accessToken}`,
          'Cache-Control': 'no-cache'
        },
        body: JSON.stringify({
          userId,
          isAdmin: newStatus
        }),
        signal: controller.signal
      })
      
      clearTimeout(timeoutId);
      
      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to update user')
      }
      
      // Update local state
      setUsers(users.map(u => 
        u.user_id === userId 
          ? { ...u, metadata: { ...u.metadata, isAdmin: newStatus } } 
          : u
      ))
      
      const isSelfDemotion = userId === user?.id && currentStatus === true;
      const message = isSelfDemotion 
        ? "Admin privileges forfeited. You will be redirected." 
        : `User admin status updated to ${newStatus ? 'admin' : 'user'}`;
      
      setSuccessMessage(message)
      
      // If admin forfeited their role, redirect them after a short delay
      if (isSelfDemotion) {
        setTimeout(() => {
          router.push('/');
        }, 2000);
      }
    } catch (error) {
      if (error.name === 'AbortError') {
        setError('Request timed out. Please try again.')
      } else {
      setError(error.message || 'Failed to update user status')
      }
    } finally {
      setIsUpdatingUser(false)
      // Reset the pending user data
      setPendingUserId(null);
      setPendingCurrentStatus(null);
    }
  }

  const handleConfirmForfeit = () => {
    if (pendingUserId !== null && pendingCurrentStatus !== null) {
      performAdminStatusUpdate(pendingUserId, pendingCurrentStatus);
    }
  }

  if (isLoading) {
    return <FullScreenLoader />
  }

  // Only render the dashboard if the user is an admin
  if (!isAdmin) {
    return null
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50/5 via-white/5 to-purple-50/5 dark:from-gray-900/5 dark:via-gray-900/5 dark:to-gray-800/5">
      {/* Confirmation Dialog Component */}
      <ConfirmationDialog
        isOpen={showForfeitDialog}
        onClose={() => setShowForfeitDialog(false)}
        onConfirm={handleConfirmForfeit}
        title={dialogTitle}
        description={dialogDescription}
        confirmText={dialogConfirmText}
        cancelText="Cancel"
        variant={dialogVariant}
      />
      
      <div className="flex flex-1 overflow-hidden">
        <AdminSidebar 
          user={user}
          signOut={signOut}
          isCollapsed={isSidebarCollapsed}
          setIsCollapsed={setIsSidebarCollapsed}
          activeTab={activeTab}
          setActiveTab={setActiveTab}
        />

        <div className="flex-1 flex flex-col overflow-hidden">
          <AdminHeader 
            title={
              activeTab === 'dashboard' ? 'Dashboard Overview' :
              activeTab === 'users' ? 'User Management' :
              activeTab === 'account' ? 'Account Settings' :
              activeTab === 'hospital' ? 'Hospital Info' : ''
            } 
            user={user} 
          />
          
          <main className="flex-1 overflow-y-auto p-6">
                {error && (
                  <div className="bg-red-100 text-red-800 p-3 rounded-lg border border-red-200 mb-4 dark:bg-red-900/30 dark:text-red-300 dark:border-red-800/50">
                    {error}
                  </div>
                )}
                
                {successMessage && (
                  <div className="bg-green-100 text-green-800 p-3 rounded-lg border border-green-200 mb-4 dark:bg-green-900/30 dark:text-green-300 dark:border-green-800/50">
                    {successMessage}
                  </div>
                )}
                
            {/* Tab content */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                <DashboardOverview users={users} />
              </div>
            )}
            
            {activeTab === 'users' && (
              <div className="space-y-4">
                <UserManagement
                  users={users}
                  setUsers={setUsers}
                  user={user}
                  isLoadingUsers={isLoadingUsers}
                  setIsLoadingUsers={setIsLoadingUsers}
                  isUpdatingUser={isUpdatingUser}
                  setIsUpdatingUser={setIsUpdatingUser}
                  error={error}
                  setError={setError}
                  successMessage={successMessage}
                  setSuccessMessage={setSuccessMessage}
                  pendingUserId={pendingUserId}
                  setPendingUserId={setPendingUserId}
                  pendingCurrentStatus={pendingCurrentStatus}
                  setPendingCurrentStatus={setPendingCurrentStatus}
                  dialogTitle={dialogTitle}
                  setDialogTitle={setDialogTitle}
                  dialogDescription={dialogDescription}
                  setDialogDescription={setDialogDescription}
                  dialogConfirmText={dialogConfirmText}
                  setDialogConfirmText={setDialogConfirmText}
                  dialogVariant={dialogVariant}
                  setDialogVariant={setDialogVariant}
                  setShowForfeitDialog={setShowForfeitDialog}
                />
                </div>
            )}
            
            {activeTab === 'hospital' && (
              <div className="space-y-4">
                <div className="bg-white/70 backdrop-blur-md border border-white/40 rounded-xl shadow-sm dark:bg-gray-800/20 dark:border-gray-700/30">
                  <div className="border-b border-white/30 px-4 py-3 bg-white/30 flex justify-between items-center dark:bg-gray-800/10 dark:border-gray-700/20">
                    <h3 className="text-lg font-medium text-gray-800 dark:text-gray-200">Hospital Information</h3>
                  </div>
                  <div className="p-4">
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="bg-white/70 backdrop-blur-sm p-4 rounded-lg border border-white/40 shadow-sm dark:bg-gray-800/30 dark:border-gray-700/30">
                          <h4 className="text-md font-medium text-gray-800 mb-2 dark:text-gray-200">Hospital Details</h4>
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600 dark:text-gray-400">Name:</span>
                              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">St. Mary's Medical Center</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600 dark:text-gray-400">Location:</span>
                              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">London, UK</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600 dark:text-gray-400">Established:</span>
                              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">1972</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600 dark:text-gray-400">Type:</span>
                              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">Teaching Hospital</span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="bg-white/70 backdrop-blur-sm p-4 rounded-lg border border-white/40 shadow-sm dark:bg-gray-800/30 dark:border-gray-700/30">
                          <h4 className="text-md font-medium text-gray-800 mb-2 dark:text-gray-200">Contact Information</h4>
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600 dark:text-gray-400">Phone:</span>
                              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">+44 20 7123 4567</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600 dark:text-gray-400">Email:</span>
                              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">contact@stmarys.nhs.uk</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600 dark:text-gray-400">Website:</span>
                              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">www.stmarys.nhs.uk</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-sm text-gray-600 dark:text-gray-400">Emergency:</span>
                              <span className="text-sm font-medium text-gray-800 dark:text-gray-200">999</span>
                            </div>
                          </div>
                        </div>
                      </div>
                      
                      <div className="bg-white/70 backdrop-blur-sm p-4 rounded-lg border border-white/40 shadow-sm dark:bg-gray-800/30 dark:border-gray-700/30">
                        <h4 className="text-md font-medium text-gray-800 mb-2 dark:text-gray-200">System Information</h4>
                        <div className="space-y-2">
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-400">Application Version:</span>
                            <span className="text-sm font-medium text-gray-800 dark:text-gray-200">1.0.0</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-400">Chatbot Status:</span>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">
                              <span className="w-2 h-2 mr-1 bg-green-500 rounded-full animate-pulse"></span>
                              Online
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-400">Last Updated:</span>
                            <span className="text-sm font-medium text-gray-800 dark:text-gray-200">Today at 09:45</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-sm text-gray-600 dark:text-gray-400">Database Status:</span>
                            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-300">
                              <span className="w-2 h-2 mr-1 bg-green-500 rounded-full animate-pulse"></span>
                              Connected
                              </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
            
            {activeTab === 'account' && (
              <div className="space-y-4">
                <AccountSettings user={{ email: user?.email || 'admin@example.com' }} />
              </div>
            )}
          </main>
            </div>
      </div>
    </div>
  )
} 