import React, { useEffect, useState } from 'react';
import axios from 'axios';

const Login = ({ onSuccess, sessionError = '' }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [, setAttempts] = useState(0);
  const [isBlocked, setIsBlocked] = useState(false);
  const [allowUsernameEdit, setAllowUsernameEdit] = useState(false);
  const [allowPasswordEdit, setAllowPasswordEdit] = useState(false);

  const MAX_ATTEMPTS = 3;

  useEffect(() => {
    delete axios.defaults.headers.common.Authorization;
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (isBlocked) return;
    const cleanedUsername = username.trim();
    if (!cleanedUsername || !password) {
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      localStorage.removeItem('username');
      delete axios.defaults.headers.common.Authorization;
      setError('Ingrese usuario y contraseña.');
      return;
    }

    try {
      const response = await axios.post('/login', { username: cleanedUsername, password });
      const { token, role, username: loggedUsername } = response.data;

      localStorage.setItem('token', token);
      localStorage.setItem('role', role);
      localStorage.setItem('username', loggedUsername || cleanedUsername);
      axios.defaults.headers.common.Authorization = `Bearer ${token}`;

      setError('');
      setAttempts(0);
      setIsBlocked(false);

      if (typeof onSuccess === 'function') {
        onSuccess({ token, role, username: loggedUsername || cleanedUsername });
      }
    } catch (err) {
      localStorage.removeItem('token');
      localStorage.removeItem('role');
      localStorage.removeItem('username');
      delete axios.defaults.headers.common.Authorization;
      const backendMessage = err.response?.data?.message;
      if (backendMessage === 'Usuario deshabilitado') {
        setError(backendMessage);
        return;
      }
      setAttempts((prev) => {
        const newAttempts = prev + 1;
        if (newAttempts >= MAX_ATTEMPTS) {
          setIsBlocked(true);
          setError('Usuario bloqueado por demasiados intentos fallidos.');
        } else {
          const restantes = MAX_ATTEMPTS - newAttempts;
          setError(`Credenciales invalidas. Intentos restantes: ${restantes}`);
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
        <h2 className="company-name">AUTOS CASTELLON</h2>
      </div>
      <div className="right-section">
        <form onSubmit={handleLogin} aria-label="Login form" autoComplete="off" data-form-type="other">
          <input
            type="text"
            name="fake_username"
            autoComplete="username"
            tabIndex={-1}
            aria-hidden="true"
            style={{ display: 'none' }}
          />
          <input
            type="password"
            name="fake_password"
            autoComplete="current-password"
            tabIndex={-1}
            aria-hidden="true"
            style={{ display: 'none' }}
          />
          <div className="input-group">
            <span className="icon" aria-hidden="true">👤</span>
            <input
              type="text"
              name="no_fill_user"
              placeholder="USUARIO"
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onFocus={() => setAllowUsernameEdit(true)}
              onMouseDown={() => setAllowUsernameEdit(true)}
              aria-label="Username"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              readOnly={!allowUsernameEdit}
              data-form-type="other"
              data-lpignore="true"
              data-1p-ignore="true"
              disabled={isBlocked}
            />
          </div>
          <div className="input-group">
            <span className="icon" aria-hidden="true">🔒</span>
            <input
              type={showPassword ? 'text' : 'password'}
              name="no_fill_password"
              placeholder="CONTRASENA"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onFocus={() => setAllowPasswordEdit(true)}
              onMouseDown={() => setAllowPasswordEdit(true)}
              aria-label="Password"
              autoComplete="new-password"
              readOnly={!allowPasswordEdit}
              data-form-type="other"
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
