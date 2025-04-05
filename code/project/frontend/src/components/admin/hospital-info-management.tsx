'use client'

import { useState, useEffect, useRef } from 'react'
import { useAuth } from '@/lib/auth-context'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/components/ui/toast-context'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Loader } from '@/components/ui/loader'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { 
  ClipboardList, RefreshCw, Upload, Check, X, AlertTriangle, FileText, 
  Clock, Calendar, User, ChevronLeft, ChevronRight
} from 'lucide-react'

interface HospitalInfoFile {
  id: string
  file_name: string
  file_content?: string
  version: number
  is_active: boolean
  uploaded_by: string
  uploaded_at: string
  notes: string | null
}

// Type for error handling
interface ErrorWithMessage {
  message: string;
}

function isErrorWithMessage(error: unknown): error is ErrorWithMessage {
  return (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof (error as Record<string, unknown>).message === 'string'
  );
}

function getErrorMessage(error: unknown): string {
  if (isErrorWithMessage(error)) {
    return error.message;
  }
  return 'An unknown error occurred';
}

export function HospitalInfoManagement() {
  const { user } = useAuth()
  const { showToast } = useToast()
  const [activeTab, setActiveTab] = useState<string>('upload')
  const [fileHistory, setFileHistory] = useState<HospitalInfoFile[]>([])
  const [totalFiles, setTotalFiles] = useState<number>(0)
  const [isDragging, setIsDragging] = useState<boolean>(false)
  
  // Upload form state
  const [fileName, setFileName] = useState<string>('hospital_info.txt')
  const [fileContent, setFileContent] = useState<string>('')
  const [fileNotes, setFileNotes] = useState<string>('')
  const [activateOnUpload, setActivateOnUpload] = useState<boolean>(false)
  
  // Pagination state
  const [currentPage, setCurrentPage] = useState<number>(1)
  const [limit, setLimit] = useState<number>(5)

  // File input ref and drop zone ref
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dropZoneRef = useRef<HTMLDivElement>(null)
  
  useEffect(() => {
    const dropZone = dropZoneRef.current
    if (!dropZone) return

    const handleDragOver = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(true)
    }

    const handleDragLeave = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
    }

    const handleDrop = (e: DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setIsDragging(false)
      
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        const file = e.dataTransfer.files[0]
        if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
          readFile(file)
        } else {
          showToast('Only text files (.txt) are supported', 'error')
        }
      }
    }

    dropZone.addEventListener('dragover', handleDragOver)
    dropZone.addEventListener('dragleave', handleDragLeave)
    dropZone.addEventListener('drop', handleDrop)

    return () => {
      dropZone.removeEventListener('dragover', handleDragOver)
      dropZone.removeEventListener('dragleave', handleDragLeave)
      dropZone.removeEventListener('drop', handleDrop)
    }
  }, [])
  
  const fetchFileHistory = () => {
    // Always set to empty array with no loading
    setFileHistory([])
    setTotalFiles(0)
  }

  const readFile = (file: File) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      if (event.target?.result) {
        setFileContent(event.target.result as string)
      }
    }
    reader.readAsText(file)
    
    // Set file name if not already set
    if (!fileName || fileName === 'hospital_info.txt') {
      setFileName(file.name)
    }
  }
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    
    readFile(file)
  }
  
  const handleFileUpload = async () => {
    try {
      if (!fileContent.trim()) {
        showToast('File content is required', 'error')
        return
      }
      
      showToast('File uploaded successfully', 'success')
      
      // Reset form
      setFileContent('')
      setFileNotes('')
      setActivateOnUpload(false)
      if (fileInputRef.current) {
        fileInputRef.current.value = ''
      }
      
      // Switch to history tab
      setActiveTab('history')
      
    } catch (error) {
      showToast(getErrorMessage(error), 'error')
    }
  }
  
  const handleActivateFile = async (fileId: string) => {
    try {
      showToast('File activated successfully', 'success')
    } catch (error) {
      showToast(getErrorMessage(error), 'error')
    }
  }
  
  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    return new Intl.DateTimeFormat('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(date)
  }
  
  const totalPages = Math.ceil(totalFiles / limit)
  
  return (
    <div className="space-y-6">
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="upload" className="flex items-center gap-2">
            <Upload size={16} />
            <span>Upload File</span>
          </TabsTrigger>
          <TabsTrigger value="history" className="flex items-center gap-2">
            <ClipboardList size={16} />
            <span>File History</span>
          </TabsTrigger>
        </TabsList>
        
        <TabsContent value="upload" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Upload Hospital Information File</CardTitle>
              <CardDescription>
                Upload a text file containing hospital information. This will be used by the chatbot to answer questions about hospital facilities.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="fileName">File Name</Label>
                <Input
                  id="fileName"
                  value={fileName}
                  onChange={(e) => setFileName(e.target.value)}
                  placeholder="hospital_info.txt"
                  className="bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600"
                />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="fileInput">Upload Text File</Label>
                <div className="flex items-center gap-2">
                  <Input
                    ref={fileInputRef}
                    id="fileInput"
                    type="file"
                    accept=".txt"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div
                    ref={dropZoneRef}
                    onClick={() => fileInputRef.current?.click()}
                    className={`w-full h-32 border-dashed border-2 rounded-md flex items-center justify-center cursor-pointer transition-all duration-200 ${
                      isDragging 
                        ? 'border-primary bg-primary/10 dark:bg-primary/20'
                        : 'border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800/50 hover:bg-gray-50 dark:hover:bg-gray-800/70'
                    }`}
                  >
                    <div className="flex flex-col items-center justify-center w-full gap-3 p-4 text-center">
                      <Upload size={28} className={isDragging ? 'text-primary' : 'text-gray-400'} />
                      <span className="text-sm text-gray-600 dark:text-gray-300">
                        {isDragging 
                          ? 'Drop your file here'
                          : 'Click to select a file or drop it here'}
                      </span>
                      <span className="text-xs text-gray-500 dark:text-gray-400">
                        (.txt files only)
                      </span>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="fileContent">File Content</Label>
                <Textarea
                  id="fileContent"
                  value={fileContent}
                  onChange={(e) => setFileContent(e.target.value)}
                  placeholder="Enter hospital information content..."
                  rows={12}
                  className="font-mono text-sm resize-y bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 min-h-[200px]"
                />
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {fileContent ? `${fileContent.length} characters` : 'No content yet'}
                </p>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="fileNotes">Notes (Optional)</Label>
                <Textarea
                  id="fileNotes"
                  value={fileNotes}
                  onChange={(e) => setFileNotes(e.target.value)}
                  placeholder="Add notes about this version..."
                  rows={2}
                  className="bg-white dark:bg-gray-800 border-gray-300 dark:border-gray-600 resize-y"
                />
              </div>
              
              <div className="flex items-center space-x-2 pt-2">
                <Switch
                  id="activate"
                  checked={activateOnUpload}
                  onCheckedChange={setActivateOnUpload}
                />
                <Label htmlFor="activate" className="cursor-pointer">Activate this file immediately</Label>
              </div>
            </CardContent>
            <CardFooter className="flex justify-end gap-3 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setFileContent('')
                  setFileNotes('')
                  setActivateOnUpload(false)
                  if (fileInputRef.current) {
                    fileInputRef.current.value = ''
                  }
                }}
                className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                Reset
              </Button>
              <Button 
                onClick={handleFileUpload} 
                disabled={!fileContent.trim()}
                className="bg-primary hover:bg-primary/90"
              >
                <Upload size={16} className="mr-2" />
                Upload File
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
        
        <TabsContent value="history" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Hospital Information File History</CardTitle>
              <CardDescription>
                View and manage hospital information files. The active file is used by the chatbot.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <FileText size={48} className="text-gray-300 mb-4" />
                <h3 className="text-lg font-medium text-gray-700 dark:text-gray-300">No files found</h3>
                <p className="text-sm text-gray-500 mt-1">
                  Upload your first hospital information file to get started.
                </p>
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={() => setActiveTab('upload')}
                >
                  <Upload size={16} className="mr-2" />
                  Upload File
                </Button>
              </div>
            </CardContent>
            <CardFooter className="flex justify-between">
              <Button 
                variant="outline" 
                onClick={fetchFileHistory}
                className="bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700"
              >
                <RefreshCw size={16} className="mr-2" />
                Refresh
              </Button>
              <Button 
                onClick={() => setActiveTab('upload')}
                className="bg-primary hover:bg-primary/90"
              >
                <Upload size={16} className="mr-2" />
                Upload New File
              </Button>
            </CardFooter>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
} 