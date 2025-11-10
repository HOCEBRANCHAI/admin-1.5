// src/components/invoice/CompanyForm.jsx
import React from 'react';

const CompanyForm = ({ onSubmit }) => {
  const handleSubmit = (e) => {
    e.preventDefault();
    // This is a placeholder implementation
    onSubmit({
      companyName: 'Sample Company',
      registrationNumber: 'REG123456',
      address: '123 Business St, City, Country',
      directorName: 'John Smith',
      shareCapital: '10,000',
      dateOfIncorporation: '2023-01-15'
    });
  };

  return (
    <div className="company-form-container">
      <form onSubmit={handleSubmit}>
        <h2 className="form-title">Company Details</h2>
        
        <div className="form-section">
          <div className="form-group">
            <label>Company Name:</label>
            <input type="text" className="form-control" defaultValue="Sample Company" required />
          </div>
          
          <div className="form-group">
            <label>Registration Number:</label>
            <input type="text" className="form-control" defaultValue="REG123456" required />
          </div>
          
          <div className="form-group">
            <label>Address:</label>
            <textarea className="form-control" defaultValue="123 Business St, City, Country" required />
          </div>
          
          <div className="form-group">
            <label>Director Name:</label>
            <input type="text" className="form-control" defaultValue="John Smith" required />
          </div>
          
          <div className="form-group">
            <label>Share Capital:</label>
            <input type="text" className="form-control" defaultValue="10,000" required />
          </div>
          
          <div className="form-group">
            <label>Date of Incorporation:</label>
            <input type="date" className="form-control" defaultValue="2023-01-15" required />
          </div>
        </div>
        
        <div className="form-footer">
          <button type="submit" className="btn btn-primary">
            Generate Documents
          </button>
        </div>
      </form>
    </div>
  );
};

export default CompanyForm;