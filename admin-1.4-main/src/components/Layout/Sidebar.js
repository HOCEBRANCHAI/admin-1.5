// src/components/Layout/Sidebar.js
import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import './Layout.css';

const Sidebar = ({ isOpen }) => {
  const location = useLocation();
  
  // Determine active item from current path
  const getActiveItemFromPath = () => {
    const path = location.pathname;
    if (path.includes('/financial/transaction-register') && !path.includes('vat-transaction-register')) return 'transaction-register';
    if (path.includes('/financial/vat-transaction-register')) return 'vat-transaction-register';
    if (path.includes('/financial/vat-analysis')) return 'vat-analysis';
    if (path.includes('/financial')) return 'transaction-register';
    const currentPath = location.pathname.split('/')[1] || 'dashboard';
    return currentPath;
  };
  
  const [activeItem, setActiveItem] = useState(getActiveItemFromPath());
  const [expandedItems, setExpandedItems] = useState(() => {
    const path = location.pathname;
    if (path.includes('/financial')) return ['financial-dashboard'];
    return [];
  });
  
  useEffect(() => {
    setActiveItem(getActiveItemFromPath());
    const path = location.pathname;
    if (path.includes('/financial')) {
      setExpandedItems(['financial-dashboard']);
    }
  }, [location.pathname]);
  
  const menuItems = [
    { id: 'dashboard', icon: 'dashboard', label: 'Dashboard', path: '/' },
    { id: 'invoices', icon: 'receipt', label: 'Invoices', path: '/invoices' },
    { 
      id: 'financial-dashboard', 
      icon: 'account_balance_wallet', 
      label: 'Financial Dashboard', 
      path: '/financial',
      subItems: [
        { id: 'transaction-register', label: 'Transaction Register', path: '/financial/transaction-register' },
        { id: 'vat-transaction-register', label: 'VAT Transaction Register', path: '/financial/vat-transaction-register' },
        { id: 'vat-analysis', label: 'VAT Analysis', path: '/financial/vat-analysis' }
      ]
    },
    { id: 'documents', icon: 'folder', label: 'Financial Documents', path: '/documents' },
    { id: 'reports', icon: 'description', label: 'Financial Reports', path: '/reports' },
    { id: 'kyc-documents', icon: 'folder', label: 'KYC Documents', path: '/kyc-documents' },
  ];
  
  const toggleExpand = (id) => {
    setExpandedItems(prev => 
      prev.includes(id) 
        ? prev.filter(item => item !== id)
        : [...prev, id]
    );
  };
  
  const handleItemClick = (id) => {
    setActiveItem(id);
  };
  
  const isItemActive = (item) => {
    if (item.subItems) {
      return item.subItems.some(subItem => subItem.id === activeItem);
    }
    return item.id === activeItem;
  };
  
  const isSubItemActive = (subItemId) => {
    return subItemId === activeItem;
  };
  
  return (
    <aside className={`sidebar ${isOpen ? 'open' : 'closed'}`}>
      <div className="sidebar-header">
        <div className="sidebar-logo-container">
          <div className="sidebar-logo-square">
            <span className="sidebar-logo-text">HC</span>
          </div>
          <span className="sidebar-company-name">House of Companies</span>
        </div>
      </div>
      
      <nav className="sidebar-nav">
        <ul className="nav-menu">
          {menuItems.map(item => (
            <li key={item.id} className="nav-item-wrapper">
              {item.subItems ? (
                <>
                  <div 
                    className={`nav-item ${isItemActive(item) ? 'active' : ''}`}
                    onClick={() => toggleExpand(item.id)}
                  >
                    <div className="nav-link">
                      <span className="material-icons">{item.icon}</span>
                      <span className="nav-text">{item.label}</span>
                      <span className={`material-icons chevron ${expandedItems.includes(item.id) ? 'expanded' : ''}`}>
                        keyboard_arrow_down
                      </span>
                    </div>
                  </div>
                  {expandedItems.includes(item.id) && (
                    <ul className="sub-menu" onClick={(e) => e.stopPropagation()}>
                      {item.subItems.map(subItem => (
                        <li key={subItem.id}>
                          <Link 
                            to={subItem.path}
                            className={`sub-nav-link ${isSubItemActive(subItem.id) ? 'active' : ''}`}
                            onClick={() => handleItemClick(subItem.id)}
                          >
                            <span className="sub-nav-text">{subItem.label}</span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <div 
                  className={`nav-item ${item.id === activeItem ? 'active' : ''}`}
                  onClick={() => handleItemClick(item.id)}
                >
                  <Link to={item.path} className="nav-link">
                    <span className="material-icons">{item.icon}</span>
                    <span className="nav-text">{item.label}</span>
                  </Link>
                </div>
              )}
            </li>
          ))}
        </ul>
      </nav>
      
      <div className="sidebar-footer">
        <div className="help-card">
          <span className="material-icons help-icon">help_outline</span>
          <div className="help-content">
            <p>Need help?</p>
            <a href="#help" className="help-link">Visit our support</a>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
