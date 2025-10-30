import React, { useState } from 'react';
import axios from 'axios';

const Login = ({ onSuccess }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      // Use CRA proxy in development (frontend/package.json -> proxy)
      const response = await axios.post('/login', { username, password });
      const { token, role } = response.data;
      // Store token and role (e.g., in localStorage for simplicity)
      localStorage.setItem('token', token);
      localStorage.setItem('role', role);
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      console.log('Login successful:', response.data);
      // Notify parent to navigate to menu
      if (typeof onSuccess === 'function') onSuccess({ role });
    } catch (err) {
      setError('Credenciales inválidas');
    }
  };

  return (
    <div className="login-container">
      <div className="left-section">
        <div className="circle"></div>
        <h1 className="welcome-text">BIENVENIDO</h1>
        <h2 className="company-name">AUTOS CASTELLÓN</h2>
      </div>
      <div className="right-section">
        <h2 className="title">INGRESAR</h2>
        <form onSubmit={handleLogin} aria-label="Login form">
          <div className="input-group">
            <span className="icon" aria-hidden="true">👤</span>
            <input
              type="text"
              placeholder="USUARIO"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-label="Username"
            />
          </div>
          <div className="input-group">
            <span className="icon" aria-hidden="true">🔒</span>
            <input
              type={showPassword ? 'text' : 'password'}
              placeholder="CONTRASEÑA"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-label="Password"
            />
            <button
              type="button"
              className="show-button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? 'HIDE' : 'SHOW'}
            </button>
          </div>
          <button type="submit" className="login-button">LOGIN</button>
        </form>
        {error && <p className="error-message">{error}</p>}
        <a href="#" className="forgot-password">¿Olvidó la contraseña?</a>
      </div>
    </div>
  );
};

export default Login;
