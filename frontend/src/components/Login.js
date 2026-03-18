import React, { useState } from 'react';
import axios from 'axios';

const Login = ({ onSuccess, sessionError = '' }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [, setAttempts] = useState(0);      // intentos fallidos
  const [isBlocked, setIsBlocked] = useState(false); // cuenta bloqueada

  const MAX_ATTEMPTS = 3;

  const handleLogin = async (e) => {
    e.preventDefault();

    // Si ya está bloqueado, no hace nada
    if (isBlocked) return;

    try {
      const response = await axios.post('/login', { username, password });
      const { token, role } = response.data;

      localStorage.setItem('token', token);
      localStorage.setItem('role', role);
      axios.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      console.log('Login successful:', response.data);

      // reset de errores e intentos al autenticar correctamente
      setError('');
      setAttempts(0);
      setIsBlocked(false);

      if (typeof onSuccess === 'function') onSuccess({ token, role });
    } catch (err) {
      setAttempts((prev) => {
        const newAttempts = prev + 1;

        if (newAttempts >= MAX_ATTEMPTS) {
          setIsBlocked(true);
          setError('Usuario bloqueado por demasiados intentos fallidos.');
        } else {
          const restantes = MAX_ATTEMPTS - newAttempts;
          setError(`Credenciales inválidas. Intentos restantes: ${restantes}`);
        }

        return newAttempts;
      });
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
        <form onSubmit={handleLogin} aria-label="Login form" autoComplete="off">
          <div className="input-group">
            <span className="icon" aria-hidden="true">👤</span>
            <input
              type="text"
              name="login_user"
              placeholder="USUARIO"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-label="Username"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              data-lpignore="true"
              data-1p-ignore="true"
              disabled={isBlocked}
            />
          </div>
          <div className="input-group">
            <span className="icon" aria-hidden="true">🔒</span>
            <input
              type={showPassword ? 'text' : 'password'}
              name="login_password"
              placeholder="CONTRASEÑA"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-label="Password"
              autoComplete="new-password"
              data-lpignore="true"
              data-1p-ignore="true"
              disabled={isBlocked}
            />
            <button
              type="button"
              className="show-button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              disabled={isBlocked}
            >
              {showPassword ? 'HIDE' : 'SHOW'}
            </button>
          </div>
          <button
            type="submit"
            className="login-button"
            disabled={isBlocked}
          >
            LOGIN
          </button>
        </form>

        {error && <p className="error-message">{error}</p>}
        {!error && sessionError && <p className="error-message">{sessionError}</p>}
      </div>
    </div>
  );
};

export default Login;
