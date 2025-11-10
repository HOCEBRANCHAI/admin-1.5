// src/components/Dashboard.js
import React from 'react';
import DashboardLayout from './Layout/DashboardLayout';
import './Dashboard.css';

const Dashboard = ({ onLogout }) => {
 
  
  
  
  return (
    <DashboardLayout onLogout={onLogout}>
      <div className="dashboard-content">
        <div className="dashboard-header-section">
          <h1>Dashboard</h1>
          <p className="text-muted">Welcome back, Admin</p>
        </div>
        
       
        
        
      </div>
    </DashboardLayout>
  );
};

export default Dashboard;