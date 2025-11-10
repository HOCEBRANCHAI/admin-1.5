// src/components/pages/TransactionRegister.js
import React, { useState, useEffect } from 'react';
import DashboardLayout from '../Layout/DashboardLayout';
import { supabase } from '../../SupabaseClient';
import './Pages.css';

const TransactionRegister = ({ onLogout }) => {
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [registerType, setRegisterType] = useState('bank_statement'); // 'bank_statement', 'invoice', or 'transaction'
  const [selectedClientId, setSelectedClientId] = useState('');
  const [bankStatements, setBankStatements] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [statementsLoading, setStatementsLoading] = useState(false);
  const [invoicesLoading, setInvoicesLoading] = useState(false);
  const [uploadingStates, setUploadingStates] = useState({}); // Track which files are being uploaded
  const [successMessage, setSuccessMessage] = useState(null);
  const [selectedInvoices, setSelectedInvoices] = useState([]); // Selected invoice IDs for bulk trigger
  const [bulkUploading, setBulkUploading] = useState(false);
  const [triggeredInvoices, setTriggeredInvoices] = useState(new Set()); // Track triggered invoice IDs
  const [selectedYear, setSelectedYear] = useState('all'); // Year filter for invoices

  useEffect(() => {
    fetchClients();
  }, []);

  useEffect(() => {
    if (registerType === 'bank_statement' && selectedClientId) {
      fetchBankStatements();
    } else {
      setBankStatements([]);
    }
    
    if (registerType === 'invoice' && selectedClientId) {
      fetchInvoices();
    } else {
      setInvoices([]);
    }
  }, [registerType, selectedClientId, selectedYear]);

  const fetchClients = async () => {
    try {
      setLoading(true);
      setError(null);

      // Check if user is authenticated
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        throw new Error('Not authenticated');
      }

      console.log('Fetching all users from user_profiles table');

      // Fetch name, company_name, and email from user_profiles table (all users)
      const { data: profiles, error: profilesError } = await supabase
        .from('user_profiles')
        .select('user_id, name, company_name, email')
        .order('company_name', { ascending: true });

      console.log('Profiles found from user_profiles:', profiles);

      if (profilesError) {
        console.error('Error fetching user_profiles:', profilesError);
        throw new Error(`Cannot access user_profiles. Error: ${profilesError.message}. Please check RLS policies.`);
      }

      if (!profiles || profiles.length === 0) {
        console.log('No profiles found in user_profiles table');
        setClients([]);
        setLoading(false);
        return;
      }

      // Format the data from user_profiles
      const formattedClients = profiles.map(profile => ({
        user_id: profile.user_id || 'N/A',
        name: profile.name || 'N/A',
        company_name: profile.company_name || 'N/A',
        email: profile.email || 'N/A'
      }));

      console.log('Formatted clients data:', formattedClients);
      setClients(formattedClients);
    } catch (err) {
      console.error('Error fetching clients:', err);
      setError(err.message || 'Failed to fetch clients. Check console for details.');
    } finally {
      setLoading(false);
    }
  };

  const fetchBankStatements = async () => {
    try {
      setStatementsLoading(true);
      setError(null);

      if (!selectedClientId) {
        setBankStatements([]);
        return;
      }

      // Fetch bank statements from financial_documents table
      const { data: documents, error: documentsError } = await supabase
        .from('financial_documents')
        .select('id, file_path, file_name, category, created_at, year')
        .eq('category', 'Bank Statements')
        .eq('user_id', selectedClientId)
        .order('created_at', { ascending: false });

      if (documentsError) {
        console.error('Error fetching bank statements:', documentsError);
        throw new Error(`Failed to fetch bank statements: ${documentsError.message}`);
      }

      // Get signed URLs for the files
      const statementsWithUrls = await Promise.all(
        (documents || []).map(async (doc) => {
          if (doc.file_path) {
            try {
              // Check if file exists in storage
              const { data: fileExists, error: fileCheckError } = await supabase
                .storage
                .from('financial-documents')
                .list(doc.file_path.split('/').slice(0, -1).join('/'), {
                  limit: 1,
                  search: doc.file_path.split('/').pop()
                });

              if (fileCheckError || !fileExists || fileExists.length === 0) {
                return null;
              }

              const { data: urlData } = await supabase
                .storage
                .from('financial-documents')
                .createSignedUrl(doc.file_path, 3600);

              if (!urlData?.signedUrl) {
                return null;
              }

              return {
                ...doc,
                signed_url: urlData.signedUrl
              };
            } catch (error) {
              console.error('Error getting signed URL:', error);
              return {
                ...doc,
                signed_url: null
              };
            }
          }
          return {
            ...doc,
            signed_url: null
          };
        })
      );

      // Filter out null values
      const validStatements = statementsWithUrls.filter(doc => doc !== null);
      setBankStatements(validStatements);
    } catch (err) {
      console.error('Error fetching bank statements:', err);
      setError(err.message || 'Failed to fetch bank statements. Check console for details.');
      setBankStatements([]);
    } finally {
      setStatementsLoading(false);
    }
  };

  const fetchInvoices = async () => {
    try {
      setInvoicesLoading(true);
      setError(null);

      if (!selectedClientId) {
        setInvoices([]);
        return;
      }

      // Fetch invoices from financial_documents table
      // Match user_id and category = 'Invoices' (or 'invoices' - try both)
      let query = supabase
        .from('financial_documents')
        .select('id, file_path, file_name, category, created_at, year')
        .eq('user_id', selectedClientId)
        .in('category', ['Invoices', 'invoices']) // Handle both cases
        .order('created_at', { ascending: false });

      // Apply year filter if not 'all'
      if (selectedYear !== 'all') {
        query = query.eq('year', selectedYear);
      } else {
        // Filter to only show years 2023, 2024, 2025
        query = query.in('year', ['2023', '2024', '2025']);
      }

      const { data: documents, error: documentsError } = await query;

      if (documentsError) {
        console.error('Error fetching invoices:', documentsError);
        throw new Error(`Failed to fetch invoices: ${documentsError.message}`);
      }

      // Get signed URLs for the files
      const invoicesWithUrls = await Promise.all(
        (documents || []).map(async (doc) => {
          if (doc.file_path) {
            try {
              // Check if file exists in storage
              const { data: fileExists, error: fileCheckError } = await supabase
                .storage
                .from('financial-documents')
                .list(doc.file_path.split('/').slice(0, -1).join('/'), {
                  limit: 1,
                  search: doc.file_path.split('/').pop()
                });

              if (fileCheckError || !fileExists || fileExists.length === 0) {
                return null;
              }

              const { data: urlData } = await supabase
                .storage
                .from('financial-documents')
                .createSignedUrl(doc.file_path, 3600);

              if (!urlData?.signedUrl) {
                return null;
              }

              return {
                ...doc,
                signed_url: urlData.signedUrl
              };
            } catch (error) {
              console.error('Error getting signed URL:', error);
              return {
                ...doc,
                signed_url: null
              };
            }
          }
          return {
            ...doc,
            signed_url: null
          };
        })
      );

      // Filter out null values
      const validInvoices = invoicesWithUrls.filter(doc => doc !== null);
      
      // Check which invoices have already been triggered
      // Since files_data is now a JSONB array, we need to check if document_id exists in any files_data array
      if (validInvoices.length > 0) {
        const invoiceIds = validInvoices.map(inv => String(inv.id));
        
        // Fetch all vat_trigger records for this user
        const { data: triggeredData } = await supabase
          .from('vat_trigger')
          .select('files_data')
          .eq('user_id', selectedClientId);
        
        if (triggeredData) {
          const triggeredSet = new Set();
          // Extract all document_ids from files_data arrays
          triggeredData.forEach(record => {
            if (record.files_data && Array.isArray(record.files_data)) {
              record.files_data.forEach(file => {
                if (file.document_id) {
                  triggeredSet.add(String(file.document_id));
                }
              });
            }
          });
          setTriggeredInvoices(triggeredSet);
          console.log('Triggered invoice IDs found:', Array.from(triggeredSet));
        }
      }
      
      setInvoices(validInvoices);
    } catch (err) {
      console.error('Error fetching invoices:', err);
      setError(err.message || 'Failed to fetch invoices. Check console for details.');
      setInvoices([]);
    } finally {
      setInvoicesLoading(false);
    }
  };

  const handleTriggerUpload = async (statement) => {
    try {
      // Set uploading state for this file
      setUploadingStates(prev => ({ ...prev, [statement.id]: true }));
      setError(null);
      setSuccessMessage(null);

      if (!statement.signed_url) {
        throw new Error('File URL not available');
      }

      // Step 1: Download the file from the signed URL
      const fileResponse = await fetch(statement.signed_url);
      if (!fileResponse.ok) {
        throw new Error(`Failed to download file: ${fileResponse.status} ${fileResponse.statusText}`);
      }

      // Step 2: Convert response to blob
      const fileBlob = await fileResponse.blob();
      
      // Step 3: Create a File object from the blob
      const fileName = statement.file_name || `bank_statement_${statement.id}.pdf`;
      const file = new File([fileBlob], fileName, { type: fileBlob.type || 'application/pdf' });

      // Step 4: Create FormData and append the file
      const formData = new FormData();
      formData.append('file', file);

      // Step 5: Call the API endpoint with FormData
      const response = await fetch('https://transaction-register-backend.onrender.com/upload', {
        method: 'POST',
        body: formData
        // Note: Don't set Content-Type header, browser will set it automatically with boundary for FormData
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = `API request failed: ${response.status} ${response.statusText}`;
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.message || errorJson.error || errorMessage;
        } catch (e) {
          // If response is not JSON, use the text
          if (errorText) {
            errorMessage = errorText;
          }
        }
        throw new Error(errorMessage);
      }

      const jsonResponse = await response.json();
      console.log('API Response received:', jsonResponse);

      // Store the JSON response in the database
      const { data: { user } } = await supabase.auth.getUser();
      
      // Prepare the data for insertion
      // Convert IDs to strings to handle both UUID and integer types
      const uploadData = {
        document_id: String(statement.id), // Convert to string to handle both UUID and integer IDs
        user_id: String(selectedClientId), // Convert to string to handle both UUID and integer IDs
        file_name: statement.file_name || 'unknown_file',
        file_path: statement.file_path || null,
        api_response: jsonResponse, // This will be stored as JSONB
        created_at: new Date().toISOString(),
        created_by: user?.id ? String(user.id) : null // Convert to string
      };

      console.log('Attempting to insert into database:', uploadData);

      // Try to insert into transaction_register_uploads table
      const { data: insertedData, error: uploadError } = await supabase
        .from('transaction_register_uploads')
        .insert([uploadData])
        .select();

      if (uploadError) {
        console.error('Database insertion error:', uploadError);
        console.error('Error details:', {
          message: uploadError.message,
          details: uploadError.details,
          hint: uploadError.hint,
          code: uploadError.code
        });
        
        // Show detailed error to user
        const errorDetails = uploadError.message || 'Unknown database error';
        setError(`Upload successful but failed to save to database: ${errorDetails}. Please check if the table exists and run the SQL script.`);
        console.log('API Response (not stored in DB):', jsonResponse);
        
        // Still update UI to show upload was successful
        setBankStatements(prev => prev.map(s => 
          s.id === statement.id 
            ? { ...s, upload_status: 'completed', upload_response: jsonResponse, db_error: uploadError.message }
            : s
        ));
      } else {
        console.log('Successfully stored in database:', insertedData);
        setSuccessMessage(`Upload successful for ${statement.file_name} and stored in database.`);
        
        // Update the statement with upload status
        setBankStatements(prev => prev.map(s => 
          s.id === statement.id 
            ? { ...s, upload_status: 'completed', upload_response: jsonResponse, db_record_id: insertedData?.[0]?.id }
            : s
        ));
      }

      // Note: Status update is now handled in the success/error branches above

    } catch (err) {
      console.error('Error triggering upload:', err);
      setError(`Failed to upload ${statement.file_name}: ${err.message}`);
      
      // Update the statement with error status
      setBankStatements(prev => prev.map(s => 
        s.id === statement.id 
          ? { ...s, upload_status: 'error', upload_error: err.message }
          : s
      ));
    } finally {
      // Clear uploading state
      setUploadingStates(prev => {
        const newState = { ...prev };
        delete newState[statement.id];
        return newState;
      });
    }
  };

  const handleBulkTriggerInvoices = async () => {
    if (selectedInvoices.length === 0) {
      setError('Please select at least one invoice to trigger');
      return;
    }

    if (selectedInvoices.length > 10) {
      setError('You can select up to 10 files at a time');
      return;
    }

    try {
      setBulkUploading(true);
      setError(null);
      setSuccessMessage(null);

      console.log('=== BULK TRIGGER INVOICES START ===');
      console.log('Selected Client ID:', selectedClientId);
      console.log('Selected Invoice IDs:', selectedInvoices);

      // Get selected client's company name from user_profiles table
      const selectedClient = clients.find(c => c.user_id === selectedClientId);
      if (!selectedClient) {
        throw new Error('Client not found');
      }

      console.log('Selected Client Data:', selectedClient);

      // Fetch company_name from user_profiles table to ensure we have the latest data
      const { data: profileData, error: profileError } = await supabase
        .from('user_profiles')
        .select('company_name, name, email')
        .eq('user_id', selectedClientId)
        .single();

      console.log('Profile Data from user_profiles:', profileData);
      console.log('Profile Error:', profileError);

      let companyName = '';
      if (!profileError && profileData) {
        companyName = profileData.company_name || profileData.name || profileData.email || '';
        console.log('Company Name from user_profiles:', companyName);
      } else {
        // Fallback to client data
        companyName = selectedClient.company_name || selectedClient.name || selectedClient.email || '';
        console.log('Company Name from client data (fallback):', companyName);
      }

      if (!companyName) {
        console.warn('No company name found, using email as fallback');
        companyName = selectedClient.email || '';
      }

      console.log('Final Company Name to send:', companyName);

      // Get selected invoices
      const invoicesToUpload = invoices.filter(inv => 
        selectedInvoices.includes(String(inv.id)) && 
        inv.signed_url && 
        !triggeredInvoices.has(String(inv.id))
      );

      console.log('Invoices to upload:', invoicesToUpload);
      console.log('Number of invoices to upload:', invoicesToUpload.length);

      if (invoicesToUpload.length === 0) {
        setError('No valid invoices selected or all selected invoices have already been triggered');
        return;
      }

      // Download all files and create FormData
      const formData = new FormData();
      
      console.log('Downloading files...');
      const filePromises = invoicesToUpload.map(async (invoice, index) => {
        console.log(`Downloading file ${index + 1}/${invoicesToUpload.length}: ${invoice.file_name}`);
        const fileResponse = await fetch(invoice.signed_url);
        if (!fileResponse.ok) {
          throw new Error(`Failed to download ${invoice.file_name}`);
        }
        const fileBlob = await fileResponse.blob();
        const fileName = invoice.file_name || `invoice_${invoice.id}.pdf`;
        console.log(`File ${index + 1} downloaded: ${fileName}, size: ${fileBlob.size} bytes`);
        return new File([fileBlob], fileName, { type: fileBlob.type || 'application/pdf' });
      });

      const files = await Promise.all(filePromises);
      console.log('All files downloaded:', files.map(f => ({ name: f.name, size: f.size, type: f.type })));
      
      // Append all files to FormData with key "files"
      console.log('Appending files to FormData...');
      files.forEach((file, index) => {
        formData.append('files', file);
        console.log(`Appended file ${index + 1} with key "files":`, file.name);
      });

      // Append company name with key "our_companies" AFTER files
      console.log('Appending company name to FormData...');
      formData.append('our_companies', companyName);
      console.log(`Appended "our_companies" with value:`, companyName);

      // Log FormData contents (for debugging)
      console.log('FormData contents:');
      for (let pair of formData.entries()) {
        if (pair[1] instanceof File) {
          console.log(`  ${pair[0]}: File(${pair[1].name}, ${pair[1].size} bytes, ${pair[1].type})`);
        } else {
          console.log(`  ${pair[0]}:`, pair[1]);
        }
      }

      // Call the API endpoint
      console.log('=== SENDING API REQUEST ===');
      console.log('URL: https://updated-tr-1.onrender.com/upload-multiple');
      console.log('Method: POST');
      console.log('Number of files:', files.length);
      console.log('Company name (our_companies):', companyName);
      
      const response = await fetch('https://updated-tr-1.onrender.com/upload-multiple', {
        method: 'POST',
        body: formData
      });

      console.log('API Response Status:', response.status, response.statusText);
      console.log('API Response Headers:', Object.fromEntries(response.headers.entries()));

      if (!response.ok) {
        const errorText = await response.text();
        console.error('API Error Response:', errorText);
        let errorMessage = `API request failed: ${response.status} ${response.statusText}`;
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.message || errorJson.error || errorMessage;
          console.error('Parsed Error JSON:', errorJson);
        } catch (e) {
          if (errorText) {
            errorMessage = errorText;
          }
        }
        throw new Error(errorMessage);
      }

      const jsonResponse = await response.json();
      console.log('=== API RESPONSE RECEIVED ===');
      console.log('Bulk API Response:', JSON.stringify(jsonResponse, null, 2));

      // Store the JSON response in the vat_trigger table - ONE record for all files
      const { data: { user } } = await supabase.auth.getUser();
      
      // Prepare files data array with all invoice information
      const filesData = invoicesToUpload.map(invoice => ({
        document_id: String(invoice.id),
        file_name: invoice.file_name || 'unknown_file',
        file_path: invoice.file_path || null
      }));

      console.log('Files data to save:', filesData);
      console.log('Number of files in this trigger:', filesData.length);

      // Create ONE record with all files in files_data column
      const uploadData = {
        user_id: String(selectedClientId),
        company_name: companyName,
        files_data: filesData, // Array of all files
        api_response: jsonResponse,
        created_at: new Date().toISOString(),
        created_by: user?.id ? String(user.id) : null
      };

      console.log('Inserting single record to vat_trigger:', uploadData);

      const { data: insertedData, error: uploadError } = await supabase
        .from('vat_trigger')
        .insert([uploadData])
        .select();

      if (uploadError) {
        console.error('Database insertion error:', uploadError);
        console.error('Error details:', {
          message: uploadError.message,
          details: uploadError.details,
          hint: uploadError.hint,
          code: uploadError.code
        });
        setError(`Upload successful but failed to save to database: ${uploadError.message}. Please check if the table exists and run the SQL script.`);
      } else {
        console.log('Successfully stored in database:', insertedData);
        setSuccessMessage(`Successfully triggered ${invoicesToUpload.length} invoice(s) and saved to database.`);
      }

      // Mark invoices as triggered
      const newTriggeredSet = new Set(triggeredInvoices);
      invoicesToUpload.forEach(inv => newTriggeredSet.add(String(inv.id)));
      setTriggeredInvoices(newTriggeredSet);

      // Update invoice status
      setInvoices(prev => prev.map(inv => 
        invoicesToUpload.some(uploaded => uploaded.id === inv.id)
          ? { ...inv, upload_status: 'completed', upload_response: jsonResponse }
          : inv
      ));

      // Clear selection
      setSelectedInvoices([]);

    } catch (err) {
      console.error('Error triggering bulk upload:', err);
      setError(`Failed to upload invoices: ${err.message}`);
    } finally {
      setBulkUploading(false);
    }
  };

  const handleTriggerInvoiceUpload = async (invoice) => {
    try {
      // Set uploading state for this file
      setUploadingStates(prev => ({ ...prev, [invoice.id]: true }));
      setError(null);
      setSuccessMessage(null);

      if (!invoice.signed_url) {
        throw new Error('File URL not available');
      }

      // Step 1: Download the file from the signed URL
      const fileResponse = await fetch(invoice.signed_url);
      if (!fileResponse.ok) {
        throw new Error(`Failed to download file: ${fileResponse.status} ${fileResponse.statusText}`);
      }

      // Step 2: Convert response to blob
      const fileBlob = await fileResponse.blob();
      
      // Step 3: Create a File object from the blob
      const fileName = invoice.file_name || `invoice_${invoice.id}.pdf`;
      const file = new File([fileBlob], fileName, { type: fileBlob.type || 'application/pdf' });

      // Step 4: Create FormData and append the file
      const formData = new FormData();
      formData.append('file', file);

      // Step 5: Call the API endpoint with FormData
      const response = await fetch('https://updated-tr-1.onrender.com/upload', {
        method: 'POST',
        body: formData
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = `API request failed: ${response.status} ${response.statusText}`;
        try {
          const errorJson = JSON.parse(errorText);
          errorMessage = errorJson.message || errorJson.error || errorMessage;
        } catch (e) {
          if (errorText) {
            errorMessage = errorText;
          }
        }
        throw new Error(errorMessage);
      }

      const jsonResponse = await response.json();
      console.log('API Response received for invoice:', jsonResponse);

      // Get selected client's company name
      const selectedClient = clients.find(c => c.user_id === selectedClientId);
      const companyName = selectedClient?.company_name || selectedClient?.email || '';

      // Store the JSON response in the vat_trigger table - ONE record with files_data array
      const { data: { user } } = await supabase.auth.getUser();
      
      // Prepare files data array (single file in this case)
      const filesData = [{
        document_id: String(invoice.id),
        file_name: invoice.file_name || 'unknown_file',
        file_path: invoice.file_path || null
      }];

      // Prepare the data for insertion
      const uploadData = {
        user_id: String(selectedClientId),
        company_name: companyName,
        files_data: filesData, // Array with single file
        api_response: jsonResponse,
        created_at: new Date().toISOString(),
        created_by: user?.id ? String(user.id) : null
      };

      console.log('Attempting to insert invoice upload into database:', uploadData);

      // Try to insert into vat_trigger table
      const { data: insertedData, error: uploadError } = await supabase
        .from('vat_trigger')
        .insert([uploadData])
        .select();

      if (uploadError) {
        console.error('Database insertion error:', uploadError);
        console.error('Error details:', {
          message: uploadError.message,
          details: uploadError.details,
          hint: uploadError.hint,
          code: uploadError.code
        });
        
        const errorDetails = uploadError.message || 'Unknown database error';
        setError(`Upload successful but failed to save to database: ${errorDetails}. Please check if the table exists and run the SQL script.`);
        console.log('API Response (not stored in DB):', jsonResponse);
        
        setInvoices(prev => prev.map(s => 
          s.id === invoice.id 
            ? { ...s, upload_status: 'completed', upload_response: jsonResponse, db_error: uploadError.message }
            : s
        ));
      } else {
        console.log('Successfully stored invoice upload in database:', insertedData);
        setSuccessMessage(`Upload successful for ${invoice.file_name} and stored in database.`);
        
        // Mark as triggered
        setTriggeredInvoices(prev => new Set([...prev, String(invoice.id)]));
        
        setInvoices(prev => prev.map(s => 
          s.id === invoice.id 
            ? { ...s, upload_status: 'completed', upload_response: jsonResponse, db_record_id: insertedData?.[0]?.id }
            : s
        ));
      }

    } catch (err) {
      console.error('Error triggering invoice upload:', err);
      setError(`Failed to upload ${invoice.file_name}: ${err.message}`);
      
      setInvoices(prev => prev.map(s => 
        s.id === invoice.id 
          ? { ...s, upload_status: 'error', upload_error: err.message }
          : s
      ));
    } finally {
      setUploadingStates(prev => {
        const newState = { ...prev };
        delete newState[invoice.id];
        return newState;
      });
    }
  };

  const selectedClient = clients.find(c => c.user_id === selectedClientId);

  return (
    <DashboardLayout onLogout={onLogout}>
      <div className="page-content">
        <div className="page-header">
          <h1>Transaction Register</h1>
          <p className="text-muted">View and manage all financial transactions</p>
        </div>
        
        {loading && (
          <div className="loading-state">
            <p>Loading clients...</p>
          </div>
        )}

        {successMessage && (
          <div style={{ 
            background: '#d4edda', 
            color: '#155724', 
            padding: '12px 20px', 
            borderRadius: '8px', 
            marginBottom: '20px',
            border: '1px solid #c3e6cb',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <p style={{ margin: 0 }}><strong>Success:</strong> {successMessage}</p>
            <button 
              onClick={() => setSuccessMessage(null)}
              style={{ 
                background: 'none', 
                border: 'none', 
                color: '#155724', 
                cursor: 'pointer',
                fontSize: '18px',
                padding: '0 5px'
              }}
            >
              ×
            </button>
          </div>
        )}

        {error && (
          <div className="error-state">
            <p><strong>Error:</strong> {error}</p>
            {error.includes('RLS') || error.includes('policy') ? (
              <div style={{ marginTop: '20px', padding: '15px', background: '#f8f9fa', borderRadius: '8px', textAlign: 'left' }}>
                <p><strong>To fix this issue:</strong></p>
                <ol style={{ marginLeft: '20px', marginTop: '10px' }}>
                  <li>Go to your Supabase dashboard</li>
                  <li>Navigate to Authentication → Policies</li>
                  <li>Add RLS policies to allow admins to read <code>user_profiles</code> table</li>
                  <li>Or run the SQL script in <code>admin/supabase_rls_policies.sql</code></li>
                </ol>
                <p style={{ marginTop: '15px', fontSize: '12px', color: '#666' }}>
                  <strong>Quick fix:</strong> In Supabase SQL Editor, run:<br/>
                  <code style={{ background: '#fff', padding: '5px', borderRadius: '3px', display: 'block', marginTop: '5px' }}>
                    Run the SQL script in <code>admin/fix_rls_recursion.sql</code> to create the proper policies
                  </code>
                </p>
              </div>
            ) : null}
          </div>
        )}

        {!loading && !error && (
          <div style={{ background: 'white', borderRadius: '8px', padding: '20px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)', marginBottom: '20px' }}>
            <div style={{ marginBottom: '20px' }}>
              <label style={{ display: 'block', marginBottom: '10px', fontWeight: '600', color: '#344767' }}>
                Select Register Type:
              </label>
              <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap' }}>
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    value="bank_statement"
                    checked={registerType === 'bank_statement'}
                    onChange={(e) => {
                      setRegisterType(e.target.value);
                      setSelectedClientId('');
                      setBankStatements([]);
                    }}
                    style={{ marginRight: '8px' }}
                  />
                  <span>Bank Statement Transaction Register</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    value="invoice"
                    checked={registerType === 'invoice'}
                    onChange={(e) => {
                      setRegisterType(e.target.value);
                      setSelectedClientId('');
                      setInvoices([]);
                    }}
                    style={{ marginRight: '8px' }}
                  />
                  <span>Invoice Transaction Register</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    value="transaction"
                    checked={registerType === 'transaction'}
                    onChange={(e) => {
                      setRegisterType(e.target.value);
                      setSelectedClientId('');
                      setBankStatements([]);
                      setInvoices([]);
                    }}
                    style={{ marginRight: '8px' }}
                  />
                  <span>Transaction Register</span>
                </label>
              </div>
            </div>

            {(registerType === 'bank_statement' || registerType === 'invoice') && (
              <div style={{ marginBottom: '20px' }}>
                <label htmlFor="client-select" style={{ display: 'block', marginBottom: '10px', fontWeight: '600', color: '#344767' }}>
                  Select Client:
                </label>
                <select
                  id="client-select"
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px',
                    border: '1px solid #e5e9f2',
                    borderRadius: '4px',
                    fontSize: '14px',
                    backgroundColor: 'white'
                  }}
                >
                  <option value="">Select a client</option>
                  {clients.map((client) => (
                    <option key={client.user_id} value={client.user_id}>
                      {client.company_name ? `${client.company_name} (${client.email})` : client.email}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        {registerType === 'bank_statement' && selectedClientId && (
          <div style={{ background: 'white', borderRadius: '8px', padding: '20px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)' }}>
            <div style={{ marginBottom: '15px' }}>
              <h2 style={{ margin: '0 0 10px', fontSize: '20px', color: '#344767' }}>
                Bank Statements for {selectedClient?.company_name || selectedClient?.email || 'Client'}
              </h2>
              {statementsLoading && (
                <p style={{ color: '#666', margin: 0 }}>Loading bank statements...</p>
              )}
            </div>

            {!statementsLoading && bankStatements.length > 0 && (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>File Name</th>
                    <th>Category</th>
                    <th>Year</th>
                    <th>Created At</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bankStatements.map((statement) => (
                    <tr key={statement.id}>
                      <td>{statement.file_name || 'N/A'}</td>
                      <td>
                        <span className="category-badge">{statement.category || 'Bank Statements'}</span>
                      </td>
                      <td>{statement.year || 'N/A'}</td>
                      <td>
                        {statement.created_at
                          ? new Date(statement.created_at).toLocaleDateString()
                          : 'N/A'}
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                          {statement.signed_url ? (
                            <>
                              <button
                                onClick={() => window.open(statement.signed_url, '_blank')}
                                className="action-button view-button"
                                style={{
                                  background: '#3498db',
                                  color: 'white',
                                  border: 'none',
                                  padding: '6px 12px',
                                  borderRadius: '4px',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  fontSize: '14px'
                                }}
                              >
                                <span className="material-icons" style={{ fontSize: '18px' }}>visibility</span>
                                View
                              </button>
                              <button
                                onClick={() => handleTriggerUpload(statement)}
                                disabled={uploadingStates[statement.id]}
                                className="action-button trigger-button"
                                style={{
                                  background: uploadingStates[statement.id] ? '#95a5a6' : '#27ae60',
                                  color: 'white',
                                  border: 'none',
                                  padding: '6px 12px',
                                  borderRadius: '4px',
                                  cursor: uploadingStates[statement.id] ? 'not-allowed' : 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  fontSize: '14px',
                                  opacity: uploadingStates[statement.id] ? 0.7 : 1
                                }}
                                title="Trigger upload to transaction register API"
                              >
                                {uploadingStates[statement.id] ? (
                                  <>
                                    <span className="material-icons" style={{ fontSize: '18px', animation: 'spin 1s linear infinite' }}>hourglass_empty</span>
                                    Processing...
                                  </>
                                ) : (
                                  <>
                                    <span className="material-icons" style={{ fontSize: '18px' }}>cloud_upload</span>
                                    Trigger
                                  </>
                                )}
                              </button>
                              {statement.upload_status === 'completed' && (
                                <span style={{ color: '#27ae60', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <span className="material-icons" style={{ fontSize: '16px' }}>check_circle</span>
                                  Uploaded
                                </span>
                              )}
                              {statement.upload_status === 'error' && (
                                <span style={{ color: '#e74c3c', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                  <span className="material-icons" style={{ fontSize: '16px' }}>error</span>
                                  Error
                                </span>
                              )}
                            </>
                          ) : (
                            <span style={{ color: '#999' }}>File not available</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {!statementsLoading && bankStatements.length === 0 && selectedClientId && (
              <div style={{ textAlign: 'center', padding: '30px', color: '#666' }}>
                <p style={{ fontSize: '16px', margin: 0 }}>
                  No bank statements found for this client.
                </p>
              </div>
            )}
          </div>
        )}

        {registerType === 'invoice' && selectedClientId && (
          <div style={{ background: 'white', borderRadius: '8px', padding: '20px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)' }}>
            <div style={{ marginBottom: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '15px' }}>
              <div>
                <h2 style={{ margin: '0 0 10px', fontSize: '20px', color: '#344767' }}>
                  Invoices for {selectedClient?.company_name || selectedClient?.email || 'Client'}
                </h2>
                {invoicesLoading && (
                  <p style={{ color: '#666', margin: 0 }}>Loading invoices...</p>
                )}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <label style={{ fontSize: '14px', fontWeight: '600', color: '#344767' }}>Filter by Year:</label>
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  style={{
                    padding: '8px 12px',
                    border: '1px solid #e5e9f2',
                    borderRadius: '4px',
                    fontSize: '14px',
                    backgroundColor: 'white',
                    cursor: 'pointer',
                    minWidth: '120px'
                  }}
                >
                  <option value="all">All Years</option>
                  <option value="2025">2025</option>
                  <option value="2024">2024</option>
                  <option value="2023">2023</option>
                </select>
              </div>
            </div>

            {!invoicesLoading && invoices.length > 0 && (
              <>
                <div style={{ marginBottom: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '14px', color: '#666' }}>
                      {selectedInvoices.length} of {Math.min(invoices.length, 10)} selected (max 10)
                    </span>
                    {selectedInvoices.length > 0 && (
                      <button
                        onClick={() => setSelectedInvoices([])}
                        style={{
                          background: '#e74c3c',
                          color: 'white',
                          border: 'none',
                          padding: '6px 12px',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          fontSize: '12px'
                        }}
                      >
                        Clear Selection
                      </button>
                    )}
                  </div>
                  <button
                    onClick={handleBulkTriggerInvoices}
                    disabled={bulkUploading || selectedInvoices.length === 0 || selectedInvoices.length > 10}
                    style={{
                      background: bulkUploading || selectedInvoices.length === 0 ? '#95a5a6' : '#27ae60',
                      color: 'white',
                      border: 'none',
                      padding: '10px 20px',
                      borderRadius: '4px',
                      cursor: bulkUploading || selectedInvoices.length === 0 ? 'not-allowed' : 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontSize: '14px',
                      fontWeight: '600',
                      opacity: bulkUploading || selectedInvoices.length === 0 ? 0.7 : 1
                    }}
                  >
                    {bulkUploading ? (
                      <>
                        <span className="material-icons" style={{ fontSize: '18px', animation: 'spin 1s linear infinite' }}>hourglass_empty</span>
                        Processing...
                      </>
                    ) : (
                      <>
                        <span className="material-icons" style={{ fontSize: '18px' }}>cloud_upload</span>
                        Trigger Selected ({selectedInvoices.length})
                      </>
                    )}
                  </button>
                </div>
                <table className="data-table">
                  <thead>
                    <tr>
                      <th style={{ width: '40px' }}>
                        <input
                          type="checkbox"
                          checked={selectedInvoices.length === Math.min(invoices.filter(inv => inv.signed_url && !triggeredInvoices.has(String(inv.id))).length, 10)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              const availableInvoices = invoices
                                .filter(inv => inv.signed_url && !triggeredInvoices.has(String(inv.id)))
                                .slice(0, 10)
                                .map(inv => String(inv.id));
                              setSelectedInvoices(availableInvoices);
                            } else {
                              setSelectedInvoices([]);
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                        />
                      </th>
                      <th>File Name</th>
                      <th>Category</th>
                      <th>Year</th>
                      <th>Created At</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((invoice) => {
                      const isTriggered = triggeredInvoices.has(String(invoice.id));
                      const isSelected = selectedInvoices.includes(String(invoice.id));
                      const canSelect = invoice.signed_url && !isTriggered && selectedInvoices.length < 10;
                      
                      return (
                        <tr key={invoice.id} style={{ opacity: isTriggered ? 0.6 : 1 }}>
                          <td>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              disabled={!canSelect}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  if (selectedInvoices.length < 10) {
                                    setSelectedInvoices([...selectedInvoices, String(invoice.id)]);
                                  }
                                } else {
                                  setSelectedInvoices(selectedInvoices.filter(id => id !== String(invoice.id)));
                                }
                              }}
                              style={{ cursor: canSelect ? 'pointer' : 'not-allowed' }}
                            />
                          </td>
                          <td>{invoice.file_name || 'N/A'}</td>
                      <td>
                        <span className="category-badge">{invoice.category || 'Invoices'}</span>
                      </td>
                      <td>{invoice.year || 'N/A'}</td>
                      <td>
                        {invoice.created_at
                          ? new Date(invoice.created_at).toLocaleDateString()
                          : 'N/A'}
                      </td>
                          <td>
                            {isTriggered ? (
                              <span style={{ color: '#27ae60', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: '600' }}>
                                <span className="material-icons" style={{ fontSize: '16px' }}>check_circle</span>
                                Triggered
                              </span>
                            ) : (
                              <span style={{ color: '#666', fontSize: '12px' }}>Pending</span>
                            )}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                              {invoice.signed_url ? (
                                <>
                                  <button
                                    onClick={() => window.open(invoice.signed_url, '_blank')}
                                    className="action-button view-button"
                                    style={{
                                      background: '#3498db',
                                      color: 'white',
                                      border: 'none',
                                      padding: '6px 12px',
                                      borderRadius: '4px',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '5px',
                                      fontSize: '14px'
                                    }}
                                  >
                                    <span className="material-icons" style={{ fontSize: '18px' }}>visibility</span>
                                    View
                                  </button>
                                  {!isTriggered && (
                                    <button
                                      onClick={() => handleTriggerInvoiceUpload(invoice)}
                                      disabled={uploadingStates[invoice.id]}
                                      className="action-button trigger-button"
                                      style={{
                                        background: uploadingStates[invoice.id] ? '#95a5a6' : '#27ae60',
                                        color: 'white',
                                        border: 'none',
                                        padding: '6px 12px',
                                        borderRadius: '4px',
                                        cursor: uploadingStates[invoice.id] ? 'not-allowed' : 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        fontSize: '14px',
                                        opacity: uploadingStates[invoice.id] ? 0.7 : 1
                                      }}
                                      title="Trigger upload to transaction register API"
                                    >
                                      {uploadingStates[invoice.id] ? (
                                        <>
                                          <span className="material-icons" style={{ fontSize: '18px', animation: 'spin 1s linear infinite' }}>hourglass_empty</span>
                                          Processing...
                                        </>
                                      ) : (
                                        <>
                                          <span className="material-icons" style={{ fontSize: '18px' }}>cloud_upload</span>
                                          Trigger
                                        </>
                                      )}
                                    </button>
                                  )}
                                  {invoice.upload_status === 'completed' && (
                                    <span style={{ color: '#27ae60', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                      <span className="material-icons" style={{ fontSize: '16px' }}>check_circle</span>
                                      Uploaded
                                    </span>
                                  )}
                                  {invoice.upload_status === 'error' && (
                                    <span style={{ color: '#e74c3c', fontSize: '12px', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                      <span className="material-icons" style={{ fontSize: '16px' }}>error</span>
                                      Error
                                    </span>
                                  )}
                                </>
                              ) : (
                                <span style={{ color: '#999' }}>File not available</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </>
            )}

            {!invoicesLoading && invoices.length === 0 && selectedClientId && (
              <div style={{ textAlign: 'center', padding: '30px', color: '#666' }}>
                <p style={{ fontSize: '16px', margin: 0 }}>
                  No invoices found for this client.
                </p>
              </div>
            )}
          </div>
        )}

        {registerType === 'transaction' && !loading && !error && clients.length > 0 && (
          <div style={{ background: 'white', borderRadius: '8px', padding: '20px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)' }}>
            <div style={{ marginBottom: '15px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <p style={{ margin: 0, color: '#666' }}>Showing {clients.length} client{clients.length !== 1 ? 's' : ''}</p>
            </div>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Company Name</th>
                  <th>Name</th>
                  <th>Email</th>
                </tr>
              </thead>
              <tbody>
                {clients.map((client) => (
                  <tr key={client.user_id}>
                    <td>{client.company_name}</td>
                    <td>{client.name}</td>
                    <td>{client.email}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && clients.length === 0 && (
          <div style={{ background: 'white', borderRadius: '8px', padding: '30px', boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)', textAlign: 'center' }}>
            <p style={{ fontSize: '16px', color: '#666', marginBottom: '15px' }}>No clients found</p>
            <div style={{ background: '#f8f9fa', padding: '20px', borderRadius: '8px', textAlign: 'left', maxWidth: '600px', margin: '0 auto' }}>
              <p style={{ marginTop: 0, fontWeight: 'bold' }}>To add clients:</p>
              <ol style={{ marginLeft: '20px', marginTop: '10px' }}>
                <li>Go to your Supabase dashboard</li>
                <li>Open the <code>user_profiles</code> table</li>
                <li>Make sure users have entries with <code>name</code>, <code>company_name</code>, and <code>email</code> fields populated</li>
              </ol>
              <p style={{ marginTop: '15px', fontSize: '12px', color: '#666' }}>
                <strong>SQL Query to check:</strong><br/>
                <code style={{ background: '#fff', padding: '5px', borderRadius: '3px', display: 'block', marginTop: '5px' }}>
                  SELECT * FROM user_profiles;
                </code>
              </p>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
};

export default TransactionRegister;

