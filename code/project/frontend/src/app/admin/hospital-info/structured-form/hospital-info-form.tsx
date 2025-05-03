'use client';

import { useState, useEffect } from 'react';
// Replace sonner with a simple notification function
import ReactMarkdown from 'react-markdown';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PlusCircle, Trash2, Loader2, AlertCircle, X, Eye, Maximize2, CheckCircle, CalendarClock } from 'lucide-react';
import { DashboardLayout } from './dashboard-layout';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';
import showdown from 'showdown';

// Add TypeScript interface for window with showdown
declare global {
  interface Window {
    showdown: typeof showdown;
  }
}

// Simple toast/notification function to replace sonner
const toast = {
  success: (message: string) => console.log('✅ ' + message),
  error: (message: string) => console.error('❌ ' + message)
};

// Alert component for error message display
const Alert = ({ message }: { message: string }) => (
  <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-md mb-4 flex items-start">
    <AlertCircle className="h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
    <div>{message}</div>
  </div>
);

// Add this common table styles component at the top of the file, after the Alert component
const tableStyles = {
  table: "border rounded-md overflow-hidden",
  tableHeader: "bg-slate-50 dark:bg-slate-800/50",
  tableHeaderRow: "",
  tableHead: "font-semibold py-3",
  tableRow: "hover:bg-slate-50 dark:hover:bg-slate-800/30 transition-colors",
  tableCell: "p-2",
  actionCell: "p-2 text-right",
  deleteButton: "p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
};

// Preview Modal Component
const PreviewModal = ({ content, isOpen, onClose }: { 
  content: string; 
  isOpen: boolean;
  onClose: () => void;
}) => {
  const [htmlContent, setHtmlContent] = useState('');
  
  useEffect(() => {
    // Only process the markdown when the modal is open
    if (!isOpen || !content) return;
    
    // Create converter with all options at once
    const converter = new showdown.Converter({
      tables: true,
      tasklists: true,
      strikethrough: true,
      openLinksInNewWindow: true
    });
    
    // Convert markdown to HTML immediately
    setHtmlContent(converter.makeHtml(content));
  }, [content, isOpen]);

  // Add custom styles for the rendered markdown and paper texture
  const customStyles = `
    .preview-container {
      background-color: #faf7f7;
      overflow: auto;
      padding: 2rem;
    }
    
    .markdown-preview {
      background-color: #f7f5f4;
      background-image: url("https://www.transparenttextures.com/patterns/groovepaper.png");
      background-attachment: scroll;
      box-shadow: 0 4px 8px rgba(0, 0, 0, 0.08);
      color: #222222;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", sans-serif;
      line-height: 1.6;
      padding: 2rem;
      border-radius: 0.5rem;
      max-width: 48rem;
      margin: 0 auto;
    }
    
    .markdown-preview h1, .markdown-preview h2 {
      border-bottom: 1px solid rgba(0,0,0,0.1);
      padding-bottom: 0.3em;
      margin-bottom: 0.75em;
      color: #111111;
    }
    
    .markdown-preview h1 {
      font-size: 2rem;
    }
    
    .markdown-preview h2 {
      font-size: 1.5rem;
    }
    
    .markdown-preview h3 {
      font-size: 1.25rem;
      color: #111111;
    }
    
    .markdown-preview table {
      border-collapse: collapse;
      width: 100%;
      margin: 1em 0;
    }
    
    .markdown-preview th, .markdown-preview td {
      border: 1px solid rgba(0,0,0,0.1);
      padding: 0.5em 0.75em;
    }
    
    .markdown-preview th {
      background-color: rgba(0,0,0,0.02);
      font-weight: 600;
    }
    
    .markdown-preview code {
      background-color: rgba(0,0,0,0.04);
      padding: 0.2em 0.4em;
      border-radius: 3px;
    }
    
    .markdown-preview img {
      max-width: 100%;
    }
    
    .markdown-preview blockquote {
      border-left: 4px solid rgba(0,0,0,0.1);
      padding-left: 1em;
      margin-left: 0;
      color: rgba(0,0,0,0.7);
    }
    
    .markdown-preview p {
      margin-bottom: 1em;
    }
    
    .markdown-preview strong {
      font-weight: 600;
    }
  `;

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex justify-center items-center p-4 overflow-hidden">
      <style dangerouslySetInnerHTML={{ __html: customStyles }} />
      <div className="w-full max-w-5xl h-[90vh] max-h-[90vh] bg-white dark:bg-gray-800 rounded-lg shadow-xl flex flex-col">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 border-b border-gray-200 dark:border-gray-700 gap-3">
          <h2 className="text-xl font-semibold">Hospital Information Preview</h2>
          
          <div className="flex items-center gap-2">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={onClose} 
              className="h-8 px-2"
            >
              <X className="h-4 w-4 mr-1" />
              Close
            </Button>
          </div>
        </div>
        
        <div className="flex-1 overflow-auto preview-container">
          <div className="markdown-preview">
            <div dangerouslySetInnerHTML={{ __html: htmlContent }} />
          </div>
        </div>
      </div>
    </div>
  );
};

// Add this component for activation options
const ActivationOptions = ({ 
  activationType, 
  setActivationType, 
  scheduledDate, 
  setScheduledDate, 
  scheduledTime, 
  setScheduledTime,
  onActivate,
  onSchedule,
  isProcessing
}: { 
  activationType: 'now' | 'scheduled',
  setActivationType: (type: 'now' | 'scheduled') => void,
  scheduledDate: string,
  setScheduledDate: (date: string) => void,
  scheduledTime: string,
  setScheduledTime: (time: string) => void,
  onActivate: () => void,
  onSchedule: () => void,
  isProcessing: boolean
}) => {
  // Get current date and time for min values
  const now = new Date();
  const currentDate = now.toISOString().split('T')[0]; // YYYY-MM-DD
  const currentTime = now.toTimeString().slice(0, 5); // HH:MM
  
  return (
    <div className="space-y-6 p-6">
      <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg border border-blue-200 dark:border-blue-800/50">
        <h4 className="font-medium flex items-center gap-2 mb-2 text-gray-800 dark:text-gray-200">
          <AlertCircle size={16} className="text-amber-500" /> 
          Important Note
        </h4>
        <p className="text-sm text-gray-700 dark:text-gray-300">
          This will update the hospital information used by the AI assistant. Activating this content will replace the currently active information.
        </p>
      </div>
      
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-200">Choose Activation Method</h3>
        
        {/* Immediate Activation Option */}
        <div 
          className={`p-4 rounded-lg border-2 cursor-pointer transition-all duration-200 ${
            activationType === 'now' 
              ? 'border-blue-400 dark:border-blue-600 bg-blue-50 dark:bg-blue-900/30' 
              : 'border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-800/70'
          }`}
          onClick={() => setActivationType('now')}
        >
          <div className="flex items-start gap-3">
            <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
              activationType === 'now' 
                ? 'border-blue-500 bg-white dark:bg-gray-800' 
                : 'border-gray-400 dark:border-gray-500'
            }`}>
              {activationType === 'now' && (
                <div className="w-3 h-3 rounded-full bg-blue-500"></div>
              )}
            </div>
            <div>
              <h4 className="font-medium text-gray-800 dark:text-gray-200">Activate Immediately</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                The content will become active as soon as you confirm, replacing any current information.
              </p>
            </div>
          </div>
        </div>
        
        {/* Scheduled Activation Option */}
        <div 
          className={`p-4 rounded-lg border-2 cursor-pointer transition-all duration-200 ${
            activationType === 'scheduled' 
              ? 'border-blue-400 dark:border-blue-600 bg-blue-50 dark:bg-blue-900/30' 
              : 'border-gray-200 dark:border-gray-700 hover:border-blue-300 dark:hover:border-blue-800/70'
          }`}
          onClick={() => setActivationType('scheduled')}
        >
          <div className="flex items-start gap-3">
            <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center ${
              activationType === 'scheduled' 
                ? 'border-blue-500 bg-white dark:bg-gray-800' 
                : 'border-gray-400 dark:border-gray-500'
            }`}>
              {activationType === 'scheduled' && (
                <div className="w-3 h-3 rounded-full bg-blue-500"></div>
              )}
            </div>
            <div>
              <h4 className="font-medium text-gray-800 dark:text-gray-200">Schedule for Later</h4>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Set a future date and time when this content should become active.
              </p>
            </div>
          </div>
          
          {/* Date/Time Selectors */}
          {activationType === 'scheduled' && (
            <div className="mt-4 ml-8 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="scheduledDate" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Date</label>
                  <Input 
                    id="scheduledDate"
                    type="date" 
                    value={scheduledDate} 
                    onChange={(e) => setScheduledDate(e.target.value)}
                    min={currentDate}
                    className="w-full"
                  />
                </div>
                <div>
                  <label htmlFor="scheduledTime" className="mb-1.5 block text-sm font-medium text-gray-700 dark:text-gray-300">Time</label>
                  <Input 
                    id="scheduledTime"
                    type="time" 
                    value={scheduledTime} 
                    onChange={(e) => setScheduledTime(e.target.value)}
                    min={scheduledDate === currentDate ? currentTime : undefined}
                    className="w-full"
                  />
                </div>
              </div>
              <p className="text-xs text-gray-500 dark:text-gray-400">
                Your local timezone will be used.
              </p>
            </div>
          )}
        </div>
      </div>
      
      <div className="flex justify-end gap-3 mt-6">
        {activationType === 'now' ? (
          <Button 
            onClick={onActivate}
            disabled={isProcessing} 
            className="flex items-center gap-2"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Activating...</span>
              </>
            ) : (
              <>
                <CheckCircle className="h-4 w-4" />
                <span>Activate Now</span>
              </>
            )}
          </Button>
        ) : (
          <Button 
            onClick={onSchedule}
            disabled={isProcessing || !scheduledDate || !scheduledTime} 
            className="flex items-center gap-2"
          >
            {isProcessing ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Scheduling...</span>
              </>
            ) : (
              <>
                <CalendarClock className="h-4 w-4" />
                <span>Schedule Activation</span>
              </>
            )}
          </Button>
        )}
      </div>
    </div>
  );
};

export default function HospitalInfoForm() {
  // Get authenticated user
  const { user, profile } = useAuth();
  
  // State for preview modal
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  
  // State for activation modal
  const [isActivationOpen, setIsActivationOpen] = useState(false);
  const [activationType, setActivationType] = useState<'now' | 'scheduled'>('now');
  const [scheduledDate, setScheduledDate] = useState<string>('');
  const [scheduledTime, setScheduledTime] = useState<string>('');
  
  // Get admin name or identifier
  const getAdminIdentifier = () => {
    if (profile?.fullName) return profile.fullName;
    if (user?.email) return user.email;
    if (user?.user_metadata?.name) return user.user_metadata.name;
    if (user?.user_metadata?.full_name) return user.user_metadata.full_name;
    if (user?.user_metadata?.username) return user.user_metadata.username;
    return "Unknown admin";
  };

  // Metadata
  const [hospitalName, setHospitalName] = useState('');
  const [lastUpdated] = useState(new Date().toISOString().split('T')[0]); // Current date, non-editable
  const [notes, setNotes] = useState('');

  // Wards
  const [wards, setWards] = useState([{ name: '', location: '', head: '', beds: '', dayShift: '', nightShift: '' }]);
  const [referralHospitals, setReferralHospitals] = useState([{ name: '' }]);

  // Labs
  const [labs, setLabs] = useState([{ name: '', location: '', head: '', services: '' }]);
  const [unavailableLabs, setUnavailableLabs] = useState([{ name: '', description: '', referral: '' }]);

  // Specialists
  const [alwaysAvailableSpecialists, setAlwaysAvailableSpecialists] = useState([{ type: '', head: '' }]);
  const [scheduledSpecialists, setScheduledSpecialists] = useState([{ type: '', availability: '', head: '', notes: '' }]);

  // Emergency Procedures
  const [emergencyProcedures, setEmergencyProcedures] = useState([{ name: '', initialResponse: '', secondaryResponse: '', contact: '' }]);

  // Pharmacy
  const [pharmacyLocations, setPharmacyLocations] = useState([{ name: '', location: '', hours: '', services: '' }]);

  // Referrals
  const [partnerHospitals, setPartnerHospitals] = useState([{ name: '', specialization: '', contact: '' }]);

  // Navigation
  const [accessPoints, setAccessPoints] = useState([{ name: '', description: '' }]);
  const [keyLocations, setKeyLocations] = useState([{ name: '', description: '' }]);

  // FAQ
  const [faq, setFaq] = useState([{ question: '', answer: '' }]);

  // UI State
  const [activeSection, setActiveSection] = useState('metadata');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Helper functions
  const addItem = <T extends Record<string, any>>(
    array: T[], 
    setArray: React.Dispatch<React.SetStateAction<T[]>>, 
    defaultItem: T
  ) => {
    setArray([...array, { ...defaultItem }]);
  };

  const removeItem = <T extends Record<string, any>>(
    array: T[], 
    setArray: React.Dispatch<React.SetStateAction<T[]>>, 
    index: number
  ) => {
    const newArray = [...array];
    newArray.splice(index, 1);
    setArray(newArray);
  };

  const updateItem = <T extends Record<string, any>>(
    array: T[], 
    setArray: React.Dispatch<React.SetStateAction<T[]>>, 
    index: number, 
    field: keyof T, 
    value: any
  ) => {
    const newArray = [...array];
    newArray[index] = { ...newArray[index], [field]: value };
    setArray(newArray);
  };

  // Calculate section completion
  const calculateCompletion = (section: string) => {
    switch (section) {
      case 'metadata':
        return hospitalName ? true : false;
      case 'wards':
        return wards.length > 0 && wards.every(ward => ward.name && ward.location);
      case 'labs':
        return labs.length > 0 && labs.every(lab => lab.name && lab.location);
      case 'specialists':
        return alwaysAvailableSpecialists.length > 0 && alwaysAvailableSpecialists.every(spec => spec.type);
      case 'emergency':
        return emergencyProcedures.length > 0 && emergencyProcedures.every(proc => proc.name && proc.initialResponse);
      case 'pharmacy':
        return pharmacyLocations.length > 0 && pharmacyLocations.every(pharm => pharm.name && pharm.location);
      case 'referrals':
        return partnerHospitals.length > 0 && partnerHospitals.every(hosp => hosp.name);
      case 'navigation':
        return accessPoints.length > 0 && accessPoints.every(point => point.name);
      case 'faq':
        return faq.length > 0 && faq.every(item => item.question && item.answer);
      default:
        return false;
    }
  };

  // Form validation
  const validateForm = () => {
    if (!hospitalName) {
      setError("Hospital name is required");
      setActiveSection('metadata');
      return false;
    }
    
    if (wards.length === 0) {
      setError("At least one ward must be added");
      setActiveSection('wards');
      return false;
    }
    
    if (wards.some(ward => !ward.name || !ward.location)) {
      setError("All wards must have a name and location");
      setActiveSection('wards');
      return false;
    }
    
    if (labs.length === 0) {
      setError("At least one lab must be added");
      setActiveSection('labs');
      return false;
    }
    
    if (labs.some(lab => !lab.name || !lab.location)) {
      setError("All labs must have a name and location");
      setActiveSection('labs');
      return false;
    }
    
    if (emergencyProcedures.length === 0) {
      setError("At least one emergency procedure must be added");
      setActiveSection('emergency');
      return false;
    }
    
    if (emergencyProcedures.some(proc => !proc.name || !proc.initialResponse)) {
      setError("All emergency procedures must have a name and initial response");
      setActiveSection('emergency');
      return false;
    }
    
    return true;
  };

  // Calculate overall completion percentage
  const calculateCompletionPercentage = () => {
    const sections = ['metadata', 'wards', 'labs', 'specialists', 'emergency', 'pharmacy', 'referrals', 'navigation', 'faq'];
    const completedSections = sections.filter(calculateCompletion).length;
    return Math.round((completedSections / sections.length) * 100);
  };

  // Generate markdown content
  const generateMarkdown = () => {
    let markdown = '';

    // Metadata is separate from markdown content, but we'll display it in preview
    markdown += `## ${hospitalName || 'Hospital Name'}\n\n`;

    // Wards section
    markdown += '## Hospital Wards\n\n';
    if (wards.length > 0) {
      markdown += '| Ward Name | Location | Head Doctor | Beds | Day Shift | Night Shift |\n';
      markdown += '|-----------|----------|-------------|------|-----------|-------------|\n';
      wards.forEach(ward => {
        markdown += `| ${ward.name} | ${ward.location} | ${ward.head} | ${ward.beds} | ${ward.dayShift} | ${ward.nightShift} |\n`;
      });
    } else {
      markdown += 'No ward information available.\n';
    }
    
    if (referralHospitals.length > 0) {
      markdown += '\n### Specialized Ward Referrals\n\n';
      referralHospitals.forEach(hospital => {
        markdown += `- ${hospital.name}\n`;
      });
    }

    // Labs section
    markdown += '\n## Laboratory Facilities\n\n';
    if (labs.length > 0) {
      markdown += '| Lab Name | Location | Head | Services |\n';
      markdown += '|----------|----------|------|----------|\n';
      labs.forEach(lab => {
        markdown += `| ${lab.name} | ${lab.location} | ${lab.head} | ${lab.services} |\n`;
      });
    } else {
      markdown += 'No laboratory information available.\n';
    }
    
    if (unavailableLabs.length > 0) {
      markdown += '\n### Unavailable Laboratory Services\n\n';
      unavailableLabs.forEach(lab => {
        markdown += `- **${lab.name}**: ${lab.description}. Refer to: ${lab.referral}\n`;
      });
    }

    // Specialists section
    markdown += '\n## Medical Specialists\n\n';
    
    if (alwaysAvailableSpecialists.length > 0) {
      markdown += '### Always Available (24/7)\n\n';
      markdown += '| Specialist Type | Head |\n';
      markdown += '|----------------|------|\n';
      alwaysAvailableSpecialists.forEach(specialist => {
        markdown += `| ${specialist.type} | ${specialist.head} |\n`;
      });
    }
    
    if (scheduledSpecialists.length > 0) {
      markdown += '\n### Scheduled Availability\n\n';
      markdown += '| Specialist Type | Availability | Head | Notes |\n';
      markdown += '|----------------|-------------|------|-------|\n';
      scheduledSpecialists.forEach(specialist => {
        markdown += `| ${specialist.type} | ${specialist.availability} | ${specialist.head} | ${specialist.notes} |\n`;
      });
    }

    // Emergency procedures
    markdown += '\n## Emergency Procedures\n\n';
    emergencyProcedures.forEach(procedure => {
      markdown += `### ${procedure.name}\n\n`;
      markdown += `**Initial Response:** ${procedure.initialResponse}\n\n`;
      markdown += `**Secondary Response:** ${procedure.secondaryResponse}\n\n`;
      markdown += `**Contact:** ${procedure.contact}\n\n`;
    });

    // Pharmacy
    markdown += '\n## Pharmacy & Medication Services\n\n';
    if (pharmacyLocations.length > 0) {
      markdown += '| Pharmacy | Location | Hours | Services |\n';
      markdown += '|----------|----------|-------|----------|\n';
      pharmacyLocations.forEach(pharmacy => {
        markdown += `| ${pharmacy.name} | ${pharmacy.location} | ${pharmacy.hours} | ${pharmacy.services} |\n`;
      });
    }

    // Referrals
    markdown += '\n## Referral and Partner Hospitals\n\n';
    if (partnerHospitals.length > 0) {
      markdown += '| Hospital | Specialization | Contact |\n';
      markdown += '|----------|----------------|--------|\n';
      partnerHospitals.forEach(hospital => {
        markdown += `| ${hospital.name} | ${hospital.specialization} | ${hospital.contact} |\n`;
      });
    }

    // Navigation
    markdown += '\n## Hospital Navigation\n\n';
    
    if (accessPoints.length > 0) {
      markdown += '### Access Points\n\n';
      accessPoints.forEach(point => {
        markdown += `- **${point.name}**: ${point.description}\n`;
      });
    }
    
    if (keyLocations.length > 0) {
      markdown += '\n### Key Locations\n\n';
      keyLocations.forEach(location => {
        markdown += `- **${location.name}**: ${location.description}\n`;
      });
    }

    // FAQ
    markdown += '\n## Frequently Asked Questions\n\n';
    faq.forEach((item, index) => {
      markdown += `### Q: ${item.question}\n\n`;
      markdown += `${item.answer}\n\n`;
    });

    return markdown;
  };

  // Check if scheduled time is valid
  const isScheduledTimeValid = (): boolean => {
    if (activationType !== 'scheduled') return true;
    
    if (!scheduledDate || !scheduledTime) {
      toast.error('Please select both date and time for scheduled activation');
      return false;
    }
    
    const scheduledDateTime = new Date(`${scheduledDate}T${scheduledTime}`);
    const now = new Date();
    
    if (scheduledDateTime <= now) {
      toast.error('Scheduled time must be in the future');
      return false;
    }
    
    return true;
  };

  // Handle immediate activation
  const handleActivateNow = async () => {
    // Validate form before submitting
    if (!validateForm()) {
      return;
    }
    
    setSaving(true);
    
    try {
      // Prepare metadata with current date and authenticated user
      const metadata = {
        last_updated: new Date().toISOString().split('T')[0],
        updated_by: getAdminIdentifier(),
        hospital_name: hospitalName,
        additional_notes: notes
      };
      
      // Create content
      const content = generateMarkdown();

      // Submit to API with is_active set to true
      const response = await fetch('/api/admin/hospital-info/save-structured', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content,
          metadata,
          notes: JSON.stringify({
            wards,
            referralHospitals,
            labs,
            unavailableLabs,
            alwaysAvailableSpecialists,
            scheduledSpecialists,
            emergencyProcedures,
            pharmacyLocations,
            partnerHospitals,
            accessPoints,
            keyLocations,
            faq
          }),
          is_active: true, // Activate immediately
          scheduled_activation_time: null
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Error: ${response.status} ${response.statusText}`);
      }

      toast.success('Hospital information saved and activated successfully');
      setIsActivationOpen(false);
    } catch (err) {
      console.error('Error saving and activating hospital information:', err);
      setError(err instanceof Error ? err.message : 'Failed to save hospital information');
      toast.error('Failed to save and activate hospital information');
    } finally {
      setSaving(false);
    }
  };

  // Handle scheduled activation
  const handleScheduleActivation = async () => {
    if (!isScheduledTimeValid()) return;
    
    // Validate form before submitting
    if (!validateForm()) {
      return;
    }
    
    setSaving(true);
    
    try {
      // Prepare metadata with current date and authenticated user
      const metadata = {
        last_updated: new Date().toISOString().split('T')[0],
        updated_by: getAdminIdentifier(),
        hospital_name: hospitalName,
        additional_notes: notes
      };
      
      // Create content
      const content = generateMarkdown();

      // Prepare scheduled activation time
      const scheduledActivationTime = new Date(`${scheduledDate}T${scheduledTime}:00`).toISOString();

      // Submit to API with scheduled activation time
      const response = await fetch('/api/admin/hospital-info/save-structured', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content,
          metadata,
          notes: JSON.stringify({
            wards,
            referralHospitals,
            labs,
            unavailableLabs,
            alwaysAvailableSpecialists,
            scheduledSpecialists,
            emergencyProcedures,
            pharmacyLocations,
            partnerHospitals,
            accessPoints,
            keyLocations,
            faq
          }),
          is_active: false, // Not active immediately
          scheduled_activation_time: scheduledActivationTime
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Error: ${response.status} ${response.statusText}`);
      }

      toast.success(`Hospital information saved and scheduled for activation on ${scheduledDate} at ${scheduledTime}`);
      setIsActivationOpen(false);
    } catch (err) {
      console.error('Error saving and scheduling hospital information:', err);
      setError(err instanceof Error ? err.message : 'Failed to save hospital information');
      toast.error('Failed to save and schedule hospital information');
    } finally {
      setSaving(false);
    }
  };

  // Regular save without activation
  const handleSaveOnly = async () => {
    setError(null);
    
    // Validate form before submitting
    if (!validateForm()) {
      return;
    }
    
    setSaving(true);
    
    try {
      // Prepare metadata with current date and authenticated user
      const metadata = {
        last_updated: new Date().toISOString().split('T')[0],
        updated_by: getAdminIdentifier(),
        hospital_name: hospitalName,
        additional_notes: notes
      };
      
      // Create content
      const content = generateMarkdown();

      // Submit to API
      const response = await fetch('/api/admin/hospital-info/save-structured', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          content,
          metadata,
          notes: JSON.stringify({
            wards,
            referralHospitals,
            labs,
            unavailableLabs,
            alwaysAvailableSpecialists,
            scheduledSpecialists,
            emergencyProcedures,
            pharmacyLocations,
            partnerHospitals,
            accessPoints,
            keyLocations,
            faq
          }),
          is_active: false,
          scheduled_activation_time: null
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.message || `Error: ${response.status} ${response.statusText}`);
      }

      toast.success('Hospital information saved successfully');
    } catch (err) {
      console.error('Error saving hospital information:', err);
      setError(err instanceof Error ? err.message : 'Failed to save hospital information');
      toast.error('Failed to save hospital information');
    } finally {
      setSaving(false);
    }
  };

  // Handle form submission - replace the existing handleSubmit function
  const handleSubmit = async () => {
    // Validate form before opening the activation modal
    if (!validateForm()) {
      return;
    }
    setIsActivationOpen(true);
  };

  // Download markdown
  const downloadMarkdown = () => {
    const markdown = generateMarkdown();
    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${hospitalName || 'hospital'}_info.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  // Define sections for the sidebar
  const sections = [
    { id: 'metadata', title: 'Metadata', count: 5, isComplete: calculateCompletion('metadata') },
    { id: 'wards', title: 'Wards', count: wards.length, isComplete: calculateCompletion('wards') },
    { id: 'labs', title: 'Labs', count: labs.length, isComplete: calculateCompletion('labs') },
    { id: 'specialists', title: 'Specialists', count: alwaysAvailableSpecialists.length + scheduledSpecialists.length, isComplete: calculateCompletion('specialists') },
    { id: 'emergency', title: 'Emergency', count: emergencyProcedures.length, isComplete: calculateCompletion('emergency') },
    { id: 'pharmacy', title: 'Pharmacy', count: pharmacyLocations.length, isComplete: calculateCompletion('pharmacy') },
    { id: 'referrals', title: 'Referrals', count: partnerHospitals.length, isComplete: calculateCompletion('referrals') },
    { id: 'navigation', title: 'Navigation', count: accessPoints.length + keyLocations.length, isComplete: calculateCompletion('navigation') },
    { id: 'faq', title: 'FAQ', count: faq.length, isComplete: calculateCompletion('faq') }
  ];

  // Preview button handler
  const handlePreviewClick = () => {
    setIsPreviewOpen(true);
  };

  // Render content based on active section
  const renderSectionContent = () => {
    switch (activeSection) {
      case 'metadata':
        return (
          <Card className="bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
            <CardHeader className="py-6 px-6">
              <CardTitle className="text-xl font-semibold">Hospital Information Metadata</CardTitle>
              <CardDescription className="mt-1.5">Basic information about the hospital</CardDescription>
            </CardHeader>
            <CardContent className="px-6 pb-10 pt-0 space-y-6">
              <div>
                <label className="block text-sm font-medium mb-2.5">
                  Hospital Name <span className="text-red-500">*</span>
                </label>
                <Input
                  value={hospitalName}
                  onChange={(e) => setHospitalName(e.target.value)}
                  placeholder="Enter hospital name"
                  className={cn(
                    "w-full",
                    !hospitalName && error && "border-red-500 focus-visible:ring-red-500"
                  )}
                />
                {!hospitalName && error && (
                  <p className="text-red-500 text-sm mt-1.5">Hospital name is required</p>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <label className="block text-sm font-medium mb-2.5">Last Updated</label>
                  <div className="p-2.5 bg-white/50 dark:bg-gray-800/50 border border-white/30 dark:border-gray-700/30 rounded-md text-sm">
                    {new Date().toLocaleDateString()}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Current date</p>
                </div>
                
                <div>
                  <label className="block text-sm font-medium mb-2.5">Updated By</label>
                  <div className="p-2.5 bg-white/50 dark:bg-gray-800/50 border border-white/30 dark:border-gray-700/30 rounded-md text-sm">
                    {getAdminIdentifier()}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Current authenticated admin</p>
                </div>
              </div>
              
              <div className="pb-4">
                <label className="block text-sm font-medium mb-2.5">Additional Notes</label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any additional notes about this hospital information"
                  rows={4}
                  className="w-full resize-none"
                />
              </div>

              <div className="pt-2 text-sm text-gray-500 dark:text-gray-400">
                <p>Fields marked with <span className="text-red-500">*</span> are required</p>
              </div>
            </CardContent>
          </Card>
        );
        
      case 'wards':
        return (
          <>
            <Card className="mb-6 bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
              <CardHeader className="py-6 px-6">
                <CardTitle className="text-xl font-semibold">Hospital Wards</CardTitle>
                <CardDescription className="mt-1.5">Information about hospital wards and their details</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-10 pt-0">
                <div className="space-y-4">
                  <div className="flex justify-end mb-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addItem(wards, setWards, { 
                        name: "", 
                        location: "", 
                        head: "", 
                        beds: "", 
                        dayShift: "", 
                        nightShift: "" 
                      })}
                      className="flex items-center"
                    >
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Add Ward
                    </Button>
                  </div>

                  {wards.length === 0 && error && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-md mb-4">
                      <p>At least one ward must be added</p>
                    </div>
                  )}

                  <Table className={tableStyles.table}>
                    <TableHeader className={tableStyles.tableHeader}>
                      <TableRow className={tableStyles.tableHeaderRow}>
                        <TableHead className={tableStyles.tableHead}>Ward Name <span className="text-red-500">*</span></TableHead>
                        <TableHead className={tableStyles.tableHead}>Location <span className="text-red-500">*</span></TableHead>
                        <TableHead className={tableStyles.tableHead}>Head Doctor</TableHead>
                        <TableHead className={tableStyles.tableHead}>Beds</TableHead>
                        <TableHead className={tableStyles.tableHead}>Day Shift</TableHead>
                        <TableHead className={tableStyles.tableHead}>Night Shift</TableHead>
                        <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {wards.map((ward, index) => (
                        <TableRow key={index} className={tableStyles.tableRow}>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={ward.name} 
                              onChange={(e) => updateItem(wards, setWards, index, 'name', e.target.value)} 
                              placeholder="Ward name"
                              className={cn(
                                "w-full",
                                !ward.name && error && "border-red-500 focus-visible:ring-red-500"
                              )}
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={ward.location} 
                              onChange={(e) => updateItem(wards, setWards, index, 'location', e.target.value)} 
                              placeholder="Location"
                              className={cn(
                                "w-full",
                                !ward.location && error && "border-red-500 focus-visible:ring-red-500"
                              )}
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={ward.head} 
                              onChange={(e) => updateItem(wards, setWards, index, 'head', e.target.value)} 
                              placeholder="Head doctor"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={ward.beds} 
                              onChange={(e) => updateItem(wards, setWards, index, 'beds', e.target.value)} 
                              placeholder="Number of beds"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={ward.dayShift} 
                              onChange={(e) => updateItem(wards, setWards, index, 'dayShift', e.target.value)} 
                              placeholder="Day shift"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={ward.nightShift} 
                              onChange={(e) => updateItem(wards, setWards, index, 'nightShift', e.target.value)} 
                              placeholder="Night shift"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.actionCell}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(wards, setWards, index)}
                              className={tableStyles.deleteButton}
                              disabled={wards.length <= 1}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  
                  <div className="pt-2 text-sm text-gray-500 dark:text-gray-400">
                    <p>Fields marked with <span className="text-red-500">*</span> are required</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
              <CardHeader className="py-6 px-6">
                <CardTitle className="text-xl font-semibold">Referral Information for Specialized Wards</CardTitle>
                <CardDescription className="mt-1.5">For specialized wards not available in our hospital</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-10 pt-0">
                <div className="space-y-4">
                  <div className="flex justify-end mb-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addItem(referralHospitals, setReferralHospitals, { name: "" })}
                      className="flex items-center"
                    >
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Add Referral Hospital
                    </Button>
                  </div>

                  <Table className={tableStyles.table}>
                    <TableHeader className={tableStyles.tableHeader}>
                      <TableRow className={tableStyles.tableHeaderRow}>
                        <TableHead className={tableStyles.tableHead}>Hospital Name</TableHead>
                        <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {referralHospitals.map((hospital, index) => (
                        <TableRow key={index} className={tableStyles.tableRow}>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={hospital.name} 
                              onChange={(e) => updateItem(referralHospitals, setReferralHospitals, index, 'name', e.target.value)} 
                              placeholder="Hospital name"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.actionCell}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(referralHospitals, setReferralHospitals, index)}
                              className={tableStyles.deleteButton}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </>
        );
        
      case 'labs':
        return (
          <>
            <Card className="mb-6 bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
              <CardHeader className="py-6 px-6">
                <CardTitle className="text-xl font-semibold">Laboratory Facilities</CardTitle>
                <CardDescription className="mt-1.5">Information about laboratory facilities and services</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-10 pt-0">
                <div className="space-y-4">
                  <div className="flex justify-end mb-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addItem(labs, setLabs, { 
                        name: "", 
                        location: "", 
                        head: "", 
                        services: "" 
                      })}
                      className="flex items-center"
                    >
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Add Lab
                    </Button>
                  </div>

                  {labs.length === 0 && error && (
                    <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-md mb-4">
                      <p>At least one lab must be added</p>
                    </div>
                  )}

                  <Table className={tableStyles.table}>
                    <TableHeader className={tableStyles.tableHeader}>
                      <TableRow className={tableStyles.tableHeaderRow}>
                        <TableHead className={tableStyles.tableHead}>Lab Name <span className="text-red-500">*</span></TableHead>
                        <TableHead className={tableStyles.tableHead}>Location <span className="text-red-500">*</span></TableHead>
                        <TableHead className={tableStyles.tableHead}>Head</TableHead>
                        <TableHead className={tableStyles.tableHead}>Services</TableHead>
                        <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {labs.map((lab, index) => (
                        <TableRow key={index} className={tableStyles.tableRow}>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={lab.name} 
                              onChange={(e) => updateItem(labs, setLabs, index, 'name', e.target.value)} 
                              placeholder="Lab name"
                              className={cn(
                                "w-full",
                                !lab.name && error && "border-red-500 focus-visible:ring-red-500"
                              )}
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={lab.location} 
                              onChange={(e) => updateItem(labs, setLabs, index, 'location', e.target.value)} 
                              placeholder="Location"
                              className={cn(
                                "w-full",
                                !lab.location && error && "border-red-500 focus-visible:ring-red-500"
                              )}
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={lab.head} 
                              onChange={(e) => updateItem(labs, setLabs, index, 'head', e.target.value)} 
                              placeholder="Head doctor"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={lab.services} 
                              onChange={(e) => updateItem(labs, setLabs, index, 'services', e.target.value)} 
                              placeholder="Services provided"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.actionCell}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(labs, setLabs, index)}
                              className={tableStyles.deleteButton}
                              disabled={labs.length <= 1}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  
                  <div className="pt-2 text-sm text-gray-500 dark:text-gray-400">
                    <p>Fields marked with <span className="text-red-500">*</span> are required</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
              <CardHeader className="py-6 px-6">
                <CardTitle className="text-xl font-semibold">Unavailable Laboratory Services</CardTitle>
                <CardDescription className="mt-1.5">Labs we don't have and where to refer patients</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-10 pt-0">
                <div className="space-y-4">
                  <div className="flex justify-end mb-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addItem(unavailableLabs, setUnavailableLabs, { 
                        name: "", 
                        description: "", 
                        referral: ""
                      })}
                      className="flex items-center"
                    >
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Add Unavailable Lab
                    </Button>
                  </div>

                  <Table className={tableStyles.table}>
                    <TableHeader className={tableStyles.tableHeader}>
                      <TableRow className={tableStyles.tableHeaderRow}>
                        <TableHead className={tableStyles.tableHead}>Lab Name</TableHead>
                        <TableHead className={tableStyles.tableHead}>Description</TableHead>
                        <TableHead className={tableStyles.tableHead}>Referral To</TableHead>
                        <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unavailableLabs.map((lab, index) => (
                        <TableRow key={index} className={tableStyles.tableRow}>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={lab.name} 
                              onChange={(e) => updateItem(unavailableLabs, setUnavailableLabs, index, 'name', e.target.value)} 
                              placeholder="Lab name"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={lab.description} 
                              onChange={(e) => updateItem(unavailableLabs, setUnavailableLabs, index, 'description', e.target.value)} 
                              placeholder="Description"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={lab.referral} 
                              onChange={(e) => updateItem(unavailableLabs, setUnavailableLabs, index, 'referral', e.target.value)} 
                              placeholder="Referral location"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.actionCell}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(unavailableLabs, setUnavailableLabs, index)}
                              className={tableStyles.deleteButton}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </>
        );
        
      case 'specialists':
        return (
          <>
            <Card className="mb-6 bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
              <CardHeader className="py-6 px-6">
                <CardTitle className="text-xl font-semibold">Always Available Specialists (24/7)</CardTitle>
                <CardDescription className="mt-1.5">Specialists that are available at all times</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-10 pt-0">
                <div className="space-y-4">
                  <div className="flex justify-end mb-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addItem(alwaysAvailableSpecialists, setAlwaysAvailableSpecialists, { 
                        type: "", 
                        head: "" 
                      })}
                      className="flex items-center"
                    >
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Add Specialist Type
                    </Button>
                  </div>

                  <Table className={tableStyles.table}>
                    <TableHeader className={tableStyles.tableHeader}>
                      <TableRow className={tableStyles.tableHeaderRow}>
                        <TableHead className={tableStyles.tableHead}>Specialist Type</TableHead>
                        <TableHead className={tableStyles.tableHead}>Head</TableHead>
                        <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {alwaysAvailableSpecialists.map((specialist, index) => (
                        <TableRow key={index} className={tableStyles.tableRow}>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={specialist.type} 
                              onChange={(e) => updateItem(alwaysAvailableSpecialists, setAlwaysAvailableSpecialists, index, 'type', e.target.value)} 
                              placeholder="Type of specialist"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={specialist.head} 
                              onChange={(e) => updateItem(alwaysAvailableSpecialists, setAlwaysAvailableSpecialists, index, 'head', e.target.value)} 
                              placeholder="Head doctor"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.actionCell}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(alwaysAvailableSpecialists, setAlwaysAvailableSpecialists, index)}
                              className={tableStyles.deleteButton}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
              <CardHeader className="py-6 px-6">
                <CardTitle className="text-xl font-semibold">Scheduled Specialists</CardTitle>
                <CardDescription className="mt-1.5">Specialists available on a scheduled basis</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-10 pt-0">
                <div className="space-y-4">
                  <div className="flex justify-end mb-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addItem(scheduledSpecialists, setScheduledSpecialists, { 
                        type: "", 
                        availability: "", 
                        head: "", 
                        notes: "" 
                      })}
                      className="flex items-center"
                    >
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Add Scheduled Specialist
                    </Button>
                  </div>

                  <Table className={tableStyles.table}>
                    <TableHeader className={tableStyles.tableHeader}>
                      <TableRow className={tableStyles.tableHeaderRow}>
                        <TableHead className={tableStyles.tableHead}>Specialist Type</TableHead>
                        <TableHead className={tableStyles.tableHead}>Availability</TableHead>
                        <TableHead className={tableStyles.tableHead}>Head</TableHead>
                        <TableHead className={tableStyles.tableHead}>Notes</TableHead>
                        <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scheduledSpecialists.map((specialist, index) => (
                        <TableRow key={index} className={tableStyles.tableRow}>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={specialist.type} 
                              onChange={(e) => updateItem(scheduledSpecialists, setScheduledSpecialists, index, 'type', e.target.value)} 
                              placeholder="Type of specialist"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={specialist.availability} 
                              onChange={(e) => updateItem(scheduledSpecialists, setScheduledSpecialists, index, 'availability', e.target.value)} 
                              placeholder="e.g., Monday to Friday"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={specialist.head} 
                              onChange={(e) => updateItem(scheduledSpecialists, setScheduledSpecialists, index, 'head', e.target.value)} 
                              placeholder="Head doctor"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={specialist.notes} 
                              onChange={(e) => updateItem(scheduledSpecialists, setScheduledSpecialists, index, 'notes', e.target.value)} 
                              placeholder="Additional notes"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.actionCell}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(scheduledSpecialists, setScheduledSpecialists, index)}
                              className={tableStyles.deleteButton}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </>
        );
        
      case 'emergency':
        return (
          <Card className="bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
            <CardHeader className="py-6 px-6">
              <CardTitle className="text-xl font-semibold">Emergency Procedures</CardTitle>
              <CardDescription className="mt-1.5">Information about handling priority cases</CardDescription>
            </CardHeader>
            <CardContent className="px-6 pb-10 pt-0">
              <div className="space-y-4">
                <div className="flex justify-end mb-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addItem(emergencyProcedures, setEmergencyProcedures, { 
                      name: "", 
                      initialResponse: "", 
                      secondaryResponse: "",
                      contact: "" 
                    })}
                    className="flex items-center"
                  >
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Emergency Procedure
                  </Button>
                </div>

                {emergencyProcedures.length === 0 && error && (
                  <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-md mb-4">
                    <p>At least one emergency procedure must be added</p>
                  </div>
                )}

                {emergencyProcedures.map((procedure, index) => (
                  <Card key={index} className="border border-white/20 dark:border-white/5 p-5 mb-5 bg-white/30 dark:bg-gray-800/20 shadow-sm">
                    <div className="flex justify-between items-center mb-5 border-b pb-3 border-gray-100 dark:border-gray-700/20">
                      <h3 className="font-medium text-base">Procedure {index + 1}</h3>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => removeItem(emergencyProcedures, setEmergencyProcedures, index)}
                        className={tableStyles.deleteButton}
                        disabled={emergencyProcedures.length <= 1}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="space-y-4 pb-2">
                      <div>
                        <label className="block text-sm font-medium mb-2.5">
                          Name/Type <span className="text-red-500">*</span>
                        </label>
                        <Input 
                          value={procedure.name} 
                          onChange={(e) => updateItem(emergencyProcedures, setEmergencyProcedures, index, 'name', e.target.value)} 
                          placeholder="e.g., Heart Attacks & Trauma Cases"
                          className={cn(
                            "w-full",
                            !procedure.name && error && "border-red-500 focus-visible:ring-red-500"
                          )}
                        />
                        {!procedure.name && error && (
                          <p className="text-red-500 text-sm mt-1.5">Procedure name is required</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2.5">
                          Initial Response <span className="text-red-500">*</span>
                        </label>
                        <Textarea 
                          value={procedure.initialResponse} 
                          onChange={(e) => updateItem(emergencyProcedures, setEmergencyProcedures, index, 'initialResponse', e.target.value)} 
                          placeholder="Immediate steps to take"
                          rows={2}
                          className={cn(
                            "w-full resize-none",
                            !procedure.initialResponse && error && "border-red-500 focus-visible:ring-red-500"
                          )}
                        />
                        {!procedure.initialResponse && error && (
                          <p className="text-red-500 text-sm mt-1.5">Initial response is required</p>
                        )}
                      </div>
                      <div>
                        <label className="block text-sm font-medium mb-2.5">Secondary Response</label>
                        <Textarea 
                          value={procedure.secondaryResponse} 
                          onChange={(e) => updateItem(emergencyProcedures, setEmergencyProcedures, index, 'secondaryResponse', e.target.value)} 
                          placeholder="Follow-up steps"
                          rows={2}
                          className="w-full resize-none"
                        />
                      </div>
                      <div className="pb-2">
                        <label className="block text-sm font-medium mb-2.5">Contact Information</label>
                        <Input 
                          value={procedure.contact} 
                          onChange={(e) => updateItem(emergencyProcedures, setEmergencyProcedures, index, 'contact', e.target.value)} 
                          placeholder="Who to contact"
                          className="w-full"
                        />
                      </div>
                    </div>
                  </Card>
                ))}
                
                <div className="pt-2 text-sm text-gray-500 dark:text-gray-400">
                  <p>Fields marked with <span className="text-red-500">*</span> are required</p>
                </div>
              </div>
            </CardContent>
          </Card>
        );
        
      case 'pharmacy':
        return (
          <Card className="bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
            <CardHeader className="py-6 px-6">
              <CardTitle className="text-xl font-semibold">Pharmacy & Medication Services</CardTitle>
              <CardDescription className="mt-1.5">Information about pharmacy locations and hours</CardDescription>
            </CardHeader>
            <CardContent className="px-6 pb-10 pt-0">
              <div className="space-y-4">
                <div className="flex justify-end mb-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addItem(pharmacyLocations, setPharmacyLocations, { 
                      name: "", 
                      location: "", 
                      hours: "",
                      services: "" 
                    })}
                    className="flex items-center"
                  >
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Pharmacy Location
                  </Button>
                </div>

                <Table className={tableStyles.table}>
                  <TableHeader className={tableStyles.tableHeader}>
                    <TableRow className={tableStyles.tableHeaderRow}>
                      <TableHead className={tableStyles.tableHead}>Name</TableHead>
                      <TableHead className={tableStyles.tableHead}>Location</TableHead>
                      <TableHead className={tableStyles.tableHead}>Hours</TableHead>
                      <TableHead className={tableStyles.tableHead}>Services</TableHead>
                      <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pharmacyLocations.map((pharmacy, index) => (
                      <TableRow key={index} className={tableStyles.tableRow}>
                        <TableCell className={tableStyles.tableCell}>
                          <Input 
                            value={pharmacy.name} 
                            onChange={(e) => updateItem(pharmacyLocations, setPharmacyLocations, index, 'name', e.target.value)} 
                            placeholder="Pharmacy name"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className={tableStyles.tableCell}>
                          <Input 
                            value={pharmacy.location} 
                            onChange={(e) => updateItem(pharmacyLocations, setPharmacyLocations, index, 'location', e.target.value)} 
                            placeholder="Location"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className={tableStyles.tableCell}>
                          <Input 
                            value={pharmacy.hours} 
                            onChange={(e) => updateItem(pharmacyLocations, setPharmacyLocations, index, 'hours', e.target.value)} 
                            placeholder="e.g., Open 24/7"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className={tableStyles.tableCell}>
                          <Input 
                            value={pharmacy.services} 
                            onChange={(e) => updateItem(pharmacyLocations, setPharmacyLocations, index, 'services', e.target.value)} 
                            placeholder="Services provided"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className={tableStyles.actionCell}>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => removeItem(pharmacyLocations, setPharmacyLocations, index)}
                            className={tableStyles.deleteButton}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        );
        
      case 'referrals':
        return (
          <Card className="bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
            <CardHeader className="py-6 px-6">
              <CardTitle className="text-xl font-semibold">Referral and Partner Hospitals</CardTitle>
              <CardDescription className="mt-1.5">Information about specialized services partners</CardDescription>
            </CardHeader>
            <CardContent className="px-6 pb-10 pt-0">
              <div className="space-y-4">
                <div className="flex justify-end mb-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addItem(partnerHospitals, setPartnerHospitals, { 
                      name: "", 
                      specialization: "", 
                      contact: ""
                    })}
                    className="flex items-center"
                  >
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add Partner Hospital
                  </Button>
                </div>

                <Table className={tableStyles.table}>
                  <TableHeader className={tableStyles.tableHeader}>
                    <TableRow className={tableStyles.tableHeaderRow}>
                      <TableHead className={tableStyles.tableHead}>Hospital Name</TableHead>
                      <TableHead className={tableStyles.tableHead}>Specialization</TableHead>
                      <TableHead className={tableStyles.tableHead}>Contact</TableHead>
                      <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {partnerHospitals.map((hospital, index) => (
                      <TableRow key={index} className={tableStyles.tableRow}>
                        <TableCell className={tableStyles.tableCell}>
                          <Input 
                            value={hospital.name} 
                            onChange={(e) => updateItem(partnerHospitals, setPartnerHospitals, index, 'name', e.target.value)} 
                            placeholder="Hospital name"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className={tableStyles.tableCell}>
                          <Input 
                            value={hospital.specialization} 
                            onChange={(e) => updateItem(partnerHospitals, setPartnerHospitals, index, 'specialization', e.target.value)} 
                            placeholder="Specialization"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className={tableStyles.tableCell}>
                          <Input 
                            value={hospital.contact} 
                            onChange={(e) => updateItem(partnerHospitals, setPartnerHospitals, index, 'contact', e.target.value)} 
                            placeholder="Contact information"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className={tableStyles.actionCell}>
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => removeItem(partnerHospitals, setPartnerHospitals, index)}
                            className={tableStyles.deleteButton}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        );
        
      case 'navigation':
        return (
          <>
            <Card className="mb-6 bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
              <CardHeader className="py-6 px-6">
                <CardTitle className="text-xl font-semibold">Hospital Access Points</CardTitle>
                <CardDescription className="mt-1.5">Main entrances and access points to the hospital</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-10 pt-0">
                <div className="space-y-4">
                  <div className="flex justify-end mb-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addItem(accessPoints, setAccessPoints, { 
                        name: "", 
                        description: ""
                      })}
                      className="flex items-center"
                    >
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Add Access Point
                    </Button>
                  </div>

                  <Table className={tableStyles.table}>
                    <TableHeader className={tableStyles.tableHeader}>
                      <TableRow className={tableStyles.tableHeaderRow}>
                        <TableHead className={tableStyles.tableHead}>Name</TableHead>
                        <TableHead className={tableStyles.tableHead}>Description</TableHead>
                        <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {accessPoints.map((point, index) => (
                        <TableRow key={index} className={tableStyles.tableRow}>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={point.name} 
                              onChange={(e) => updateItem(accessPoints, setAccessPoints, index, 'name', e.target.value)} 
                              placeholder="Access point name"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={point.description} 
                              onChange={(e) => updateItem(accessPoints, setAccessPoints, index, 'description', e.target.value)} 
                              placeholder="Description"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.actionCell}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(accessPoints, setAccessPoints, index)}
                              className={tableStyles.deleteButton}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>

            <Card className="bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
              <CardHeader className="py-6 px-6">
                <CardTitle className="text-xl font-semibold">Key Locations</CardTitle>
                <CardDescription className="mt-1.5">Important locations within the hospital</CardDescription>
              </CardHeader>
              <CardContent className="px-6 pb-10 pt-0">
                <div className="space-y-4">
                  <div className="flex justify-end mb-3">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => addItem(keyLocations, setKeyLocations, { 
                        name: "", 
                        description: ""
                      })}
                      className="flex items-center"
                    >
                      <PlusCircle className="mr-2 h-4 w-4" />
                      Add Key Location
                    </Button>
                  </div>

                  <Table className={tableStyles.table}>
                    <TableHeader className={tableStyles.tableHeader}>
                      <TableRow className={tableStyles.tableHeaderRow}>
                        <TableHead className={tableStyles.tableHead}>Name</TableHead>
                        <TableHead className={tableStyles.tableHead}>Description</TableHead>
                        <TableHead className={tableStyles.tableHead}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {keyLocations.map((location, index) => (
                        <TableRow key={index} className={tableStyles.tableRow}>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={location.name} 
                              onChange={(e) => updateItem(keyLocations, setKeyLocations, index, 'name', e.target.value)} 
                              placeholder="Location name"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.tableCell}>
                            <Input 
                              value={location.description} 
                              onChange={(e) => updateItem(keyLocations, setKeyLocations, index, 'description', e.target.value)} 
                              placeholder="Description"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className={tableStyles.actionCell}>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(keyLocations, setKeyLocations, index)}
                              className={tableStyles.deleteButton}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </CardContent>
            </Card>
          </>
        );
        
      case 'faq':
        return (
          <Card className="bg-white/60 dark:bg-gray-800/30 border-white/20 dark:border-white/5 shadow-sm">
            <CardHeader className="py-6 px-6">
              <CardTitle className="text-xl font-semibold">Frequently Asked Questions</CardTitle>
              <CardDescription className="mt-1.5">Common questions and answers for patients</CardDescription>
            </CardHeader>
            <CardContent className="px-6 pb-10 pt-0">
              <div className="space-y-4">
                <div className="flex justify-end mb-3">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => addItem(faq, setFaq, { 
                      question: "", 
                      answer: ""
                    })}
                    className="flex items-center"
                  >
                    <PlusCircle className="mr-2 h-4 w-4" />
                    Add FAQ Item
                  </Button>
                </div>

                {faq.map((item, index) => (
                  <Card key={index} className="border border-white/20 dark:border-white/5 p-5 mb-5 bg-white/30 dark:bg-gray-800/20 shadow-sm">
                    <div className="flex justify-between items-center mb-5 border-b pb-3 border-gray-100 dark:border-gray-700/20">
                      <h3 className="font-medium text-base">FAQ #{index + 1}</h3>
                      <Button 
                        variant="ghost" 
                        size="sm"
                        onClick={() => removeItem(faq, setFaq, index)}
                        className={tableStyles.deleteButton}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    <div className="space-y-4 pb-2">
                      <div>
                        <label className="block text-sm font-medium mb-2.5">Question</label>
                        <Input 
                          value={item.question} 
                          onChange={(e) => updateItem(faq, setFaq, index, 'question', e.target.value)} 
                          placeholder="Enter question"
                          className="w-full"
                        />
                      </div>
                      <div className="pb-2">
                        <label className="block text-sm font-medium mb-2.5">Answer</label>
                        <Textarea 
                          value={item.answer} 
                          onChange={(e) => updateItem(faq, setFaq, index, 'answer', e.target.value)} 
                          placeholder="Enter answer"
                          rows={3}
                          className="w-full resize-none"
                        />
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        );
        
      default:
        return <div>Select a section from the sidebar to edit</div>;
    }
  };

  return (
    <>
      <DashboardLayout
        sections={sections}
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        completionPercentage={calculateCompletionPercentage()}
        onSave={handleSubmit}
        onPreviewToggle={handlePreviewClick}
        onDownload={downloadMarkdown}
        isSaving={saving}
        saveButtonText="Activate" // Change "Save Changes" to "Activate"
      >
        {error && <Alert message={error} />}
        
        <div className="mb-4 flex justify-end">
          <Button 
            variant="outline" 
            onClick={handleSaveOnly} 
            className="flex items-center gap-2"
            disabled={saving}
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            <span>Save Only</span>
          </Button>
        </div>
        
        {renderSectionContent()}
      </DashboardLayout>
      
      <PreviewModal 
        content={generateMarkdown()} 
        isOpen={isPreviewOpen} 
        onClose={() => setIsPreviewOpen(false)} 
      />
      
      {/* Activation Modal */}
      {isActivationOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex justify-center items-center p-4 overflow-hidden">
          <div className="w-full max-w-2xl bg-white dark:bg-gray-800 rounded-lg shadow-xl flex flex-col">
            <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-gray-700">
              <h2 className="text-xl font-semibold">Activate Hospital Information</h2>
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={() => setIsActivationOpen(false)} 
                className="h-8 px-2"
                disabled={saving}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            
            <ActivationOptions 
              activationType={activationType}
              setActivationType={setActivationType}
              scheduledDate={scheduledDate}
              setScheduledDate={setScheduledDate}
              scheduledTime={scheduledTime}
              setScheduledTime={setScheduledTime}
              onActivate={handleActivateNow}
              onSchedule={handleScheduleActivation}
              isProcessing={saving}
            />
          </div>
        </div>
      )}
    </>
  );
} 