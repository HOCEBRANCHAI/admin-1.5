import React, { useState, useEffect } from "react";
import DashboardLayout from '../Layout/DashboardLayout';
import { supabase } from "../../SupabaseClient";
import "./Pages.css";

const Reports = ({ onLogout }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [users, setUsers] = useState([]);
  const [selectedUserId, setSelectedUserId] = useState('');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [selectedDocType, setSelectedDocType] = useState('balance_sheet');
  const [file, setFile] = useState(null);
  const [fileDescription, setFileDescription] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  
  // For the document list section
  const [documents, setDocuments] = useState([]);
  const [filterUserId, setFilterUserId] = useState('all');
  const [filterYear, setFilterYear] = useState('all');
  const [filterDocType, setFilterDocType] = useState('all');
  const [documentsLoading, setDocumentsLoading] = useState(true);
  const [yearsAvailable, setYearsAvailable] = useState([]);
  const [docTypesAvailable, setDocTypesAvailable] = useState([]);

  // Document types
  const documentTypes = [
    { id: 'balance_sheet', name: 'Balance Sheet', icon: '📊' },
    { id: 'trial_balance', name: 'Trial Balance', icon: '📝' },
    { id: 'profit_loss', name: 'Profit & Loss Statement', icon: '💰' },
    { id: 'financial_statement', name: 'Financial Statement', icon: '📑' }
  ];

  useEffect(() => {
    checkAdminStatus();
    fetchUsers();
  }, []);

  useEffect(() => {
    if (isAdmin) {
      fetchDocuments();
    }
  }, [isAdmin, filterUserId, filterYear, filterDocType]);

  useEffect(() => {
    // After a successful upload, refresh the document list
    if (success) {
      fetchDocuments();
    }
  }, [success]);

  const checkAdminStatus = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: userRole, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .single();

      if (roleError) throw roleError;
      if (userRole?.role !== 'admin') {
        setError('You must be an admin to upload reports');
        setIsAdmin(false);
        return;
      }

      setIsAdmin(true);
    } catch (error) {
      console.error('Error checking admin status:', error);
      setError('Failed to verify admin permissions');
      setIsAdmin(false);
    }
  };

  const fetchUsers = async () => {
    try {
      const { data: profiles, error: profileError } = await supabase
        .from('user_profiles')
        .select('user_id, email, company_name, name')
        .order('company_name', { ascending: true });

      if (profileError) throw profileError;

      setUsers(profiles);
      if (profiles && profiles.length > 0) {
        setSelectedUserId(profiles[0].user_id);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
      setError('Failed to fetch users');
    }
  };

  const fetchDocuments = async () => {
    try {
      setDocumentsLoading(true);
      
      // Base query - simplified with no join
      let query = supabase
        .from('table_reports')
        .select('*')
        .order('created_at', { ascending: false });
      
      // Apply filters
      if (filterUserId !== 'all') {
        query = query.eq('user_id', filterUserId);
      }
      
      if (filterYear !== 'all') {
        query = query.eq('year', filterYear);
      }
      
      if (filterDocType !== 'all') {
        const docTypeName = documentTypes.find(dt => dt.id === filterDocType)?.name || filterDocType;
        query = query.eq('doc_type', docTypeName);
      }
      
      const { data, error } = await query;
      
      if (error) throw error;
      
      // Get all available years and document types for filters
      if (filterYear === 'all' || filterDocType === 'all') {
        const allYears = [...new Set(data.map(doc => doc.year))];
        setYearsAvailable(allYears.sort().reverse());
        
        const allDocTypes = [...new Set(data.map(doc => {
          // Try to map doc_type to id
          const docType = documentTypes.find(dt => dt.name === doc.doc_type);
          return docType ? docType.id : doc.doc_type;
        }))];
        setDocTypesAvailable(allDocTypes.sort());
      }
      
      // Create a mapping of user profiles
      const userProfileMap = {};
      users.forEach(user => {
        userProfileMap[user.user_id] = user;
      });
      
      // Get signed URLs for documents and manually add user profile data
      const docsWithUrls = await Promise.all(
        data.map(async (doc) => {
          // Get the user profile from our map
          const userProfile = userProfileMap[doc.user_id] || {
            email: 'Unknown',
            company_name: 'Unknown Company',
            name: 'Unknown User'
          };
          
          if (doc.file_path) {
            try {
              const { data: urlData } = await supabase
                .storage
                .from('reports')
                .createSignedUrl(doc.file_path, 3600);
                
              return {
                ...doc,
                signed_url: urlData?.signedUrl || null,
                // Add user profile data manually
                user_profiles: {
                  email: userProfile.email,
                  company_name: userProfile.company_name,
                  name: userProfile.name
                }
              };
            } catch (error) {
              console.error('Error getting signed URL:', error);
              return {
                ...doc,
                signed_url: null,
                // Add user profile data manually
                user_profiles: {
                  email: userProfile.email,
                  company_name: userProfile.company_name,
                  name: userProfile.name
                }
              };
            }
          }
          return {
            ...doc,
            signed_url: null,
            // Add user profile data manually
            user_profiles: {
              email: userProfile.email,
              company_name: userProfile.company_name,
              name: userProfile.name
            }
          };
        })
      );
      
      setDocuments(docsWithUrls);
    } catch (error) {
      console.error('Error fetching documents:', error);
    } finally {
      setDocumentsLoading(false);
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      if (selectedFile.size > 10 * 1024 * 1024) { // 10MB limit
        setError('File size exceeds the 10MB limit');
        setFile(null);
        return;
      }
      setFile(selectedFile);
      setError(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!isAdmin) {
      setError('You must be an admin to upload documents');
      return;
    }

    if (!selectedUserId) {
      setError('Please select a user');
      return;
    }

    if (!file) {
      setError('Please select a file to upload');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setSuccess(null);
      setUploadProgress(0);

      // Get selected user details for folder structure
      const selectedUser = users.find(user => user.user_id === selectedUserId);
      if (!selectedUser) throw new Error('Selected user not found');

      // Create folder path: user_id/year/document_type/
      const folderPath = `${selectedUserId}/${selectedYear}/${selectedDocType}/`;
      const filePath = `${folderPath}${file.name}`;

      // Upload file to Supabase storage
      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('reports')
        .upload(filePath, file, {
          cacheControl: '3600',
          upsert: true,
          onUploadProgress: (progress) => {
            setUploadProgress(Math.round((progress.loaded / progress.total) * 100));
          }
        });

      if (uploadError) throw uploadError;

      // Get the URL for the uploaded file
      const { data: urlData } = await supabase.storage
        .from('reports')
        .createSignedUrl(filePath, 3600);

      // Save record in the table_reports table
      const { data: docData, error: docError } = await supabase
        .from('table_reports')
        .insert([
          {
            user_id: selectedUserId,
            year: selectedYear,
            doc_type: documentTypes.find(dt => dt.id === selectedDocType).name,
            category: 'financial_statements',
            file_path: filePath,
            description: fileDescription,
            file_name: file.name,
            file_size: file.size,
            file_type: file.type,
            created_by: (await supabase.auth.getUser()).data.user?.id
          }
        ]);

      if (docError) throw docError;

      setSuccess(`${documentTypes.find(dt => dt.id === selectedDocType).name} uploaded successfully for ${selectedUser.company_name || selectedUser.email}`);
      setFile(null);
      setFileDescription('');
      setUploadProgress(0);
      
      // Reset the file input
      document.getElementById('file-upload').value = '';
      
      // Refresh documents
      fetchDocuments();
    } catch (error) {
      console.error('Error uploading document:', error);
      setError(`Failed to upload document: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const getDocTypeNameById = (id) => {
    const docType = documentTypes.find(dt => dt.id === id);
    return docType ? docType.name : id;
  };

  const getDocTypeIconByName = (name) => {
    const docType = documentTypes.find(dt => dt.name === name);
    return docType ? docType.icon : '📄';
  };

  const renderUploadForm = () => (
    <div className="upload-container">
      <div className="upload-form-card">
        <h2 className="upload-form-title">Upload Financial Report</h2>
        
        {error && (
          <div className="error-message">
            <span className="material-icons">error_outline</span>
            <p>{error}</p>
          </div>
        )}
        
        {success && (
          <div className="success-message">
            <span className="material-icons">check_circle</span>
            <p>{success}</p>
          </div>
        )}
        
        <form onSubmit={handleSubmit} className="upload-form">
          <div className="form-group">
            <label htmlFor="user-select">Select Client</label>
            <select 
              id="user-select" 
              value={selectedUserId} 
              onChange={(e) => setSelectedUserId(e.target.value)}
              required
              className="form-control"
            >
              <option value="" disabled>Select a client</option>
              {users.map((user) => (
                <option key={user.user_id} value={user.user_id}>
                  {user.company_name ? `${user.company_name} (${user.email})` : user.email}
                </option>
              ))}
            </select>
          </div>
          
          <div className="form-group">
            <label htmlFor="year-select">Select Year</label>
            <select 
              id="year-select" 
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="form-control"
            >
              {Array.from({ length: 5 }, (_, i) => {
                const year = new Date().getFullYear() - 2 + i;
                return (
                  <option key={year} value={year.toString()}>
                    {year}
                  </option>
                );
              })}
            </select>
          </div>
          
          <div className="form-group">
            <label>Document Type</label>
            <div className="doc-type-buttons">
              {documentTypes.map((docType) => (
                <button
                  key={docType.id}
                  type="button"
                  className={`doc-type-button ${selectedDocType === docType.id ? 'active' : ''}`}
                  onClick={() => setSelectedDocType(docType.id)}
                >
                  <span className="doc-type-icon">{docType.icon}</span>
                  <span className="doc-type-name">{docType.name}</span>
                </button>
              ))}
            </div>
          </div>
          
          <div className="form-group">
            <label htmlFor="file-description">Description (Optional)</label>
            <textarea
              id="file-description"
              value={fileDescription}
              onChange={(e) => setFileDescription(e.target.value)}
              className="form-control"
              rows="2"
              placeholder="Add additional notes about this document..."
            ></textarea>
          </div>
          
          <div className="form-group">
            <label htmlFor="file-upload">Upload File</label>
            <div className="file-upload-container">
              <input
                type="file"
                id="file-upload"
                onChange={handleFileChange}
                className="file-input"
                accept=".pdf,.doc,.docx,.xls,.xlsx,.csv"
              />
              <div className="file-upload-box">
                <span className="material-icons upload-icon">cloud_upload</span>
                <p>Drag & drop file here or click to browse</p>
                <span className="file-limit">Maximum file size: 10MB</span>
              </div>
            </div>
            
            {file && (
              <div className="selected-file">
                <span className="material-icons file-icon">description</span>
                <span className="file-name">{file.name}</span>
                <span className="file-size">({(file.size / 1024 / 1024).toFixed(2)} MB)</span>
                <button
                  type="button"
                  className="remove-file"
                  onClick={() => setFile(null)}
                >
                  <span className="material-icons">close</span>
                </button>
              </div>
            )}
          </div>
          
          {uploadProgress > 0 && uploadProgress < 100 && (
            <div className="upload-progress">
              <div className="progress-bar">
                <div 
                  className="progress-fill" 
                  style={{ width: `${uploadProgress}%` }}
                ></div>
              </div>
              <span className="progress-text">{uploadProgress}% Uploaded</span>
            </div>
          )}
          
          <div className="form-actions">
            <button
              type="submit"
              className="submit-button"
              disabled={loading || !file || !selectedUserId}
            >
              {loading ? (
                <>
                  <span className="material-icons spin">refresh</span>
                  Uploading...
                </>
              ) : (
                <>
                  <span className="material-icons">cloud_upload</span>
                  Upload Document
                </>
              )}
            </button>
          </div>
        </form>
      </div>
      
      <div className="upload-info-card">
        <div className="info-section">
          <h3>Upload Guidelines</h3>
          <ul className="info-list">
            <li><span className="material-icons">check_circle</span> File size must be less than 10MB</li>
            <li><span className="material-icons">check_circle</span> Accepted formats: PDF, Word, Excel, CSV</li>
            <li><span className="material-icons">check_circle</span> Make sure to select the correct client</li>
            <li><span className="material-icons">check_circle</span> Choose the appropriate document type</li>
          </ul>
        </div>
        
        <div className="info-divider"></div>
        
        <div className="document-types-info">
          <h3>Document Types</h3>
          <ul className="info-list">
            <li>
              <span className="info-icon">📊</span>
              <div>
                <strong>Balance Sheet</strong>
                <p>A financial statement that reports assets, liabilities, and equity at a specific point in time</p>
              </div>
            </li>
            <li>
              <span className="info-icon">📝</span>
              <div>
                <strong>Trial Balance</strong>
                <p>A list of all general ledger accounts and their balances</p>
              </div>
            </li>
            <li>
              <span className="info-icon">💰</span>
              <div>
                <strong>Profit & Loss Statement</strong>
                <p>A financial statement that shows revenues, costs, and expenses over a specific period</p>
              </div>
            </li>
            <li>
              <span className="info-icon">📑</span>
              <div>
                <strong>Financial Statement</strong>
                <p>Other financial reports including cash flow statements and annual reports</p>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );

  const renderDocumentList = () => (
    <div className="documents-section">
      <h2 className="section-title">Uploaded Documents</h2>
      
      <div className="filters-section">
        <div className="filter-group">
          <label>Filter by Client:</label>
          <select 
            value={filterUserId} 
            onChange={(e) => setFilterUserId(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Clients</option>
            {users.map((user) => (
              <option key={user.user_id} value={user.user_id}>
                {user.company_name ? `${user.company_name} (${user.email})` : user.email}
              </option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <label>Filter by Year:</label>
          <select 
            value={filterYear} 
            onChange={(e) => setFilterYear(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Years</option>
            {yearsAvailable.map((year) => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>
        
        <div className="filter-group">
          <label>Filter by Document Type:</label>
          <select 
            value={filterDocType} 
            onChange={(e) => setFilterDocType(e.target.value)}
            className="filter-select"
          >
            <option value="all">All Document Types</option>
            {documentTypes.map((docType) => (
              <option key={docType.id} value={docType.id}>
                {docType.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      
      {documentsLoading ? (
        <div className="loading-indicator">
          <span className="material-icons spin">refresh</span>
          <p>Loading documents...</p>
        </div>
      ) : documents.length === 0 ? (
        <div className="empty-state">
          <span className="material-icons">folder_open</span>
          <p>No documents found matching your filters</p>
        </div>
      ) : (
        <div className="data-card">
          <div className="table-responsive">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Document Type</th>
                  <th>Year</th>
                  <th>File Name</th>
                  <th>Description</th>
                  <th>Uploaded On</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((doc) => (
                  <tr key={doc.id}>
                    <td>
                      <div className="user-info">
                        <span className="user-name">{doc.user_profiles?.company_name || doc.user_profiles?.name || 'Unknown'}</span>
                        <span className="user-email">{doc.user_profiles?.email || 'No email'}</span>
                      </div>
                    </td>
                    <td>
                      <span className="doc-type">
                        {getDocTypeIconByName(doc.doc_type)} {doc.doc_type}
                      </span>
                    </td>
                    <td>
                      <span className="year-badge">{doc.year}</span>
                    </td>
                    <td>{doc.file_name}</td>
                    <td>{doc.description || 'No description'}</td>
                    <td>{new Date(doc.created_at).toLocaleDateString()}</td>
                    <td>
                      <div className="action-buttons">
                        {doc.signed_url ? (
                          <a
                            href={doc.signed_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="action-button view-button"
                          >
                            <span className="material-icons">visibility</span>
                            View
                          </a>
                        ) : (
                          <button
                            className="action-button"
                            disabled
                            title="File not available"
                          >
                            <span className="material-icons">visibility_off</span>
                            Unavailable
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <DashboardLayout onLogout={onLogout}>
      <div className="page-content">
        <div className="page-header">
          <h1>Financial Reports Upload</h1>
          <p className="text-muted">Upload financial documents for clients</p>
        </div>

        {!isAdmin && (
          <div className="error-message">
            <span className="material-icons">error_outline</span>
            <p>You must be an admin to access this page</p>
          </div>
        )}

        {isAdmin && (
          <>
            {renderUploadForm()}
            {renderDocumentList()}
          </>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Reports; 