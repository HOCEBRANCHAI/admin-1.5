// src/App.js
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Invoices from './components/pages/Invoices';
import Documents from './components/pages/Documents';
import Reports from './components/pages/Reports';
import KYCDocuments from './components/pages/KYCDocuments';
import Settings from './components/pages/Settings';
import TransactionRegister from './components/pages/TransactionRegister';
import VATTransactionRegister from './components/pages/VATTransactionRegister';
import './App.css';

const App = () => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);

  useEffect(() => {
    // Check if user is already logged in
    const loggedIn = localStorage.getItem('isLoggedIn') === 'true';
    setIsLoggedIn(loggedIn);
  }, []);

  const handleLoginSuccess = () => {
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('isAdmin');
    localStorage.removeItem('userEmail');
    setIsLoggedIn(false);
  };

  // Protected route component
  const ProtectedRoute = ({ children }) => {
    if (!isLoggedIn) {
      return <Navigate to="/login" />;
    }
    return children;
  };

  return (
    <Router>
      <div className="app">
        <Routes>
          <Route path="/login" element={
            isLoggedIn ? <Navigate to="/" /> : <Login onLoginSuccess={handleLoginSuccess} />
          } />
          
          <Route path="/" element={
            <ProtectedRoute>
              <Dashboard onLogout={handleLogout} />
            </ProtectedRoute>
          } />
          
          <Route path="/invoices" element={
            <ProtectedRoute>
              <Invoices onLogout={handleLogout} />
            </ProtectedRoute>
          } />
          
          <Route path="/documents" element={
            <ProtectedRoute>
              <Documents onLogout={handleLogout} />
            </ProtectedRoute>
          } />
          
          <Route path="/reports" element={
            <ProtectedRoute>
              <Reports onLogout={handleLogout} />
            </ProtectedRoute>
          } />
          
          <Route path="/financial/transaction-register" element={
            <ProtectedRoute>
              <TransactionRegister onLogout={handleLogout} />
            </ProtectedRoute>
          } />

          <Route path="/financial/vat-transaction-register" element={
            <ProtectedRoute>
              <VATTransactionRegister onLogout={handleLogout} />
            </ProtectedRoute>
          } />

          <Route path="/kyc-documents" element={
            <ProtectedRoute>
              <KYCDocuments onLogout={handleLogout} />
            </ProtectedRoute>
          } />
          
          <Route path="/settings" element={
            <ProtectedRoute>
              <Settings onLogout={handleLogout} />
            </ProtectedRoute>
          } />
          
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </div>
    </Router>
  );
};

export default App;
