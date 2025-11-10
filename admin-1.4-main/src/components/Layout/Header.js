// src/components/Layout/Header.js
import React, { useState, useEffect } from 'react';
import { supabase } from '../../SupabaseClient';
import './Layout.css';

const Header = ({ toggleSidebar, onLogout }) => {
  const [userEmail, setUserEmail] = useState('');
  const [userName, setUserName] = useState('');
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUserInfo();
  }, []);

  const fetchUserInfo = async () => {
    try {
      setLoading(true);
      
      // Get current user from auth
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        console.error('Error getting user:', userError);
        // Fallback to localStorage if auth fails
        const storedEmail = localStorage.getItem('userEmail');
        if (storedEmail) {
          setUserEmail(storedEmail);
          const emailName = storedEmail.split('@')[0];
          setUserName(emailName.charAt(0).toUpperCase() + emailName.slice(1));
        }
        return;
      }

      // Get user email from auth (this is the admin's email from login)
      const email = user.email || localStorage.getItem('userEmail') || '';
      setUserEmail(email);

      // Check admin status
      const { data: userRole, error: roleError } = await supabase
        .from('user_roles')
        .select('role')
        .eq('user_id', user.id)
        .single();

      if (!roleError && userRole?.role === 'admin') {
        setIsAdmin(true);
        
        // For admin users, use auth user metadata or email
        // Check if there's metadata with name
        const metadata = user.user_metadata || {};
        const name = metadata.name || metadata.full_name || metadata.display_name;
        
        if (name) {
          setUserName(name);
        } else {
          // Use email username part as name (capitalized)
          const emailName = email.split('@')[0];
          setUserName(emailName.charAt(0).toUpperCase() + emailName.slice(1));
        }
      } else {
        // If not admin, still show email
        const emailName = email.split('@')[0];
        setUserName(emailName.charAt(0).toUpperCase() + emailName.slice(1));
      }
    } catch (error) {
      console.error('Error fetching user info:', error);
      // Fallback to localStorage if there's an error
      const storedEmail = localStorage.getItem('userEmail');
      if (storedEmail) {
        setUserEmail(storedEmail);
        const emailName = storedEmail.split('@')[0];
        setUserName(emailName.charAt(0).toUpperCase() + emailName.slice(1));
      } else {
        // Last resort: try to get from auth
        const { data: { user } } = await supabase.auth.getUser();
        if (user?.email) {
          setUserEmail(user.email);
          const emailName = user.email.split('@')[0];
          setUserName(emailName.charAt(0).toUpperCase() + emailName.slice(1));
        }
      }
    } finally {
      setLoading(false);
    }
  };
  
  return (
    <header className="dashboard-header">
      <div className="header-left">
        <div className="search-wrapper">
          <input type="text" placeholder="Q Search transactions..." className="search-input" />
          <span className="material-icons search-icon">search</span>
        </div>
      </div>
      
      <div className="header-right">
        <div className="header-actions">
          <button className="notification-btn">
            <span className="material-icons">notifications</span>
            <span className="badge">3</span>
          </button>
          
          <div className="user-dropdown">
            <div className="user-info">
              <div className="avatar">
                <span className="material-icons">account_circle</span>
              </div>
              <span className="material-icons dropdown-icon">arrow_drop_down</span>
            </div>
            
            <div className="dropdown-menu">
              <div className="dropdown-header">
                <div className="dropdown-user-info">
                  <div className="dropdown-avatar">
                    <span className="material-icons">account_circle</span>
                  </div>
                  <div className="dropdown-user-details">
                    <div className="dropdown-user-name">{userName}</div>
                    <div className="dropdown-user-email">{userEmail}</div>
                    {isAdmin && (
                      <div className="dropdown-admin-badge">
                        <span className="material-icons">admin_panel_settings</span>
                        <span>Administrator</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="dropdown-divider"></div>
              <a href="#profile" className="dropdown-item">
                <span className="material-icons">person</span> Profile
              </a>
              <a href="#settings" className="dropdown-item">
                <span className="material-icons">settings</span> Settings
              </a>
              <div className="dropdown-divider"></div>
              <button className="dropdown-item logout-btn" onClick={onLogout}>
                <span className="material-icons">logout</span> Logout
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;