import React, { useState } from 'react';
import { supabase } from '../SupabaseClient';
import './Login.css';

const Login = ({ onLoginSuccess }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      // Sign in with Supabase
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      });

      if (error) throw error;

      const { data: roleData, error: roleError } = await supabase
      .from('user_roles')
      .select('role')
      .eq('user_id', data.user.id)
      .maybeSingle();  // Use maybeSingle() instead of single()
    
    if (roleError) {
      console.error("Role lookup error:", roleError.message);
      throw new Error("Failed to verify user permissions");
    }
    
    if (!roleData || !roleData.role) {
      console.warn("User has no role assigned.");
      throw new Error("Only administrators can access this dashboard");
    }
    

      // Only allow admin users to proceed
      if (roleData && roleData.role === 'admin') {
        // Store login state and admin email
        localStorage.setItem('isLoggedIn', 'true');
        localStorage.setItem('isAdmin', 'true');
        localStorage.setItem('userEmail', data.user.email || email);
        
        // Call success callback
        if (onLoginSuccess) {
          onLoginSuccess();
        }
      } else {
        // User is not an admin
        // Sign them out immediately
        await supabase.auth.signOut();
        throw new Error('Only administrators can access this dashboard');
      }
    } catch (err) {
      console.error('Login error:', err);
      setError(err.message || 'Failed to log in');
      
      // Clear password field on error
      setPassword('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h2>Admin Dashboard</h2>
        <p>Enter your credentials to login</p>
        
        <form onSubmit={handleSubmit}>
          <div className="input-field">
            <label>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          
          <div className="input-field">
            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          
          {error && <div className="error-message">{error}</div>}
          
          <button 
            type="submit" 
            className="login-button"
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;