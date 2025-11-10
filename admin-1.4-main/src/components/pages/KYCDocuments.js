import React, { useState, useEffect } from "react";
import { supabase } from "../../SupabaseClient";
import DashboardLayout from '../Layout/DashboardLayout';
import "./Pages.css";

const KYCDocuments = ({ onLogout }) => {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDoc, setSelectedDoc] = useState(null);
  const [viewMode, setViewMode] = useState("list");
  const [sortConfig, setSortConfig] = useState({
    key: 'upload_date',
    direction: 'desc'
  });
  const [statusUpdate, setStatusUpdate] = useState({
    status: "",
    comments: ""
  });
  const [dbConnectionError, setDbConnectionError] = useState(false);
  
  useEffect(() => {
    const setupAndFetch = async () => {
      try {
        // First check if we have a valid session
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        
        if (sessionError) {
          console.error("Session error:", sessionError);
          onLogout();
          return;
        }

        if (!session) {
          console.error("No active session found");
          onLogout();
          return;
        }

        await fetchDocuments(session);
      } catch (error) {
        console.error("Setup error:", error);
        onLogout();
      }
    };

    setupAndFetch();
  }, [onLogout]);

  const checkDatabaseConnection = async () => {
    try {
      console.log("Checking database connection...");
      
      // Get full data to see what's actually in the table
      const { data, error, count } = await supabase
        .from('kyc_documents')
        .select('*');
      
      if (error) {
        console.error("Database connection error:", error);
        setDbConnectionError(true);
        return;
      }
      
      console.log("Full table data:", data);
      console.log("Actual number of rows:", data?.length);
      console.log("Database connection successful, document count:", count);
      setDbConnectionError(false);
    } catch (error) {
      console.error("Database connection check failed:", error);
      setDbConnectionError(true);
    }
  };

  const fetchDocuments = async (currentSession) => {
    try {
      setLoading(true);
      setError(null);
      
      if (!currentSession) {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) {
          throw new Error('No active session');
        }
        currentSession = session;
      }


      // Fetch documents with user profiles in a single query
      const { data: documents, error: fetchError } = await supabase
        .from('kyc_documents')
        .select(`
          id,
          user_id,
          doc_type,
          file_path,
          file_name,
          content_type,
          status,
          upload_date,
          comments
        `)
        .order('upload_date', { ascending: false });

      if (fetchError) {
        console.error("Fetch error details:", {
          code: fetchError.code,
          message: fetchError.message,
          details: fetchError.details,
          hint: fetchError.hint
        });
        throw fetchError;
      }

      if (!documents) {
        console.log("No documents returned but no error");
        setDocuments([]);
        return;
      }

      // Fetch user profiles separately
      const { data: userProfiles, error: profilesError } = await supabase
        .from('user_profiles')
        .select('user_id, email');

      if (profilesError) {
        console.error("Error fetching user profiles:", profilesError);
        throw profilesError;
      }

   

      // Create a map of user profiles using user_id as the key
      const userProfileMap = {};
      userProfiles.forEach(profile => {
        userProfileMap[profile.user_id] = profile;
      });

      

      // Transform the data to include email from user profiles
      const transformedData = documents.map(doc => {
        const userProfile = userProfileMap[doc.user_id];
        
 

        return {
          ...doc,
          email: userProfile?.email || 'No email found'
        };
      });


      setDocuments(transformedData);

    } catch (err) {
      console.error("Fetch error:", {
        name: err.name,
        message: err.message,
        code: err.code,
        stack: err.stack
      });

      setError(err.message || 'An error occurred while fetching documents');

      if (err.message?.includes('JWT')) {
        console.log("JWT error detected - logging out");
        onLogout();
      } else if (err.code === '403') {
        setError('Permission denied. Please check your access rights.');
      } else if (err.code === '400') {
        setError('Invalid request. Please try logging out and back in.');
      } else {
        setError('Error loading documents. Please try again later.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleSort = (key) => {
    let direction = 'asc';
    
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    
    setSortConfig({ key, direction });
    
    // Refresh documents with new sort
    fetchDocuments();
  };

  const getSortIndicator = (key) => {
    if (sortConfig.key !== key) return null;
    return sortConfig.direction === 'asc' ? '↑' : '↓';
  };

  const handleStatusChange = async (id, status, comments) => {
    try {
      const { error } = await supabase
        .from('kyc_documents')
        .update({ 
          status: status,
          comments: comments 
        })
        .eq('id', id);

      if (error) throw error;
      
      // Update the local state to reflect changes
      setDocuments(documents.map(doc => 
        doc.id === id ? { ...doc, status: status, comments: comments } : doc
      ));
      
      // If we're updating the currently selected document, update it too
      if (selectedDoc && selectedDoc.id === id) {
        setSelectedDoc({ ...selectedDoc, status: status, comments: comments });
      }
      
      alert(`Document ${id} status updated to ${status}`);
    } catch (error) {
      console.error("Error updating document status:", error);
      alert("Failed to update document status");
    }
  };

  const handleQuickStatusChange = (id, status) => {
    // Ask for confirmation
    if (window.confirm(`Are you sure you want to mark this document as ${status}?`)) {
      // If rejected, prompt for comments
      let comments = '';
      if (status === 'rejected') {
        comments = window.prompt('Please provide a reason for rejection:') || '';
      }
      
      handleStatusChange(id, status, comments);
    }
  };

  const getFilteredDocuments = () => {
    let filtered = documents;
    
    // Filter by status
    if (filterStatus !== "all") {
      filtered = filtered.filter(doc => doc.status === filterStatus);
    }
    
    // Filter by search query (user_id)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase().trim();
      filtered = filtered.filter(doc => 
        doc.user_id?.toString().toLowerCase().includes(query) ||
        doc.doc_type?.toString().toLowerCase().includes(query) ||
        doc.file_name?.toString().toLowerCase().includes(query)
      );
    }
    
    return filtered;
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const cleanupNonExistentDocuments = async () => {
    try {
      // List of file paths to remove
      const nonExistentFiles = [
        '3f8a849e-39e1-493f-b4b6-b13723151d8a/2025/Financial Statements - Bulk Upload/2025-03-27T13-00-34-286Z_Invoice_HOC000002_(2).pdf',
        '3f8a849e-39e1-493f-b4b6-b13723151d8a/2025/Financial Statements - Bulk Upload/2025-03-27T13-00-34-607Z_Invoice_HOC000002_(1).pdf'
      ];

      console.log("Starting cleanup of non-existent documents...");

      const { error } = await supabase
        .from('kyc_documents')
        .delete()
        .in('file_path', nonExistentFiles);

      if (error) {
        console.error("Error during cleanup:", error);
        alert("Failed to remove non-existent documents. Please try again.");
        return;
      }

      console.log("Successfully removed non-existent documents");
      alert("Successfully removed documents with non-existent files.");
      
      // Refresh the documents list
      await fetchDocuments();
    } catch (error) {
      console.error("Error in cleanup:", error);
      alert("An error occurred while cleaning up documents.");
    }
  };

  const handleViewDocument = async (doc) => {
    console.log("View button clicked for document:", {
      docId: doc.id,
      filePath: doc.file_path,
      fileName: doc.file_name,
      contentType: doc.content_type
    });
    
    try {
      // Try with different bucket names
      const bucketNames = ['financial-documents', 'kyc-documents', 'documents'];
      let signedUrl = null;
      let urlError = null;

      for (const bucket of bucketNames) {
        console.log(`Attempting to get signed URL from bucket: ${bucket}`);
        
        // Clean up the file path by removing any leading slashes
        const cleanPath = doc.file_path.replace(/^\/+/, '');
        console.log(`Attempting with cleaned file path: ${cleanPath}`);

        const result = await supabase.storage
          .from(bucket)
          .createSignedUrl(cleanPath, 3600); // 1 hour expiry

        if (!result.error) {
          signedUrl = result.data;
          console.log(`Successfully got signed URL from bucket: ${bucket}`);
          break;
        }
        urlError = result.error;
        console.log(`Failed to get signed URL from bucket ${bucket}:`, urlError);
      }

      if (!signedUrl) {
        console.error("Failed to get signed URL from any bucket:", urlError);
        throw new Error(`Could not find document in storage. Last error: ${urlError.message}`);
      }

      // Update the document with the signed URL
      const documentWithUrl = {
        ...doc,
        signedUrl: signedUrl.signedUrl
      };

      console.log("Setting selected document with URL");
      setSelectedDoc(documentWithUrl);
      setViewMode("view");
      setStatusUpdate({
        status: doc.status,
        comments: doc.comments || ""
      });
    } catch (error) {
      console.error("Error in handleViewDocument:", error);
      alert(`Could not load document preview: ${error.message}. Please verify that the document exists in storage.`);
    }
  };

  const handleStatusFormSubmit = (e) => {
    e.preventDefault();
    handleStatusChange(selectedDoc.id, statusUpdate.status, statusUpdate.comments);
  };

  const getStatusClass = (status) => {
    switch (status) {
      case 'approved': return 'status-approved';
      case 'rejected': return 'status-rejected';
      case 'pending': return 'status-pending';
      case 'required': return 'status-required';
      default: return '';
    }
  };

  const getDocumentTitle = (docType) => {
    switch (docType) {
      case 'passport': return 'Passport';
      case 'address_proof': return 'Address Proof';
      case 'utility_bill': return 'Utility Bill';
      case 'driving_license': return 'Driving License';
      default: return docType?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
    }
  };

  const renderDocumentList = () => {
    const filteredDocs = getFilteredDocuments();
    
    return (
      <>
        <div className="page-header">
          <h1>KYC Documents</h1>
          <p className="text-muted">Manage and verify customer KYC documents</p>
        </div>

        <div className="action-bar">
          <div className="search-container">
            <input 
              type="text" 
              placeholder="Search by client email, document type or filename..." 
              className="search-input" 
              value={searchQuery}
              onChange={handleSearchChange}
            />
            <button className="search-btn">
              <span className="material-icons">search</span>
            </button>
          </div>
          
          <div className="action-buttons">
            <div className="filter-dropdown">
              <button className="btn-outline">
                <span className="material-icons">filter_list</span> 
                Filter: {filterStatus.charAt(0).toUpperCase() + filterStatus.slice(1)}
              </button>
              <div className="filter-dropdown-content">
                <a href="#" onClick={(e) => { e.preventDefault(); setFilterStatus("all"); }}>All</a>
                <a href="#" onClick={(e) => { e.preventDefault(); setFilterStatus("approved"); }}>Approved</a>
                <a href="#" onClick={(e) => { e.preventDefault(); setFilterStatus("rejected"); }}>Rejected</a>
                <a href="#" onClick={(e) => { e.preventDefault(); setFilterStatus("pending"); }}>Pending</a>
                <a href="#" onClick={(e) => { e.preventDefault(); setFilterStatus("required"); }}>Required</a>
              </div>
            </div>
            <button 
              className="btn-outline"
              onClick={cleanupNonExistentDocuments}
              title="Remove documents with missing files"
            >
              <span className="material-icons">cleaning_services</span> Clean Up
            </button>
            <button 
              className="btn-primary"
              onClick={fetchDocuments}
            >
              <span className="material-icons">refresh</span> Refresh List
            </button>
          </div>
        </div>

        {loading ? (
          <div className="loading-indicator">
            <span className="material-icons spinning">refresh</span> Loading...
          </div>
        ) : (
          <div className="data-table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th onClick={() => handleSort('email')} className="sortable-header">
                    Client Email {getSortIndicator('email')}
                  </th>
                  <th>Document Type</th>
                  <th>File Name</th>
                  <th onClick={() => handleSort('upload_date')} className="sortable-header">
                    Upload Date {getSortIndicator('upload_date')}
                  </th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDocs.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="no-data">
                      <div className="empty-state-container">
                        <span className="material-icons empty-icon">folder_open</span>
                        <p>No KYC documents found</p>
                        <p className="empty-state-hint">
                          Wait for clients to upload their KYC documents. 
                          They will appear here for your review.
                        </p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredDocs.map(doc => (
                    <tr key={doc.id}>
                      <td>{doc.email}</td>
                      <td>{getDocumentTitle(doc.doc_type)}</td>
                      <td>{doc.file_name}</td>
                      <td>{new Date(doc.upload_date).toLocaleDateString()}</td>
                      <td>
                        <span className={`status-badge ${getStatusClass(doc.status)}`}>
                          {doc.status?.charAt(0).toUpperCase() + doc.status?.slice(1) || 'Pending'}
                        </span>
                      </td>
                      <td>
                        <div className="action-icons">
                          <button 
                            className="action-btn view-btn" 
                            onClick={() => handleViewDocument(doc)}
                            title="View Document"
                          >
                            <span className="material-icons">visibility</span>
                          </button>
                          <button 
                            className="action-btn approve-btn" 
                            onClick={() => handleQuickStatusChange(doc.id, 'approved')}
                            title="Approve Document"
                            disabled={doc.status === 'approved'}
                          >
                            <span className="material-icons">check_circle</span>
                          </button>
                          <button 
                            className="action-btn reject-btn" 
                            onClick={() => handleQuickStatusChange(doc.id, 'rejected')}
                            title="Reject Document"
                            disabled={doc.status === 'rejected'}
                          >
                            <span className="material-icons">cancel</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </>
    );
  };

  const renderDocumentView = () => {
    if (!selectedDoc) return null;
    
    return (
      <>
        <div className="page-header with-back-btn">
          <button 
            className="back-btn" 
            onClick={() => { setViewMode("list"); setSelectedDoc(null); }}
          >
            <span className="material-icons">arrow_back</span> Back to List
          </button>
          <h1>KYC Document Details</h1>
        </div>
        
        <div className="document-view-container">
          <div className="document-details">
            <div className="detail-item">
              <span className="detail-label">ID</span>
              <span className="detail-value">{selectedDoc.id}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">User ID</span>
              <span className="detail-value">{selectedDoc.user_id}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Document Type</span>
              <span className="detail-value">{getDocumentTitle(selectedDoc.doc_type)}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">File Name</span>
              <span className="detail-value">{selectedDoc.file_name}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Upload Date</span>
              <span className="detail-value">{new Date(selectedDoc.upload_date).toLocaleDateString()}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Content Type</span>
              <span className="detail-value">{selectedDoc.content_type}</span>
            </div>
            <div className="detail-item">
              <span className="detail-label">Status</span>
              <span className={`status-badge ${getStatusClass(selectedDoc.status)}`}>
                {selectedDoc.status?.charAt(0).toUpperCase() + selectedDoc.status?.slice(1) || 'Pending'}
              </span>
            </div>
            {selectedDoc.comments && (
              <div className="detail-item">
                <span className="detail-label">Comments</span>
                <span className="detail-value">{selectedDoc.comments}</span>
              </div>
            )}
          </div>
          
          <div className="document-preview">
            <div className="preview-header">
              <h3>Document Preview</h3>
              <a 
                href={selectedDoc.signedUrl || '#'} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="download-btn"
                download={selectedDoc.file_name}
              >
                <span className="material-icons">download</span> Download
              </a>
            </div>
            <div className="preview-content">
              {selectedDoc.signedUrl ? (
                selectedDoc.content_type?.includes('image') ? (
                  <img src={selectedDoc.signedUrl} alt="Document Preview" className="document-image" />
                ) : selectedDoc.content_type?.includes('pdf') ? (
                  <iframe src={selectedDoc.signedUrl} title="PDF Preview" className="document-frame" />
                ) : (
                  <div className="no-preview">
                    <span className="material-icons">insert_drive_file</span>
                    <p>Preview not available for this file type</p>
                    <a 
                      href={selectedDoc.signedUrl} 
                      target="_blank" 
                      rel="noopener noreferrer" 
                      className="download-link"
                      download={selectedDoc.file_name}
                    >
                      Download to view
                    </a>
                  </div>
                )
              ) : (
                <div className="no-preview">
                  <span className="material-icons">error_outline</span>
                  <p>Document preview not available</p>
                  <p className="preview-error">The file may have been deleted or access is restricted.</p>
                </div>
              )}
            </div>
          </div>

          <div className="update-status-form">
            <h3>Update Document Status</h3>
            <form onSubmit={handleStatusFormSubmit}>
              <div className="form-group">
                <label>Status</label>
                <select 
                  value={statusUpdate.status} 
                  onChange={(e) => setStatusUpdate({...statusUpdate, status: e.target.value})}
                  required
                >
                  <option value="">Select Status</option>
                  <option value="approved">Approved</option>
                  <option value="rejected">Rejected</option>
                  <option value="pending">Pending</option>
                </select>
              </div>
              <div className="form-group">
                <label>Comments {statusUpdate.status === 'rejected' && '(Required for rejection)'}</label>
                <textarea 
                  value={statusUpdate.comments} 
                  onChange={(e) => setStatusUpdate({...statusUpdate, comments: e.target.value})}
                  placeholder={statusUpdate.status === 'rejected' ? 
                    "Please provide a reason for rejection (required)" : 
                    "Add comments about the document status (optional)"}
                  rows="4"
                  required={statusUpdate.status === 'rejected'}
                ></textarea>
              </div>
              <button type="submit" className="btn-primary">
                Update Status
              </button>
            </form>
          </div>
        </div>
      </>
    );
  };
  
  const renderContent = () => {
    switch (viewMode) {
      case "view":
        return renderDocumentView();
      case "list":
      default:
        return renderDocumentList();
    }
  };

  const addTestDocument = async () => {
    try {
      console.log("Attempting to add test document...");
      
      const testDoc = {
        user_id: 'test-user-123',
        doc_type: 'passport',
        file_path: 'test-user-123/passport/test-passport.pdf',
        file_name: 'test-passport.pdf',
        content_type: 'application/pdf',
        status: 'pending',
        upload_date: new Date().toISOString()
      };
      
      // First check if the table exists
      const { error: tableError } = await supabase
        .from('kyc_documents')
        .select('count(*)', { count: 'exact', head: true });
      
      if (tableError) {
        // If there's an error about the table not existing
        if (tableError.code === '42P01') { // PostgreSQL error code for undefined_table
          console.error("The kyc_documents table does not exist:", tableError);
          alert("The kyc_documents table doesn't exist in the database. Please run the SQL migration script first.");
          return;
        }
        console.error("Error checking kyc_documents table:", tableError);
      }
      
      // If we get here, the table exists, so try to insert
      const { data, error } = await supabase
        .from('kyc_documents')
        .insert(testDoc)
        .select();
      
      if (error) {
        console.error("Error adding test document:", error);
        
        // Check for specific errors
        if (error.code === '42P01') {
          alert("Error: The kyc_documents table doesn't exist. Please run the SQL migration script first.");
        } else if (error.code === '42703') {
          alert("Error: The kyc_documents table structure is incorrect. Please check the column definitions in your SQL migration.");
        } else if (error.code === '23505') {
          alert("Error: A document with the same ID already exists.");
        } else if (error.code.startsWith('23')) {
          alert("Error: There's a constraint violation. Please check that your document data follows table constraints.");
        } else if (error.code === '42501') {
          alert("Error: You don't have permission to insert records into the kyc_documents table.");
        } else {
          alert(`Error adding document: ${error.message}`);
        }
        return;
      }
      
      console.log("Test document added successfully:", data);
      alert("Test document added successfully! Refreshing the list...");
      fetchDocuments(); // Refresh the list
    } catch (error) {
      console.error("Error adding test document:", error);
      alert(`An unexpected error occurred: ${error.message}`);
    }
  };

  // Render database error UI
  const renderDbConnectionError = () => {
    return (
      <div className="database-error">
        <h2>Database Connection Error</h2>
        <p>Unable to connect to the database. Please check:</p>
        <ul>
          <li>Your internet connection</li>
          <li>Supabase service status</li>
          <li>Environment variables configuration</li>
          <li>Supabase project settings</li>
          <li>If the 'kyc_documents' table exists in your Supabase project</li>
        </ul>
        <p className="error-hint">
          <strong>Hint:</strong> The table may not exist yet. Use the "Add Test Document" button to 
          check if you can create data in the table, or run the SQL migration script to create the table.
        </p>
        <div className="error-actions">
          <button className="btn-primary" onClick={() => {
            checkDatabaseConnection();
            fetchDocuments();
          }}>
            <span className="material-icons">refresh</span> Retry Connection
          </button>
          <button className="btn-outline" onClick={addTestDocument}>
            <span className="material-icons">add</span> Try Adding Test Document
          </button>
        </div>
      </div>
    );
  };

  // Add a manual refresh function
  const handleManualRefresh = async () => {
    try {
      setError(null);
      // Force a new session check
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) {
        onLogout();
        return;
      }
      await fetchDocuments(session);
    } catch (err) {
      console.error("Refresh error:", err);
      setError('Failed to refresh documents. Please try logging out and back in.');
    }
  };

  const renderErrorState = () => (
    <div className="error-state">
      <h3>Unable to load documents</h3>
      <p>{error}</p>
      <div className="error-actions">
        <button 
          className="btn-primary" 
          onClick={handleManualRefresh}
        >
          <span className="material-icons">refresh</span> Try Again
        </button>
        <button 
          className="btn-secondary" 
          onClick={onLogout}
        >
          <span className="material-icons">logout</span> Logout
        </button>
      </div>
    </div>
  );

  return (
    <DashboardLayout onLogout={onLogout}>
      <div className="kyc-documents-page">
        {loading ? (
          <div className="loading-state">Loading...</div>
        ) : error ? (
          renderErrorState()
        ) : (
          // Your existing content render
          renderContent()
        )}
      </div>
    </DashboardLayout>
  );
};

export default KYCDocuments; 
