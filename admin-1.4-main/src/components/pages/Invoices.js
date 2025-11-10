// src/components/pages/Invoices.js
import React, { useState, useEffect } from "react";
import { PDFDownloadLink } from "@react-pdf/renderer";
import DashboardLayout from '../Layout/DashboardLayout';
import InvoiceForm from "../invoice/InvoiceForm";
import InvoiceTemplate from "../invoice/InvoiceTemplate";
import CompanyForm from "../invoice/CompanyForm";
import ShareCertificate from "../invoice/ShareCertificate";
import DeclarationOfUBO from "../invoice/DeclarationOfUBO";
import "./Pages.css";
import "../invoice/InvoiceStyles.css";
import { supabase } from "../../SupabaseClient";
import { getPDFSignedUrl } from "../../utils/pdfUtils";
import { cleanupDuplicateInvoiceFiles } from "../../utils/cleanupStorage";

const Invoices = ({ onLogout }) => {
  const [invoiceData, setInvoiceData] = useState(null);
  const [companyData, setCompanyData] = useState(null);
  const [activeForm, setActiveForm] = useState("invoice"); // Track active form
  const [viewMode, setViewMode] = useState("list"); // list, create, view
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [filterStatus, setFilterStatus] = useState("all");
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [sortConfig, setSortConfig] = useState({
    key: 'date',
    direction: 'desc'
  });

  // Sample invoices data for the list view
  const [invoicesList, setInvoicesList] = useState([
    
  ]);

  // Fetch invoices on component mount
  useEffect(() => {
    fetchInvoices();
  }, []);

  // Fetch invoices from Supabase
  const fetchInvoices = async () => {
    setLoading(true);
    setError(null);
    try {
      // Get current user to determine if admin
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Not authenticated");
      
      // Check if user is admin
      const { data: isAdmin, error: adminError } = await supabase.rpc('is_admin_user');
      
      if (adminError) {
        console.warn("Error checking admin status, handling gracefully:", adminError);
        // Continue and assume regular user if we can't verify admin status
      }
      
      // Query invoices from public schema
      let query = supabase.from('invoices');
      
      // Apply filters based on user role
      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }
      
      // Get invoices (admins see all, regular users see their own)
      const { data, error } = await query.select('*').order('date', { ascending: false });
      
      if (error) throw error;
      
      // Map the data to the expected format
      const formattedInvoices = data.map(inv => ({
        id: inv.id,
        invoiceNumber: inv.invoice_number,
        client: inv.client_name,
        email: inv.client_email,
        amount: `€${inv.total.toFixed(2)}`,
        status: inv.status,
        date: inv.date,
        dueDate: inv.due_date,
        approved: inv.approved,
        visibleToClient: inv.visible_to_client,
        pdfUrl: inv.pdf_url,
        paymentStatus: inv.payment_status || false
      }));
      
      setInvoices(formattedInvoices);
    } catch (error) {
      console.error("Error fetching invoices:", error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInvoiceSubmit = (data) => {
    fetchInvoices();
    setInvoiceData(data);
    setViewMode("view");
    setSelectedInvoice(data);
  };

  const handleCompanySubmit = (data) => {
    setCompanyData(data);
  };

  const calculateTotal = (products) => {
    return products.reduce((sum, product) => {
      return sum + (parseFloat(product.quantity) * parseFloat(product.unitPrice));
    }, 0) * 1.21; // Adding 21% VAT
  };

  // Toggle approval status in Supabase
  const approveInvoice = async (invoiceId) => {
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ 
          approved: true, 
          status: 'approved' 
        })
        .eq('id', invoiceId);
      
      if (error) throw error;
      
      // Update the local state
      const updatedInvoices = invoices.map(inv => 
        inv.id === invoiceId 
          ? { ...inv, approved: true, status: 'approved' } 
          : inv
      );
      
      setInvoices(updatedInvoices);
      alert("Invoice approved successfully");
    } catch (error) {
      console.error("Error approving invoice:", error);
      alert("Error approving invoice: " + error.message);
    }
  };

  // Toggle client visibility in Supabase
  const setVisibility = async (invoiceId, visible) => {
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ visible_to_client: visible })
        .eq('id', invoiceId);
      
      if (error) throw error;
      
      // Update the local state
      const updatedInvoices = invoices.map(inv => 
        inv.id === invoiceId 
          ? { ...inv, visibleToClient: visible } 
          : inv
      );
      
      setInvoices(updatedInvoices);
      alert(`Invoice is now ${visible ? 'visible' : 'hidden'} to the client`);
    } catch (error) {
      console.error("Error updating visibility:", error);
      alert("Error updating visibility: " + error.message);
    }
  };

  // Add togglePaymentStatus function
  const togglePaymentStatus = async (invoiceId, currentStatus) => {
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ payment_status: !currentStatus })
        .eq('id', invoiceId);
      
      if (error) throw error;
      
      // Update local state
      const updatedInvoices = invoices.map(inv => 
        inv.id === invoiceId 
          ? { ...inv, paymentStatus: !currentStatus }
          : inv
      );
      
      setInvoices(updatedInvoices);
      alert('Payment status updated successfully');
    } catch (error) {
      console.error('Error updating payment status:', error);
      alert('Error updating payment status');
    }
  };

  // Function to display different content based on viewMode
  const renderContent = () => {
    switch (viewMode) {
      case "list":
        return renderInvoiceList();
      case "create":
        return renderInvoiceCreation();
      case "view":
        return renderInvoiceView();
      default:
        return renderInvoiceList();
    }
  };

  // Filter invoices based on status
  const getFilteredInvoices = () => {
    if (filterStatus === "all") {
      return invoices;
    }
    if (filterStatus === "approved") {
      return invoices.filter(invoice => invoice.approved);
    }
    if (filterStatus === "pending") {
      return invoices.filter(invoice => !invoice.approved);
    }
    if (filterStatus === "visible") {
      return invoices.filter(invoice => invoice.visibleToClient);
    }
    return invoices;
  };

  // Prepare invoice data for PDF
  const prepareInvoiceDataForPDF = (invoice) => {
    return {
      invoiceNumber: invoice.invoiceNumber,
      date: invoice.date,
      dueDate: invoice.dueDate,
      name: invoice.client,
      email: invoice.email,
      address: "Client Address", // This would ideally come from your full data
      companyName: "Client Company",
      products: invoice.products,
      // Add other necessary fields for PDF generation
      subtotal: calculateSubtotal(invoice.products),
      tax: calculateSubtotal(invoice.products) * 0.21,
      total: calculateSubtotal(invoice.products) * 1.21
    };
  };

  const calculateSubtotal = (products) => {
    return products.reduce((sum, product) => {
      return sum + (parseFloat(product.quantity) * parseFloat(product.unitPrice));
    }, 0);
  };

  // Handle view invoice
  const togglePaidStatus = async (invoiceId, currentStatus) => {
    try {
      const { error } = await supabase
        .from('invoices')
        .update({ paid_status: !currentStatus })
        .eq('id', invoiceId);

      if (error) throw error;

      // Update local state
      setInvoices(invoices.map(invoice => 
        invoice.id === invoiceId 
          ? { ...invoice, paid_status: !currentStatus }
          : invoice
      ));

      // Show success message
      alert('Invoice status updated successfully');
    } catch (error) {
      console.error('Error updating paid status:', error);
      alert('Error updating invoice status');
    }
  };

  // Replace PDF download link with a function that gets a signed URL
  const renderPDFDownloadLink = (invoice) => {
    return (
      <button 
        className="icon-btn pdf-btn" 
        title="Download PDF"
        onClick={async () => {
          try {
            // Get signed URL for PDF
            const signedUrl = await getPDFSignedUrl(invoice.pdfUrl);
            window.open(signedUrl, '_blank');
          } catch (error) {
            console.error('Error downloading PDF:', error);
            alert('Could not download PDF. Please try again.');
          }
        }}
      >
        <span className="material-icons">file_download</span>
      </button>
    );
  };

  // Render the invoice list table
  const renderInvoiceList = () => {
    const filteredInvoices = getFilteredInvoices();
    
    const sortedInvoices = [...filteredInvoices].sort((a, b) => {
      // Extract numbers from HOCxxxxxx format for invoice number sorting
      if (sortConfig.key === 'invoiceNumber') {
        const numA = parseInt(a[sortConfig.key].replace('HOC', '')) || 0;
        const numB = parseInt(b[sortConfig.key].replace('HOC', '')) || 0;
        return sortConfig.direction === 'asc' ? numA - numB : numB - numA;
      }
      
      if (sortConfig.key === 'date' || sortConfig.key === 'due_date') {
        return sortConfig.direction === 'asc' 
          ? new Date(a[sortConfig.key]) - new Date(b[sortConfig.key])
          : new Date(b[sortConfig.key]) - new Date(a[sortConfig.key]);
      }
      
      if (sortConfig.key === 'total' || sortConfig.key === 'amount') {
        const amountA = parseFloat(a[sortConfig.key]?.replace('€', '') || 0);
        const amountB = parseFloat(b[sortConfig.key]?.replace('€', '') || 0);
        return sortConfig.direction === 'asc'
          ? amountA - amountB
          : amountB - amountA;
      }
      
      if (sortConfig.key === 'approved' || sortConfig.key === 'visibleToClient') {
        return sortConfig.direction === 'asc'
          ? (a[sortConfig.key] === b[sortConfig.key] ? 0 : a[sortConfig.key] ? -1 : 1)
          : (a[sortConfig.key] === b[sortConfig.key] ? 0 : a[sortConfig.key] ? 1 : -1);
      }
      
      // For strings (client, email, status)
      const valueA = String(a[sortConfig.key] || '');
      const valueB = String(b[sortConfig.key] || '');
      return sortConfig.direction === 'asc'
        ? valueA.localeCompare(valueB)
        : valueB.localeCompare(valueA);
    });

    return (
      <>
        <div className="page-header">
          <h1>Invoices</h1>
          <p className="text-muted">Manage and create invoices</p>
        </div>

        <div className="action-bar">
          <div className="search-container">
            <input type="text" placeholder="Search invoices..." className="search-input" />
            <button className="search-btn">
              <span className="material-icons">search</span>
            </button>
          </div>
          
          <div className="action-buttons">
            <button className="btn-primary" onClick={() => setViewMode("create")}>
              <span className="material-icons">add</span> New Invoice
            </button>
            
            <button className="btn-secondary" onClick={cleanupStorage}>
              <span className="material-icons">cleaning_services</span> Clean Storage
            </button>
            
            <div className="filter-dropdown">
              <button className="btn-outline">
                <span className="material-icons">filter_list</span> 
                Filter: {filterStatus.charAt(0).toUpperCase() + filterStatus.slice(1)}
              </button>
              <div className="filter-dropdown-content">
                <a href="#" onClick={(e) => { e.preventDefault(); setFilterStatus("all"); }}>All</a>
                <a href="#" onClick={(e) => { e.preventDefault(); setFilterStatus("approved"); }}>Approved</a>
                <a href="#" onClick={(e) => { e.preventDefault(); setFilterStatus("pending"); }}>Pending Approval</a>
                <a href="#" onClick={(e) => { e.preventDefault(); setFilterStatus("visible"); }}>Visible to Client</a>
              </div>
            </div>
          </div>
        </div>

        <div className="data-card">
          {sortedInvoices.length === 0 ? (
            <div className="empty-state">
              <span className="material-icons large-icon">description</span>
              <h3>No invoices found</h3>
              <p>No invoices match the current filter criteria</p>
              <button 
                className="btn-primary" 
                onClick={() => setFilterStatus("all")}
              >
                Show All Invoices
              </button>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="data-table">
                <thead>
                  <tr>
                    <th onClick={() => sortInvoices('invoiceNumber')} className="sortable">
                      Invoice # {getSortIcon('invoiceNumber')}
                    </th>
                    <th onClick={() => sortInvoices('client')} className="sortable">
                      Client {getSortIcon('client')}
                    </th>
                    <th onClick={() => sortInvoices('email')} className="sortable">
                      Email {getSortIcon('email')}
                    </th>
                    <th onClick={() => sortInvoices('amount')} className="sortable">
                      Amount {getSortIcon('amount')}
                    </th>
                    <th onClick={() => sortInvoices('status')} className="sortable">
                      Status {getSortIcon('status')}
                    </th>
                    <th onClick={() => sortInvoices('approved')} className="sortable">
                      Approved {getSortIcon('approved')}
                    </th>
                    <th onClick={() => sortInvoices('visibleToClient')} className="sortable">
                      Client Visible {getSortIcon('visibleToClient')}
                    </th>
                    <th onClick={() => sortInvoices('paymentStatus')} className="sortable">
                      Payment Status {getSortIcon('paymentStatus')}
                    </th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {sortedInvoices.map(invoice => (
                    <tr key={invoice.id}>
                      <td>{invoice.invoiceNumber}</td>
                      <td>{invoice.client}</td>
                      <td>{invoice.email}</td>
                      <td>{invoice.amount}</td>
                      <td>
                        <span className={`status-badge ${invoice.status.toLowerCase()}`}>
                          {invoice.status}
                        </span>
                      </td>
                      <td>
                        <label className="toggle-switch">
                          <input 
                            type="checkbox" 
                            checked={invoice.approved}
                            onChange={() => approveInvoice(invoice.id)}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </td>
                      <td>
                        <label className="toggle-switch">
                          <input 
                            type="checkbox" 
                            checked={invoice.visibleToClient}
                            disabled={!invoice.approved}
                            onChange={(e) => setVisibility(invoice.id, e.target.checked)}
                          />
                          <span className="toggle-slider"></span>
                        </label>
                      </td>
                      <td>
                        <label className="toggle-switch">
                          <input 
                            type="checkbox" 
                            checked={invoice.paymentStatus}
                            onChange={() => togglePaymentStatus(invoice.id, invoice.paymentStatus)}
                          />
                          <span className="toggle-slider"></span>
                          <span className="toggle-label">
                            {invoice.paymentStatus ? 'Paid' : 'Unpaid'}
                          </span>
                        </label>
                      </td>
                      <td>
                        <button 
                          className="action-button view-button" 
                          title="View Document"
                          onClick={async () => {
                            try {
                              const signedUrl = await getPDFSignedUrl(invoice.pdfUrl);
                              window.open(signedUrl, '_blank');
                            } catch (error) {
                              console.error('Error viewing document:', error);
                              alert('Could not view document. Please try again.');
                            }
                          }}
                        >
                          <span className="material-icons">visibility</span>
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          
          <div className="pagination">
            <button className="pagination-btn" disabled>
              <span className="material-icons">chevron_left</span>
            </button>
            <button className="pagination-btn active">1</button>
            <button className="pagination-btn">2</button>
            <span className="pagination-separator">...</span>
            <button className="pagination-btn">
              <span className="material-icons">chevron_right</span>
            </button>
          </div>
        </div>
      </>
    );
  };

  // Render the invoice creation forms
  const renderInvoiceCreation = () => {
    return (
      <div className="invoice-creation">
        <div className="page-header with-back-btn">
          <button 
            className="back-button" 
            onClick={() => setViewMode("list")}
          >
            <span className="material-icons">arrow_back</span> Back to Invoices
          </button>
          <h1>Create New Invoice</h1>
        </div>

        <div className="form-tabs">
          <button
            onClick={() => setActiveForm("invoice")}
            className={activeForm === "invoice" ? "tab-btn active" : "tab-btn"}
          >
            Invoice Form
          </button>
          <button
            onClick={() => setActiveForm("company")}
            className={activeForm === "company" ? "tab-btn active" : "tab-btn"}
          >
            Company Form
          </button>
        </div>

        {activeForm === "invoice" ? (
          <div className="form-container">
            <InvoiceForm onSubmit={handleInvoiceSubmit} />
            {invoiceData && (
              <div className="pdf-download">
                <PDFDownloadLink
                  document={<InvoiceTemplate data={invoiceData} />}
                  fileName="invoice.pdf"
                  className="download-btn"
                >
                  {({ loading }) => (
                    <>
                      <span className="material-icons">file_download</span>
                      {loading ? "Generating Invoice..." : "Download Invoice"}
                    </>
                  )}
                </PDFDownloadLink>
              </div>
            )}
          </div>
        ) : (
          <div className="form-container">
            <CompanyForm onSubmit={handleCompanySubmit} />
            {companyData && (
              <div className="pdf-download-group">
                <PDFDownloadLink
                  document={<ShareCertificate data={companyData} />}
                  fileName="share-certificate.pdf"
                  className="download-btn"
                >
                  {({ loading }) => (
                    <>
                      <span className="material-icons">file_download</span>
                      {loading ? "Generating Share Certificate..." : "Download Share Certificate"}
                    </>
                  )}
                </PDFDownloadLink>
                <PDFDownloadLink
                  document={<DeclarationOfUBO data={companyData} />}
                  fileName="declaration-of-ubo.pdf"
                  className="download-btn"
                >
                  {({ loading }) => (
                    <>
                      <span className="material-icons">file_download</span>
                      {loading ? "Generating Declaration..." : "Download Declaration of U.B.O."}
                    </>
                  )}
                </PDFDownloadLink>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  // Render the invoice view mode
  const renderInvoiceView = () => {
    return (
      <div className="invoice-view">
        <div className="page-header with-back-btn">
          <button 
            className="back-button" 
            onClick={() => setViewMode("list")}
          >
            <span className="material-icons">arrow_back</span> Back to Invoices
          </button>
          <h1>View Invoice</h1>
        </div>

        <div className="invoice-details-card">
          <div className="invoice-header">
            <div className="invoice-title">
              <h2>Invoice #{selectedInvoice?.invoiceNumber}</h2>
              <div className="invoice-status-group">
                <span className={`status-badge ${selectedInvoice?.status.toLowerCase()}`}>
                  {selectedInvoice?.status}
                </span>
                {selectedInvoice?.approved ? (
                  <span className="status-badge approved">Approved</span>
                ) : (
                  <span className="status-badge pending-approval">Pending Approval</span>
                )}
                {selectedInvoice?.visibleToClient ? (
                  <span className="status-badge visible">Visible to Client</span>
                ) : (
                  <span className="status-badge hidden">Hidden from Client</span>
                )}
              </div>
            </div>
            <div className="invoice-actions">
              <button 
                className={selectedInvoice?.approved ? "btn-danger" : "btn-success"}
                onClick={() => approveInvoice(selectedInvoice.id)}
              >
                <span className="material-icons">
                  {selectedInvoice?.approved ? "cancel" : "check_circle"}
                </span>
                {selectedInvoice?.approved ? "Revoke Approval" : "Approve Invoice"}
              </button>
              
              <button 
                className={`btn-outline ${!selectedInvoice?.approved ? 'disabled' : ''}`}
                onClick={(e) => setVisibility(selectedInvoice.id, !selectedInvoice.visibleToClient)}
                disabled={!selectedInvoice?.approved}
              >
                <span className="material-icons">
                  {selectedInvoice?.visibleToClient ? "visibility_off" : "visibility"}
                </span>
                {selectedInvoice?.visibleToClient ? "Hide from Client" : "Make Visible to Client"}
              </button>
              
              {invoiceData && (
                <PDFDownloadLink
                  document={<InvoiceTemplate data={invoiceData} />}
                  fileName={`invoice-${selectedInvoice?.invoiceNumber}.pdf`}
                  className="btn-primary"
                >
                  {({ loading }) => (
                    <>
                      <span className="material-icons">file_download</span>
                      {loading ? "Generating..." : "Download PDF"}
                    </>
                  )}
                </PDFDownloadLink>
              )}
            </div>
          </div>

          <div className="invoice-metadata">
            <div className="metadata-item">
              <span className="label">Client:</span>
              <span className="value">{selectedInvoice?.client}</span>
            </div>
            <div className="metadata-item">
              <span className="label">Email:</span>
              <span className="value">{selectedInvoice?.email}</span>
            </div>
            <div className="metadata-item">
              <span className="label">Date:</span>
              <span className="value">{selectedInvoice?.date}</span>
            </div>
            <div className="metadata-item">
              <span className="label">Amount:</span>
              <span className="value">{selectedInvoice?.amount}</span>
            </div>
          </div>

          <div className="invoice-approval-section">
            <h3>Invoice Management</h3>
            <div className="approval-options">
              <div className="approval-option">
                <label className="approval-label">Approval Status:</label>
                <div className="approval-toggle">
                  <label className="toggle-switch large">
                    <input 
                      type="checkbox" 
                      checked={selectedInvoice?.approved}
                      onChange={() => approveInvoice(selectedInvoice.id)}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                  <span className="toggle-label">
                    {selectedInvoice?.approved ? "Approved" : "Pending Approval"}
                  </span>
                </div>
              </div>
              
              <div className="approval-option">
                <label className="approval-label">Client Visibility:</label>
                <div className="approval-toggle">
                  <label className="toggle-switch large">
                    <input 
                      type="checkbox" 
                      checked={selectedInvoice?.visibleToClient}
                      disabled={!selectedInvoice?.approved}
                      onChange={(e) => setVisibility(selectedInvoice.id, e.target.checked)}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                  <span className="toggle-label">
                    {selectedInvoice?.visibleToClient 
                      ? "Visible to Client" 
                      : "Hidden from Client"}
                  </span>
                </div>
                {!selectedInvoice?.approved && (
                  <p className="toggle-help-text">
                    <span className="material-icons info-icon">info</span>
                    Invoice must be approved before it can be made visible to the client
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Invoice Items Table */}
          <div className="invoice-items-section">
            <h3>Invoice Items</h3>
            <div className="table-responsive">
              <table className="data-table invoice-items-table">
                <thead>
                  <tr>
                    <th>Quantity</th>
                    <th>Description</th>
                    <th>Unit Price</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedInvoice?.products.map((product, index) => (
                    <tr key={index}>
                      <td>{product.quantity}</td>
                      <td>{product.description}</td>
                      <td>${parseFloat(product.unitPrice).toFixed(2)}</td>
                      <td>${(product.quantity * product.unitPrice).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan="3" className="text-right"><strong>Subtotal</strong></td>
                    <td>${calculateSubtotal(selectedInvoice?.products || []).toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td colSpan="3" className="text-right"><strong>VAT (21%)</strong></td>
                    <td>${(calculateSubtotal(selectedInvoice?.products || []) * 0.21).toFixed(2)}</td>
                  </tr>
                  <tr className="total-row">
                    <td colSpan="3" className="text-right"><strong>Total</strong></td>
                    <td><strong>${(calculateSubtotal(selectedInvoice?.products || []) * 1.21).toFixed(2)}</strong></td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Placeholder for invoice preview */}
          <div className="invoice-preview">
            <div className="preview-placeholder">
              <span className="material-icons">description</span>
              <p>Invoice Preview</p>
              <p>Use the Download PDF button to view the full invoice</p>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const cleanupStorage = async () => {
    if (window.confirm("This will remove duplicate invoice files from storage. Continue?")) {
      try {
        const result = await cleanupDuplicateInvoiceFiles();
        alert(result.message);
        
        if (result.success) {
          // Refresh the invoices list
          await fetchInvoices();
        }
      } catch (error) {
        console.error("Error during cleanup:", error);
        alert("Error during cleanup: " + error.message);
      }
    }
  };

  const sortInvoices = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const getSortIcon = (key) => {
    if (sortConfig.key !== key) return '↕️';
    return sortConfig.direction === 'asc' ? '↑' : '↓';
  };

  return (
    <DashboardLayout onLogout={onLogout}>
      <div className="page-content">
        {renderContent()}
      </div>
    </DashboardLayout>
  );
};

export default Invoices;
