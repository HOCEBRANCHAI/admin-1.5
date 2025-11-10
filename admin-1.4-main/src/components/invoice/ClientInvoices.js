import React, { useState, useEffect } from 'react';
import { supabase } from '../../SupabaseClient';
import { getPDFSignedUrl } from '../../utils/pdfUtils';
import './ClientInvoices.css';

const ClientInvoices = () => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [viewingPdf, setViewingPdf] = useState(null);

  useEffect(() => {
    fetchInvoices();
  }, []);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      setError(null);

      // Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      
      if (userError) throw userError;
      if (!user) throw new Error('Not authenticated');

      console.log('Fetching invoices for user:', user.id);
      
      // Fetch invoices for the current client that are approved and visible to client
      const { data, error } = await supabase
        .from('invoices')
        .select('*')
        .eq('auth_user_id', user.id)
        .eq('approved', true)
        .eq('visible_to_client', true)
        .order('date', { ascending: false });

      if (error) throw error;

      console.log('Fetched invoices:', data);
      setInvoices(data || []);
    } catch (err) {
      console.error('Error fetching invoices:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const viewInvoice = async (invoice) => {
    try {
      setLoading(true);
      
      // Get a signed URL for the PDF
      const pdfUrl = await getPDFSignedUrl(invoice.pdf_url);
      
      console.log('Opening PDF URL:', pdfUrl);
      setViewingPdf(pdfUrl);
      
      // Open PDF in new tab
      window.open(pdfUrl, '_blank');
    } catch (err) {
      console.error('Error viewing invoice:', err);
      alert(`Error viewing invoice: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !invoices.length) {
    return <div className="loading">Loading your invoices...</div>;
  }

  if (error) {
    return <div className="error">Error: {error}</div>;
  }

  if (!invoices.length) {
    return <div className="no-invoices">You don't have any invoices yet.</div>;
  }

  return (
    <div className="client-invoices-container">
      <h1>Your Invoices</h1>
      
      <div className="invoices-list">
        <table>
          <thead>
            <tr>
              <th>Invoice #</th>
              <th>Date</th>
              <th>Due Date</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {invoices.map((invoice) => (
              <tr key={invoice.id}>
                <td>{invoice.invoice_number}</td>
                <td>{new Date(invoice.date).toLocaleDateString()}</td>
                <td>{new Date(invoice.due_date).toLocaleDateString()}</td>
                <td>${invoice.total.toFixed(2)}</td>
                <td>
                  <span className={`status-badge ${invoice.status.toLowerCase()}`}>
                    {invoice.status}
                  </span>
                </td>
                <td>
                  <button 
                    className="view-button"
                    onClick={() => viewInvoice(invoice)}
                    disabled={loading}
                  >
                    View Invoice
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default ClientInvoices; 