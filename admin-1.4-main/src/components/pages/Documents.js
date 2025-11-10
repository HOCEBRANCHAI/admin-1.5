import React, { useState, useEffect } from "react";
import DashboardLayout from '../Layout/DashboardLayout';
import { supabase } from "../../SupabaseClient";
import "./Pages.css";

const Documents = ({ onLogout }) => {
  const [documents, setDocuments] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedYear, setSelectedYear] = useState('2025');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedUserId, setSelectedUserId] = useState('all');
  const [yearFolders, setYearFolders] = useState(['2023', '2024', '2025']);
  const [users, setUsers] = useState([]);
  const [userProfiles, setUserProfiles] = useState({});

  // Document categories matching client-side
  const documentCategories = {
    'all': {
      name: 'All Documents',
      icon: '📁',
      types: []
    },
    'invoices': {
      name: 'Invoices',
      icon: '🧾',
      types: [
        'Sales Invoice',
        'Purchase Invoice',
        'Tax Invoice'
      ]
    },
    'financial_statements': {
      name: 'Financial Statements',
      icon: '📊',
      types: [
        'Profit & Loss Statement',
        'Balance Sheet',
        'Cash Flow Statement',
        'Audited Financial Report'
      ]
    },
    'tax_compliance': {
      name: 'Tax & Compliance',
      icon: '📋',
      types: [
        'Business Tax Return',
        'GST/VAT Return',
        'Withholding Tax Statement',
        'Tax Clearance Certificate'
      ]
    },
    'banking_investment': {
      name: 'Banking & Investment',
      icon: '🏦',
      types: [
        'Business Bank Statement',
        'Fixed Deposit Certificate',
        'Investment Portfolio',
        'Loan & Credit Agreement'
      ]
    },
    'accounts': {
      name: 'Accounts Payable & Receivable',
      icon: '💰',
      types: [
        'Outstanding Invoice',
        'Payment Record',
        'Accounts Receivable Report',
        'Accounts Payable Report'
      ]
    },
    'valuation': {
      name: 'Company Valuation & Shareholding',
      icon: '📈',
      types: [
        'Shareholder Agreement',
        'Company Valuation Report',
        'Business Ownership Document',
        'Share Certificate'
      ]
    },
    'debt_loan': {
      name: 'Debt & Loan Documentation',
      icon: '📝',
      types: [
        'Loan Agreement',
        'Repayment Schedule',
        'Collateral Documentation',
        'Debt Restructuring Agreement'
      ]
    },
    'other_documents': {
      name: 'Other Documents',
      icon: '📄',
      types: [
        'Contract',
        'Agreement',
        'Certificate',
        'License',
        'Permit',
        'Report',
        'Statement',
        'Other'
      ]
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  useEffect(() => {
    fetchDocuments();
    fetchInvoices();
  }, [selectedYear, selectedCategory, selectedUserId]);

  const fetchUsers = async () => {
    try {
      // First get all documents to get user IDs
      const { data: documents, error: docError } = await supabase
        .from('financial_documents')
        .select('user_id');

      if (docError) throw docError;

      if (documents && documents.length > 0) {
        // Get unique user IDs
        const uniqueUserIds = [...new Set(documents.map(doc => doc.user_id))];

        // Fetch user profiles for these users
        const { data: profiles, error: profileError } = await supabase
          .from('user_profiles')
          .select('user_id, name, email, company_name')
          .in('user_id', uniqueUserIds);

        if (profileError) {
          console.error('Error fetching profiles:', profileError);
          throw profileError;
        }

    

        // Create a map of user profiles
        const profileMap = {};
        profiles.forEach(profile => {
          profileMap[profile.user_id] = profile;
        });

        setUserProfiles(profileMap);
        
        // Create users array with profile information
        const usersWithProfiles = uniqueUserIds.map(userId => {
          const profile = profileMap[userId] || {};
          return {
            id: userId,
            name: profile.full_name || 'Unknown User',
            email: profile.email || 'No Email',
            company: profile.company_name || 'No Company'
          };
        });

    
        setUsers(usersWithProfiles);
      }
    } catch (error) {
      console.error('Error fetching users:', error);
      setError('Failed to fetch users');
    }
  };

  const fetchInvoices = async () => {
    if (selectedCategory !== 'all' && selectedCategory !== 'invoices') return;
    
    try {
      // Fetch invoices from financial_documents table
      let query = supabase
        .from('financial_documents')
        .select('*')
        .eq('category', 'invoices')
        .order('created_at', { ascending: false });

      if (selectedUserId !== 'all') {
        query = query.eq('user_id', selectedUserId);
      }

      if (selectedYear !== 'all') {
        query = query.eq('year', selectedYear);
      }

      const { data: invoicesData, error: invoicesError } = await query;

      if (invoicesError) throw invoicesError;

      // If we have invoices, fetch user profiles separately
      if (invoicesData && invoicesData.length > 0) {
        const uniqueUserIds = [...new Set(invoicesData.map(invoice => invoice.user_id))];
        
        const { data: profiles, error: profilesError } = await supabase
          .from('user_profiles')
          .select('user_id, email, company_name')
          .in('user_id', uniqueUserIds);

        if (profilesError) throw profilesError;

        // Create a map of user profiles
        const profileMap = {};
        profiles.forEach(profile => {
          profileMap[profile.user_id] = profile;
        });

        // Transform invoice data with user profile information
        const transformedInvoices = invoicesData.map(invoice => ({
          id: invoice.id,
          user_id: invoice.user_id,
          doc_type: invoice.doc_type || 'Invoice',
          category: 'invoices',
          year: invoice.year,
          file_path: invoice.file_path,
          invoice_number: invoice.invoice_number,
          amount: invoice.amount,
          status: invoice.status,
          user_profile: profileMap[invoice.user_id] || {
            email: 'No Email',
            company_name: 'No Company'
          }
        }));

        setInvoices(transformedInvoices);
      } else {
        setInvoices([]);
      }
    } catch (error) {
      console.error('Error fetching invoices:', error);
      setInvoices([]);
    }
  };

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      setError(null);

      // Get current session and check admin status
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      if (!session) throw new Error('No session found');

      const { data: userRole, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', session.user.id)
        .single();

      if (roleError) throw roleError;
      if (userRole?.role !== 'admin') {
        setError('You must be an admin to view documents');
        return;
      }

      // Only fetch documents if not viewing invoices exclusively
      if (selectedCategory !== 'invoices') {
        let query = supabase
          .from('financial_documents')
          .select('*')
          .order('id', { ascending: false });

        if (selectedUserId !== 'all') {
          query = query.eq('user_id', selectedUserId);
        }

        const { data: documents, error: documentsError } = await query;
        if (documentsError) throw documentsError;

        // Filter documents
        let filteredDocs = documents;
        if (selectedYear !== 'all') {
          filteredDocs = filteredDocs.filter(doc => doc.year === selectedYear);
        }
        if (selectedCategory !== 'all') {
          filteredDocs = filteredDocs.filter(doc => doc.category === selectedCategory);
        }

        // Get signed URLs and check if files exist
        const docsWithUrls = await Promise.all(
          filteredDocs.map(async (doc) => {
            if (doc.file_path) {
              try {
                // First check if the file exists in storage
                const { data: fileExists, error: fileCheckError } = await supabase
                  .storage
                  .from('financial-documents')
                  .list(doc.file_path.split('/').slice(0, -1).join('/'), {
                    limit: 1,
                    search: doc.file_path.split('/').pop()
                  });

                // If file doesn't exist or there's an error, skip this document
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
                  signed_url: urlData.signedUrl,
                  user_profile: userProfiles[doc.user_id] || {
                    full_name: 'Unknown User',
                    email: 'No Email'
                  }
                };
              } catch (error) {
                console.error('Error checking file or getting signed URL:', error);
                return null;
              }
            }
            return null;
          })
        );

        // Filter out null values (documents that don't exist in storage)
        const validDocs = docsWithUrls.filter(doc => doc !== null);

        // Combine documents and invoices based on category
        const allDocs = selectedCategory === 'invoices' 
          ? invoices 
          : selectedCategory === 'all' 
            ? [...validDocs, ...invoices]
            : validDocs;

        setDocuments(allDocs);
      } else {
        // If only viewing invoices, set documents to invoices
        setDocuments(invoices);
      }
    } catch (error) {
      console.error('Error in fetchDocuments:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const renderContent = () => {
    if (loading) {
      return (
        <div className="placeholder-content">
          <span className="material-icons large-icon">hourglass_empty</span>
          <h2>Loading Documents...</h2>
          <p>Please wait while we fetch the documents.</p>
        </div>
      );
    }

    if (error) {
      return (
        <div className="placeholder-content">
          <span className="material-icons large-icon">error_outline</span>
          <h2>Error</h2>
          <p>{error}</p>
        </div>
      );
    }

    if (documents.length === 0) {
      return (
        <div className="placeholder-content">
          <span className="material-icons large-icon">folder_open</span>
          <h2>No Documents Found</h2>
          <p>There are no documents matching your criteria.</p>
        </div>
      );
    }

    return (
      <div className="data-card">
        <div className="table-responsive">
          <table className="data-table">
            <thead>
              <tr>
                <th>Email</th>
                <th>Company</th>
                <th>Document Type</th>
                <th>Category</th>
                <th>Year</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {documents.map((doc) => (
                <tr key={doc.id}>
                  <td>{doc.user_profile?.email || 'No Email'}</td>
                  <td>{doc.user_profile?.company_name || 'No Company'}</td>
                  <td>
                    <span className="doc-type">{doc.doc_type}</span>
                  </td>
                  <td>
                    <span className="category-badge">
                      {documentCategories[doc.category]?.icon} {documentCategories[doc.category]?.name || doc.category}
                    </span>
                  </td>
                  <td>
                    <span className="year-badge">{doc.year}</span>
                  </td>
                  <td>
                    <div className="action-buttons">
                      {doc.signed_url && (
                        <button
                          onClick={() => window.open(doc.signed_url, '_blank')}
                          className="action-button view-button"
                        >
                          <span className="material-icons">visibility</span>
                          View
                        </button>
                      )}
                      {doc.invoice_number && (
                        <button
                          className="action-button invoice-button"
                          title={`Invoice #${doc.invoice_number} - ${doc.amount}`}
                        >
                          <span className="material-icons">receipt</span>
                          Invoice #{doc.invoice_number}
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
    );
  };

  return (
    <DashboardLayout onLogout={onLogout}>
      <div className="page-content">
        <div className="page-header">
          <h1>Financial Documents</h1>
          <p className="text-muted">View all uploaded financial documents</p>
        </div>

        <div className="filters-section">
          {/* User Filter Dropdown */}
          <div className="user-selector">
            <div className="user-selector-label">Select User:</div>
            <select
              value={selectedUserId}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="user-select"
            >
              <option value="all">All Users</option>
              {users.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.email} - {user.company}
                </option>
              ))}
            </select>
          </div>

          <div className="year-selector">
            <div className="year-selector-label">Select Year:</div>
            <div className="year-tabs">
              <button
                className={`year-tab ${selectedYear === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedYear('all')}
              >
                All Years
              </button>
              {yearFolders.map((year) => (
                <button
                  key={year}
                  className={`year-tab ${selectedYear === year ? 'active' : ''}`}
                  onClick={() => setSelectedYear(year)}
                >
                  {year}
                </button>
              ))}
            </div>
          </div>

          <div className="category-selector">
            <div className="category-selector-label">Document Category:</div>
            <div className="category-buttons">
              {Object.entries(documentCategories).map(([key, value]) => (
                <button
                  key={key}
                  className={`category-button ${selectedCategory === key ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(key)}
                >
                  <span className="category-icon">{value.icon}</span>
                  {value.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {renderContent()}
      </div>
    </DashboardLayout>
  );
};

export default Documents; 
