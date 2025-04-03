import { Loader } from '@/components/ui/loader'
 
{isLoading && (
  <div className="fixed inset-0 z-50 bg-white/30 backdrop-blur-sm dark:bg-gray-900/30 flex items-center justify-center">
    <Loader size="medium" color="primary" />
  </div>
)} 