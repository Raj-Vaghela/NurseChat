'use client'

import { useState, useEffect } from 'react'

type User = {
  id: string
  email?: string
  created_at: string
  metadata?: {
    isAdmin?: boolean
  }
  status?: string
}

export function DashboardOverview({ users }: { users: User[] }) {
  return (
    <div className="space-y-6">
      <div className="bg-white/70 backdrop-blur-md border border-white/40 rounded-xl shadow-sm p-4 dark:bg-gray-800/20 dark:border-gray-700/30">
        <h3 className="text-lg font-medium text-gray-800 mb-3 dark:text-gray-200">User Statistics</h3>
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-white/80 backdrop-blur-sm p-3 rounded-lg border border-white/40 shadow-sm dark:bg-gray-700/30 dark:border-gray-700/30">
            <p className="text-sm text-gray-600 font-medium dark:text-gray-300">Total Users</p>
            <p className="text-2xl font-semibold text-gray-800 dark:text-gray-100">{users.length || '-'}</p>
          </div>
          <div className="bg-white/80 backdrop-blur-sm p-3 rounded-lg border border-white/40 shadow-sm dark:bg-gray-700/30 dark:border-gray-700/30">
            <p className="text-sm text-gray-600 font-medium dark:text-gray-300">Admin Users</p>
            <p className="text-2xl font-semibold text-gray-800 dark:text-gray-100">
              {users.filter(u => u.metadata?.isAdmin).length || '-'}
            </p>
          </div>
          <div className="bg-white/80 backdrop-blur-sm p-3 rounded-lg border border-white/40 shadow-sm dark:bg-gray-700/30 dark:border-gray-700/30">
            <p className="text-sm text-gray-600 font-medium dark:text-gray-300">Active Users</p>
            <p className="text-2xl font-semibold text-gray-800 dark:text-gray-100">
              {users.filter(u => u.status === 'active' || u.status === 'CONFIRMED').length || '-'}
            </p>
          </div>
          <div className="bg-white/80 backdrop-blur-sm p-3 rounded-lg border border-white/40 shadow-sm dark:bg-gray-700/30 dark:border-gray-700/30">
            <p className="text-sm text-gray-600 font-medium dark:text-gray-300">New Users (30d)</p>
            <p className="text-2xl font-semibold text-gray-800 dark:text-gray-100">
              {users.filter(u => {
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
                return new Date(u.created_at) >= thirtyDaysAgo;
              }).length || '-'}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
} 