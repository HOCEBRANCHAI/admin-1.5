import { supabase } from "../SupabaseClient";

/**
 * Utility to clean up duplicate files in the private-invoices bucket
 * Run this from the admin console or as a one-time script
 */
export const cleanupDuplicateInvoiceFiles = async () => {
  try {
    // Get current user to make sure they have admin permissions
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('User not authenticated');
    
    // Check if user is admin
    const { data: isAdmin, error: adminError } = await supabase.rpc('is_admin_user');
    if (adminError || !isAdmin) {
      throw new Error('Admin privileges required to clean up storage');
    }
    
    // List all files in the private-invoices bucket
    const { data: allFiles, error: listError } = await supabase.storage
      .from('private-invoices')
      .list(undefined, { sortBy: { column: 'created_at', order: 'desc' } });
    
    if (listError) throw listError;
    console.log(`Found ${allFiles.length} files in private-invoices bucket`);
    
    // Group files by client ID and invoice number
    const fileGroups = {};
    
    allFiles.forEach(file => {
      const pathParts = file.name.split('/');
      if (pathParts.length !== 2) return; // Skip files not in client/invoice.pdf format
      
      const clientId = pathParts[0];
      const invoiceFile = pathParts[1];
      
      // Skip files without proper naming
      if (!invoiceFile.endsWith('.pdf')) return;
      
      // Extract invoice number from filename 
      const invoiceNumber = invoiceFile.replace('.pdf', '');
      
      const groupKey = `${clientId}/${invoiceNumber}`;
      if (!fileGroups[groupKey]) {
        fileGroups[groupKey] = [];
      }
      
      fileGroups[groupKey].push(file);
    });
    
    // For each group, keep only the newest file
    let deletedCount = 0;
    let keptCount = 0;
    
    for (const [group, files] of Object.entries(fileGroups)) {
      if (files.length <= 1) {
        keptCount += files.length;
        continue; // No duplicates
      }
      
      // Sort by created_at descending
      const sortedFiles = files.sort((a, b) => 
        new Date(b.created_at) - new Date(a.created_at)
      );
      
      // Keep the first (newest) file
      keptCount++;
      
      // Delete the rest
      for (let i = 1; i < sortedFiles.length; i++) {
        const filePath = `${sortedFiles[i].name}`;
        console.log(`Deleting duplicate: ${filePath}`);
        
        const { error: deleteError } = await supabase.storage
          .from('private-invoices')
          .remove([filePath]);
        
        if (deleteError) {
          console.error(`Failed to delete ${filePath}:`, deleteError);
        } else {
          deletedCount++;
        }
      }
    }
    
    // Also check for and remove any invalid files like '.pdf'
    const { data: allDirs } = await supabase.storage
      .from('private-invoices')
      .list();
    
    if (allDirs && allDirs.length > 0) {
      // First check for any empty or invalid PDF files at the root level
      const invalidFiles = allDirs.filter(item => 
        !item.id && (item.name === '.pdf' || item.name === 'undefined.pdf')
      );
      
      for (const invalidFile of invalidFiles) {
        console.log(`Removing invalid file: ${invalidFile.name}`);
        await supabase.storage
          .from('private-invoices')
          .remove([invalidFile.name]);
          
        deletedCount++;
      }
      
      // Then check inside each client directory
      for (const dir of allDirs.filter(item => item.id)) {
        const { data: dirFiles } = await supabase.storage
          .from('private-invoices')
          .list(dir.name);
          
        if (dirFiles) {
          const dirInvalidFiles = dirFiles.filter(file => 
            file.name === '.pdf' || file.name === 'undefined.pdf'
          );
          
          for (const invalidFile of dirInvalidFiles) {
            const filePath = `${dir.name}/${invalidFile.name}`;
            console.log(`Removing invalid file: ${filePath}`);
            await supabase.storage
              .from('private-invoices')
              .remove([filePath]);
              
            deletedCount++;
          }
        }
      }
    }
    
    return {
      success: true,
      message: `Cleanup complete. Kept ${keptCount} files, deleted ${deletedCount} duplicates.`
    };
  } catch (error) {
    console.error('Error cleaning up storage:', error);
    return {
      success: false,
      message: `Cleanup failed: ${error.message}`
    };
  }
}; 