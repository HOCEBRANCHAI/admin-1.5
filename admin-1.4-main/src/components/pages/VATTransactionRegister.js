// src/components/pages/VATTransactionRegister.js
import React, { useState, useEffect } from 'react';
import DashboardLayout from '../Layout/DashboardLayout';
import { supabase } from '../../SupabaseClient';
import './Pages.css';

const VATTransactionRegister = ({ onLogout }) => {
  const [clients, setClients] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState('');
  const [transactionData, setTransactionData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchClients();
  }, []);

  useEffect(() => {
    if (selectedClientId) {
      fetchTransactionRegister();
    } else {
      setTransactionData([]);
    }
  }, [selectedClientId]);

  const fetchClients = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        throw new Error('Not authenticated');
      }

      // Fetch all clients from user_profiles
      const { data: profiles, error: profilesError } = await supabase
        .from('user_profiles')
        .select('user_id, name, company_name, email')
        .order('company_name', { ascending: true, nullsLast: true });

      if (profilesError) {
        throw new Error(`Failed to fetch clients: ${profilesError.message}`);
      }

      setClients(profiles || []);
    } catch (err) {
      console.error('Error fetching clients:', err);
      setError(err.message || 'Failed to fetch clients. Check console for details.');
    } finally {
      setLoading(false);
    }
  };

  const fetchTransactionRegister = async () => {
    try {
      setDataLoading(true);
      setError(null);

      if (!selectedClientId) {
        setTransactionData([]);
        return;
      }

      // Fetch all vat_trigger records for the selected client
      const { data: triggerRecords, error: triggerError } = await supabase
        .from('vat_trigger')
        .select('id, user_id, company_name, files_data, api_response, created_at, created_by')
        .eq('user_id', selectedClientId)
        .order('created_at', { ascending: false });

      if (triggerError) {
        throw new Error(`Failed to fetch transaction register: ${triggerError.message}`);
      }

      // Parse the API responses and extract register entries
      const allTransactions = [];
      
      if (triggerRecords && triggerRecords.length > 0) {
        triggerRecords.forEach((record) => {
          try {
            const apiResponse = record.api_response;
            
            // Check if api_response has results array
            if (apiResponse && apiResponse.results && Array.isArray(apiResponse.results)) {
              apiResponse.results.forEach((result) => {
                if (result.status === 'success' && result.register_entry) {
                  const entry = result.register_entry;
                  
                  // Find the corresponding file info from files_data
                  let fileInfo = null;
                  if (result.file_name && record.files_data && Array.isArray(record.files_data)) {
                    fileInfo = record.files_data.find(
                      file => file.file_name === result.file_name
                    );
                  }

                  allTransactions.push({
                    id: `${record.id}-${result.file_name}`, // Unique ID for each transaction
                    trigger_id: record.id,
                    file_name: result.file_name || fileInfo?.file_name || 'Unknown',
                    document_id: fileInfo?.document_id || null,
                    date: entry.Date || null,
                    vendor_name: entry['Vendor Name'] || null,
                    description: entry.Description || null,
                    net_amount: entry['Nett Amount'] || entry['Nett Amount (EUR)'] || null,
                    vat_amount: entry['VAT Amount'] || entry['VAT Amount (EUR)'] || null,
                    vat_percentage: entry['VAT %'] || null,
                    gross_amount: entry['Gross Amount'] || entry['Gross Amount (EUR)'] || null,
                    type: entry.Type || null,
                    currency: entry.Currency || null,
                    created_at: record.created_at,
                    company_name: record.company_name
                  });
                }
              });
            }
          } catch (parseError) {
            console.error('Error parsing API response for record:', record.id, parseError);
          }
        });
      }

      // Sort by date (most recent first)
      allTransactions.sort((a, b) => {
        if (!a.date && !b.date) return 0;
        if (!a.date) return 1;
        if (!b.date) return -1;
        return new Date(b.date) - new Date(a.date);
      });

      setTransactionData(allTransactions);
    } catch (err) {
      console.error('Error fetching transaction register:', err);
      setError(err.message || 'Failed to fetch transaction register. Check console for details.');
      setTransactionData([]);
    } finally {
      setDataLoading(false);
    }
  };

  const selectedClient = clients.find(c => c.user_id === selectedClientId);

  // Calculate totals
  const totals = transactionData.reduce((acc, transaction) => {
    const netAmount = parseFloat(transaction.net_amount) || 0;
    const vatAmount = parseFloat(transaction.vat_amount) || 0;
    const grossAmount = parseFloat(transaction.gross_amount) || 0;
    
    return {
      netAmount: acc.netAmount + netAmount,
      vatAmount: acc.vatAmount + vatAmount,
      grossAmount: acc.grossAmount + grossAmount,
      count: acc.count + 1
    };
  }, { netAmount: 0, vatAmount: 0, grossAmount: 0, count: 0 });

  const formatCurrency = (amount, currency = 'EUR') => {
    if (amount === null || amount === undefined) return '-';
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount)) return '-';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency || 'EUR',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }).format(numAmount);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '-';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      });
    } catch (e) {
      return dateString;
    }
  };

  return (
    <DashboardLayout onLogout={onLogout}>
      <div className="page-content">
        <div style={{ 
          background: 'white', 
          borderRadius: '8px', 
          padding: '24px', 
          boxShadow: '0 1px 3px rgba(0, 0, 0, 0.1)',
          marginBottom: '20px'
        }}>
          <h1 style={{ 
            margin: '0 0 24px 0', 
            fontSize: '28px', 
            fontWeight: '600', 
            color: '#344767',
            display: 'flex',
            alignItems: 'center',
            gap: '12px'
          }}>
            <span className="material-icons" style={{ fontSize: '32px', color: '#5e72e4' }}>
              receipt_long
            </span>
            VAT Transaction Register
          </h1>

          {error && (
            <div style={{
              padding: '12px 16px',
              backgroundColor: '#fee',
              border: '1px solid #fcc',
              borderRadius: '4px',
              color: '#c33',
              marginBottom: '20px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <span className="material-icons" style={{ fontSize: '20px' }}>error</span>
              {error}
            </div>
          )}

          {/* Client Selection */}
          <div style={{ marginBottom: '24px' }}>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontSize: '14px', 
              fontWeight: '600', 
              color: '#344767' 
            }}>
              Select Client:
            </label>
            <select
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              disabled={loading}
              style={{
                width: '100%',
                maxWidth: '400px',
                padding: '10px 12px',
                border: '1px solid #e5e9f2',
                borderRadius: '6px',
                fontSize: '15px',
                backgroundColor: loading ? '#f5f5f5' : 'white',
                cursor: loading ? 'not-allowed' : 'pointer',
                color: '#344767'
              }}
            >
              <option value="">-- Select a client --</option>
              {clients.map((client) => (
                <option key={client.user_id} value={client.user_id}>
                  {client.company_name || client.name || client.email} {client.email ? `(${client.email})` : ''}
                </option>
              ))}
            </select>
          </div>

          {selectedClientId && (
            <div style={{ marginBottom: '20px', color: '#666', fontSize: '14px' }}>
              <strong>Client:</strong> {selectedClient?.company_name || selectedClient?.name || selectedClient?.email || 'Unknown'}
              {selectedClient?.email && ` (${selectedClient.email})`}
            </div>
          )}

          {/* Loading State */}
          {dataLoading && (
            <div style={{ 
              textAlign: 'center', 
              padding: '40px', 
              color: '#666' 
            }}>
              <span className="material-icons" style={{ 
                fontSize: '48px', 
                animation: 'spin 1s linear infinite',
                display: 'inline-block'
              }}>hourglass_empty</span>
              <p style={{ marginTop: '16px' }}>Loading transaction register...</p>
            </div>
          )}

          {/* Transaction Table */}
          {!dataLoading && selectedClientId && (
            <>
              {transactionData.length > 0 ? (
                <>
                  {/* Table */}
                  <div style={{ 
                    overflowX: 'auto',
                    border: '1px solid #e5e9f2',
                    borderRadius: '8px'
                  }}>
                    <table style={{ 
                      width: '100%', 
                      borderCollapse: 'collapse',
                      minWidth: '1200px'
                    }}>
                      <thead>
                        <tr style={{ 
                          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                          color: 'white'
                        }}>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'left', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>Date</th>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'left', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>File Name</th>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'left', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>Vendor Name</th>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'left', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>Description</th>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'right', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>Net Amount</th>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'right', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>VAT Amount</th>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'right', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>VAT %</th>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'right', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>Gross Amount</th>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'center', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>Type</th>
                          <th style={{ 
                            padding: '14px 16px', 
                            textAlign: 'center', 
                            fontWeight: '600',
                            fontSize: '14px',
                            borderBottom: '2px solid rgba(255,255,255,0.2)'
                          }}>Currency</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactionData.map((transaction, index) => (
                          <tr 
                            key={transaction.id}
                            style={{ 
                              borderBottom: index < transactionData.length - 1 ? '1px solid #e5e9f2' : 'none',
                              backgroundColor: index % 2 === 0 ? '#ffffff' : '#f8f9fa',
                              transition: 'background-color 0.2s'
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#e3f2fd'}
                            onMouseLeave={(e) => e.currentTarget.style.backgroundColor = index % 2 === 0 ? '#ffffff' : '#f8f9fa'}
                          >
                            <td style={{ padding: '12px 16px', fontSize: '14px', color: '#344767' }}>
                              {formatDate(transaction.date)}
                            </td>
                            <td style={{ padding: '12px 16px', fontSize: '14px', color: '#344767' }}>
                              <div style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '6px',
                                maxWidth: '200px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}>
                                <span className="material-icons" style={{ fontSize: '18px', color: '#5e72e4' }}>
                                  description
                                </span>
                                <span title={transaction.file_name}>{transaction.file_name}</span>
                              </div>
                            </td>
                            <td style={{ padding: '12px 16px', fontSize: '14px', color: '#344767', fontWeight: '500' }}>
                              {transaction.vendor_name || '-'}
                            </td>
                            <td style={{ padding: '12px 16px', fontSize: '14px', color: '#344767' }}>
                              <div style={{ 
                                maxWidth: '250px',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }} title={transaction.description}>
                                {transaction.description || '-'}
                              </div>
                            </td>
                            <td style={{ padding: '12px 16px', fontSize: '14px', color: '#344767', textAlign: 'right', fontWeight: '500' }}>
                              {formatCurrency(transaction.net_amount, transaction.currency)}
                            </td>
                            <td style={{ padding: '12px 16px', fontSize: '14px', color: '#344767', textAlign: 'right', fontWeight: '500' }}>
                              {formatCurrency(transaction.vat_amount, transaction.currency)}
                            </td>
                            <td style={{ padding: '12px 16px', fontSize: '14px', color: '#344767', textAlign: 'right', fontWeight: '500' }}>
                              {transaction.vat_percentage !== null && transaction.vat_percentage !== undefined 
                                ? `${parseFloat(transaction.vat_percentage).toFixed(2)}%` 
                                : '-'}
                            </td>
                            <td style={{ padding: '12px 16px', fontSize: '14px', color: '#344767', textAlign: 'right', fontWeight: '600' }}>
                              {formatCurrency(transaction.gross_amount, transaction.currency)}
                            </td>
                            <td style={{ padding: '12px 16px', fontSize: '14px', textAlign: 'center' }}>
                              <span style={{
                                padding: '4px 8px',
                                borderRadius: '4px',
                                fontSize: '12px',
                                fontWeight: '500',
                                backgroundColor: transaction.type === 'Purchase' ? '#e3f2fd' : 
                                                transaction.type === 'Sale' ? '#e8f5e9' : '#fff3e0',
                                color: transaction.type === 'Purchase' ? '#1976d2' : 
                                       transaction.type === 'Sale' ? '#388e3c' : '#f57c00'
                              }}>
                                {transaction.type || '-'}
                              </span>
                            </td>
                            <td style={{ padding: '12px 16px', fontSize: '14px', color: '#344767', textAlign: 'center', fontWeight: '500' }}>
                              {transaction.currency || '-'}
                            </td>
                          </tr>
                        ))}
                        {/* Totals Row */}
                        <tr style={{ 
                          backgroundColor: '#f0f4ff',
                          borderTop: '2px solid #667eea',
                          fontWeight: 'bold'
                        }}>
                          <td colSpan="4" style={{ padding: '14px 16px', fontSize: '15px', color: '#344767', textAlign: 'right' }}>
                            <strong>Total ({totals.count} transactions):</strong>
                          </td>
                          <td style={{ padding: '14px 16px', fontSize: '15px', color: '#344767', textAlign: 'right' }}>
                            <strong>{formatCurrency(totals.netAmount)}</strong>
                          </td>
                          <td style={{ padding: '14px 16px', fontSize: '15px', color: '#344767', textAlign: 'right' }}>
                            <strong>{formatCurrency(totals.vatAmount)}</strong>
                          </td>
                          <td style={{ padding: '14px 16px', fontSize: '15px', color: '#344767', textAlign: 'right' }}>
                            <strong>-</strong>
                          </td>
                          <td style={{ padding: '14px 16px', fontSize: '15px', color: '#344767', textAlign: 'right' }}>
                            <strong>{formatCurrency(totals.grossAmount)}</strong>
                          </td>
                          <td colSpan="2" style={{ padding: '14px 16px' }}></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div style={{ 
                  textAlign: 'center', 
                  padding: '60px 20px', 
                  color: '#999' 
                }}>
                  <span className="material-icons" style={{ fontSize: '64px', marginBottom: '16px', display: 'block' }}>
                    receipt_long
                  </span>
                  <p style={{ fontSize: '16px', margin: 0 }}>No transaction records found for this client.</p>
                  <p style={{ fontSize: '14px', margin: '8px 0 0 0', color: '#bbb' }}>
                    Trigger some invoices first to see transaction data here.
                  </p>
                </div>
              )}
            </>
          )}

          {!selectedClientId && !loading && (
            <div style={{ 
              textAlign: 'center', 
              padding: '60px 20px', 
              color: '#999' 
            }}>
              <span className="material-icons" style={{ fontSize: '64px', marginBottom: '16px', display: 'block' }}>
                person_search
              </span>
              <p style={{ fontSize: '16px', margin: 0 }}>Please select a client to view their transaction register.</p>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
};

export default VATTransactionRegister;

