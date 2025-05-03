'use client';

import { useState, useEffect } from 'react';
// Replace sonner with a simple notification function
import ReactMarkdown from 'react-markdown';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { PlusCircle, Trash2, Loader2, AlertCircle } from 'lucide-react';
import { DashboardLayout } from './dashboard-layout';
import { cn } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';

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

export default function HospitalInfoForm() {
  // Get authenticated user
  const { user, profile } = useAuth();
  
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
  const [showPreview, setShowPreview] = useState(false);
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

  // Handle form submission
  const handleSubmit = async () => {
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

                  <Table className="border rounded-md overflow-hidden">
                    <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                      <TableRow>
                        <TableHead className="font-semibold py-3">Ward Name <span className="text-red-500">*</span></TableHead>
                        <TableHead className="font-semibold py-3">Location <span className="text-red-500">*</span></TableHead>
                        <TableHead className="font-semibold py-3">Head Doctor</TableHead>
                        <TableHead className="font-semibold py-3">Beds</TableHead>
                        <TableHead className="font-semibold py-3">Day Shift</TableHead>
                        <TableHead className="font-semibold py-3">Night Shift</TableHead>
                        <TableHead className="font-semibold py-3 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {wards.map((ward, index) => (
                        <TableRow key={index}>
                          <TableCell className="p-2">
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
                          <TableCell className="p-2">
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
                          <TableCell className="p-2">
                            <Input 
                              value={ward.head} 
                              onChange={(e) => updateItem(wards, setWards, index, 'head', e.target.value)} 
                              placeholder="Head doctor"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={ward.beds} 
                              onChange={(e) => updateItem(wards, setWards, index, 'beds', e.target.value)} 
                              placeholder="Number of beds"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={ward.dayShift} 
                              onChange={(e) => updateItem(wards, setWards, index, 'dayShift', e.target.value)} 
                              placeholder="Day shift"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={ward.nightShift} 
                              onChange={(e) => updateItem(wards, setWards, index, 'nightShift', e.target.value)} 
                              placeholder="Night shift"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2 text-right">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(wards, setWards, index)}
                              className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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

                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Hospital Name</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {referralHospitals.map((hospital, index) => (
                        <TableRow key={index}>
                          <TableCell>
                            <Input 
                              value={hospital.name} 
                              onChange={(e) => updateItem(referralHospitals, setReferralHospitals, index, 'name', e.target.value)} 
                              placeholder="Hospital name"
                            />
                          </TableCell>
                          <TableCell>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(referralHospitals, setReferralHospitals, index)}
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

                  <Table className="border rounded-md overflow-hidden">
                    <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                      <TableRow>
                        <TableHead className="font-semibold py-3">Lab Name <span className="text-red-500">*</span></TableHead>
                        <TableHead className="font-semibold py-3">Location <span className="text-red-500">*</span></TableHead>
                        <TableHead className="font-semibold py-3">Head</TableHead>
                        <TableHead className="font-semibold py-3">Services</TableHead>
                        <TableHead className="font-semibold py-3 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {labs.map((lab, index) => (
                        <TableRow key={index}>
                          <TableCell className="p-2">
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
                          <TableCell className="p-2">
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
                          <TableCell className="p-2">
                            <Input 
                              value={lab.head} 
                              onChange={(e) => updateItem(labs, setLabs, index, 'head', e.target.value)} 
                              placeholder="Head doctor"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={lab.services} 
                              onChange={(e) => updateItem(labs, setLabs, index, 'services', e.target.value)} 
                              placeholder="Services provided"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2 text-right">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(labs, setLabs, index)}
                              className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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

                  <Table className="border rounded-md overflow-hidden">
                    <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                      <TableRow>
                        <TableHead className="font-semibold py-3">Lab Name</TableHead>
                        <TableHead className="font-semibold py-3">Description</TableHead>
                        <TableHead className="font-semibold py-3">Referral To</TableHead>
                        <TableHead className="font-semibold py-3 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unavailableLabs.map((lab, index) => (
                        <TableRow key={index}>
                          <TableCell className="p-2">
                            <Input 
                              value={lab.name} 
                              onChange={(e) => updateItem(unavailableLabs, setUnavailableLabs, index, 'name', e.target.value)} 
                              placeholder="Lab name"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={lab.description} 
                              onChange={(e) => updateItem(unavailableLabs, setUnavailableLabs, index, 'description', e.target.value)} 
                              placeholder="Description"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={lab.referral} 
                              onChange={(e) => updateItem(unavailableLabs, setUnavailableLabs, index, 'referral', e.target.value)} 
                              placeholder="Referral location"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2 text-right">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(unavailableLabs, setUnavailableLabs, index)}
                              className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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

                  <Table className="border rounded-md overflow-hidden">
                    <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                      <TableRow>
                        <TableHead className="font-semibold py-3">Specialist Type</TableHead>
                        <TableHead className="font-semibold py-3">Head</TableHead>
                        <TableHead className="font-semibold py-3 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {alwaysAvailableSpecialists.map((specialist, index) => (
                        <TableRow key={index}>
                          <TableCell className="p-2">
                            <Input 
                              value={specialist.type} 
                              onChange={(e) => updateItem(alwaysAvailableSpecialists, setAlwaysAvailableSpecialists, index, 'type', e.target.value)} 
                              placeholder="Type of specialist"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={specialist.head} 
                              onChange={(e) => updateItem(alwaysAvailableSpecialists, setAlwaysAvailableSpecialists, index, 'head', e.target.value)} 
                              placeholder="Head doctor"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2 text-right">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(alwaysAvailableSpecialists, setAlwaysAvailableSpecialists, index)}
                              className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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

                  <Table className="border rounded-md overflow-hidden">
                    <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                      <TableRow>
                        <TableHead className="font-semibold py-3">Specialist Type</TableHead>
                        <TableHead className="font-semibold py-3">Availability</TableHead>
                        <TableHead className="font-semibold py-3">Head</TableHead>
                        <TableHead className="font-semibold py-3">Notes</TableHead>
                        <TableHead className="font-semibold py-3 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {scheduledSpecialists.map((specialist, index) => (
                        <TableRow key={index}>
                          <TableCell className="p-2">
                            <Input 
                              value={specialist.type} 
                              onChange={(e) => updateItem(scheduledSpecialists, setScheduledSpecialists, index, 'type', e.target.value)} 
                              placeholder="Type of specialist"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={specialist.availability} 
                              onChange={(e) => updateItem(scheduledSpecialists, setScheduledSpecialists, index, 'availability', e.target.value)} 
                              placeholder="e.g., Monday to Friday"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={specialist.head} 
                              onChange={(e) => updateItem(scheduledSpecialists, setScheduledSpecialists, index, 'head', e.target.value)} 
                              placeholder="Head doctor"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={specialist.notes} 
                              onChange={(e) => updateItem(scheduledSpecialists, setScheduledSpecialists, index, 'notes', e.target.value)} 
                              placeholder="Additional notes"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2 text-right">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(scheduledSpecialists, setScheduledSpecialists, index)}
                              className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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
                        className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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

                <Table className="border rounded-md overflow-hidden">
                  <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                    <TableRow>
                      <TableHead className="font-semibold py-3">Name</TableHead>
                      <TableHead className="font-semibold py-3">Location</TableHead>
                      <TableHead className="font-semibold py-3">Hours</TableHead>
                      <TableHead className="font-semibold py-3">Services</TableHead>
                      <TableHead className="font-semibold py-3 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pharmacyLocations.map((pharmacy, index) => (
                      <TableRow key={index}>
                        <TableCell className="p-2">
                          <Input 
                            value={pharmacy.name} 
                            onChange={(e) => updateItem(pharmacyLocations, setPharmacyLocations, index, 'name', e.target.value)} 
                            placeholder="Pharmacy name"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input 
                            value={pharmacy.location} 
                            onChange={(e) => updateItem(pharmacyLocations, setPharmacyLocations, index, 'location', e.target.value)} 
                            placeholder="Location"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input 
                            value={pharmacy.hours} 
                            onChange={(e) => updateItem(pharmacyLocations, setPharmacyLocations, index, 'hours', e.target.value)} 
                            placeholder="e.g., Open 24/7"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input 
                            value={pharmacy.services} 
                            onChange={(e) => updateItem(pharmacyLocations, setPharmacyLocations, index, 'services', e.target.value)} 
                            placeholder="Services provided"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className="p-2 text-right">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => removeItem(pharmacyLocations, setPharmacyLocations, index)}
                            className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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

                <Table className="border rounded-md overflow-hidden">
                  <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                    <TableRow>
                      <TableHead className="font-semibold py-3">Hospital Name</TableHead>
                      <TableHead className="font-semibold py-3">Specialization</TableHead>
                      <TableHead className="font-semibold py-3">Contact</TableHead>
                      <TableHead className="font-semibold py-3 text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {partnerHospitals.map((hospital, index) => (
                      <TableRow key={index}>
                        <TableCell className="p-2">
                          <Input 
                            value={hospital.name} 
                            onChange={(e) => updateItem(partnerHospitals, setPartnerHospitals, index, 'name', e.target.value)} 
                            placeholder="Hospital name"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input 
                            value={hospital.specialization} 
                            onChange={(e) => updateItem(partnerHospitals, setPartnerHospitals, index, 'specialization', e.target.value)} 
                            placeholder="Specialization"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className="p-2">
                          <Input 
                            value={hospital.contact} 
                            onChange={(e) => updateItem(partnerHospitals, setPartnerHospitals, index, 'contact', e.target.value)} 
                            placeholder="Contact information"
                            className="w-full"
                          />
                        </TableCell>
                        <TableCell className="p-2 text-right">
                          <Button 
                            variant="ghost" 
                            size="sm"
                            onClick={() => removeItem(partnerHospitals, setPartnerHospitals, index)}
                            className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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

                  <Table className="border rounded-md overflow-hidden">
                    <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                      <TableRow>
                        <TableHead className="font-semibold py-3">Name</TableHead>
                        <TableHead className="font-semibold py-3">Description</TableHead>
                        <TableHead className="font-semibold py-3 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {accessPoints.map((point, index) => (
                        <TableRow key={index}>
                          <TableCell className="p-2">
                            <Input 
                              value={point.name} 
                              onChange={(e) => updateItem(accessPoints, setAccessPoints, index, 'name', e.target.value)} 
                              placeholder="Access point name"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={point.description} 
                              onChange={(e) => updateItem(accessPoints, setAccessPoints, index, 'description', e.target.value)} 
                              placeholder="Description"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2 text-right">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(accessPoints, setAccessPoints, index)}
                              className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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

                  <Table className="border rounded-md overflow-hidden">
                    <TableHeader className="bg-slate-50 dark:bg-slate-800/50">
                      <TableRow>
                        <TableHead className="font-semibold py-3">Name</TableHead>
                        <TableHead className="font-semibold py-3">Description</TableHead>
                        <TableHead className="font-semibold py-3 text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {keyLocations.map((location, index) => (
                        <TableRow key={index}>
                          <TableCell className="p-2">
                            <Input 
                              value={location.name} 
                              onChange={(e) => updateItem(keyLocations, setKeyLocations, index, 'name', e.target.value)} 
                              placeholder="Location name"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2">
                            <Input 
                              value={location.description} 
                              onChange={(e) => updateItem(keyLocations, setKeyLocations, index, 'description', e.target.value)} 
                              placeholder="Description"
                              className="w-full"
                            />
                          </TableCell>
                          <TableCell className="p-2 text-right">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => removeItem(keyLocations, setKeyLocations, index)}
                              className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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
                        className="p-1.5 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-900/20"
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
    <DashboardLayout
      sections={sections}
      activeSection={activeSection}
      onSectionChange={setActiveSection}
      completionPercentage={calculateCompletionPercentage()}
      onSave={handleSubmit}
      onPreviewToggle={() => setShowPreview(!showPreview)}
      onDownload={downloadMarkdown}
      showPreview={showPreview}
      isSaving={saving}
      previewContent={
        <div className="space-y-8 pb-4">
          <div className="border border-white/20 dark:border-white/5 rounded-md p-5 mb-6 text-xs font-mono bg-white/30 dark:bg-gray-800/20 overflow-auto max-h-[300px] whitespace-pre-wrap shadow-sm">
            {generateMarkdown()}
          </div>
          
          <h3 className="font-semibold text-lg mb-4">Rendered Preview</h3>
          <div className="border border-white/20 dark:border-white/5 rounded-md p-5 overflow-auto max-h-[400px] prose prose-sm bg-white/30 dark:bg-gray-800/20 shadow-sm">
            <ReactMarkdown>{generateMarkdown()}</ReactMarkdown>
          </div>
        </div>
      }
    >
      {error && <Alert message={error} />}
      {renderSectionContent()}
    </DashboardLayout>
  );
} 