import { supabase } from "../SupabaseClient";
import { pdf } from '@react-pdf/renderer';
import InvoiceTemplate from "../components/invoice/InvoiceTemplate";

// Generate PDF and return blob
export const generatePDF = async (data) => {
  try {
    const blob = await pdf(<InvoiceTemplate data={data} />).toBlob();
    return blob;
  } catch (error) {
    console.error('Error generating PDF:', error);
    throw new Error('Failed to generate PDF');
  }
};

/**
 * Uploads a PDF blob to Supabase storage
 * @param {Blob} pdfBlob - The PDF blob to upload
 * @param {string} clientId - The client ID to associate with this PDF
 * @param {string} fileName - The name for the PDF file (e.g., invoiceNumber.pdf)
 * @returns {Promise<string>} - The path where the PDF was stored
 */
export const storePDFInStorage = async (pdfBlob, clientId, fileName) => {
  try {
    // Validate inputs to prevent empty files
    if (!pdfBlob) {
      throw new Error('No PDF blob provided for storage');
    }
    
    // Clean up fileName if provided, otherwise generate a timestamp
    let validFileName = fileName;
    if (!validFileName || validFileName === '.pdf') {
      console.warn('No valid filename provided for PDF storage. Using timestamp.');
      validFileName = `invoice_${Date.now()}.pdf`;
    }
    
    // Ensure filename ends with .pdf
    if (!validFileName.toLowerCase().endsWith('.pdf')) {
      validFileName += '.pdf';
    }
    
    // Ensure we have a valid client ID folder
    const validClientId = clientId || 'unknown_client';
    
    // Create folder path
    const filePath = `client_${validClientId}/${validFileName}`;
    
    // Check if file already exists to prevent duplicates
    const { data: existingFiles } = await supabase.storage
      .from('private-invoices')
      .list(`client_${validClientId}`);
    
    if (existingFiles && existingFiles.some(file => file.name === validFileName)) {
      console.log(`File ${validFileName} already exists, using existing file`);
      return filePath;
    }
    
    // Get current user for ownership tracking
    const { data: { user } } = await supabase.auth.getUser();
    const owner = user ? user.id : null;
    
    console.log(`Uploading PDF to path: ${filePath} with owner: ${owner}`);
    
    // Upload the file
    const { error } = await supabase.storage
      .from('private-invoices')
      .upload(filePath, pdfBlob, {
        upsert: true, // Replace if exists
        contentType: 'application/pdf'
      });
    
    if (error) {
      if (error.message.includes('bucket not found')) {
        alert('Error: Storage bucket not found. Please check your Supabase configuration.');
      }
      throw error;
    }
    
    return filePath;
  } catch (error) {
    console.error('Error uploading PDF to storage:', error);
    throw error;
  }
};

// Get a signed URL for a PDF (suitable for admin or client access)
export const getPDFSignedUrl = async (filePath) => {
  try {
    const { data, error } = await supabase.storage
      .from('private-invoices')
      .createSignedUrl(filePath, 3600); // Expires in 1 hour
    
    if (error) {
      console.error('Error getting signed URL:', error);
      throw error;
    }
    
    return data.signedUrl;
  } catch (error) {
    console.error('Error getting PDF URL:', error);
    throw new Error('Failed to get PDF URL');
  }
};

// Get PDF for a specific invoice
export const getInvoicePDF = async (invoiceNumber, clientId) => {
  try {
    // Use the same path format as in storePDFInStorage
    const filePath = `client_${clientId}/${invoiceNumber}.pdf`;
    return await getPDFSignedUrl(filePath);
  } catch (error) {
    console.error(`Error getting PDF for invoice ${invoiceNumber}:`, error);
    throw new Error('Failed to retrieve PDF');
  }
}; 