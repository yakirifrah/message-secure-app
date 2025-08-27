import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import styles from './AuthPage.module.css';

const AuthPage: React.FC = () => {
  const { login, register, isLoading, error } = useAuth();
  const [isLoginMode, setIsLoginMode] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    // Basic validation
    if (!username.trim() || !password.trim()) {
      setFormError('Username and password are required');
      return;
    }

    if (username.length < 3) {
      setFormError('Username must be at least 3 characters long');
      return;
    }

    if (password.length < 6) {
      setFormError('Password must be at least 6 characters long');
      return;
    }

    if (!isLoginMode && password !== confirmPassword) {
      setFormError('Passwords do not match');
      return;
    }

    try {
      if (isLoginMode) {
        await login(username, password);
      } else {
        await register(username, password);
      }
    } catch (error) {
      // Error is already handled by AuthContext
    }
  };

  const toggleMode = () => {
    setIsLoginMode(!isLoginMode);
    setFormError(null);
    setUsername('');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className={styles.authPage}>
      <div className={styles.authContainer}>
        <div className={styles.authHeader}>
          <h1 className={styles.title}>Secure Messaging</h1>
          <p className={styles.subtitle}>
            End-to-end encrypted real-time messaging
          </p>
        </div>

        <div className={styles.authCard}>
          <div className={styles.authTabs}>
            <button
              className={`${styles.tab} ${isLoginMode ? styles.active : ''}`}
              onClick={() => setIsLoginMode(true)}
              type="button"
            >
              Login
            </button>
            <button
              className={`${styles.tab} ${!isLoginMode ? styles.active : ''}`}
              onClick={() => setIsLoginMode(false)}
              type="button"
            >
              Register
            </button>
          </div>

          <form onSubmit={handleSubmit} className={styles.authForm}>
            <div className={styles.formGroup}>
              <label htmlFor="username" className={styles.label}>
                Username
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={styles.input}
                placeholder="Enter your username"
                disabled={isLoading}
                autoComplete="username"
              />
            </div>

            <div className={styles.formGroup}>
              <label htmlFor="password" className={styles.label}>
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={styles.input}
                placeholder="Enter your password"
                disabled={isLoading}
                autoComplete={isLoginMode ? 'current-password' : 'new-password'}
              />
            </div>

            {!isLoginMode && (
              <div className={styles.formGroup}>
                <label htmlFor="confirmPassword" className={styles.label}>
                  Confirm Password
                </label>
                <input
                  id="confirmPassword"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={styles.input}
                  placeholder="Confirm your password"
                  disabled={isLoading}
                  autoComplete="new-password"
                />
              </div>
            )}

            {(error || formError) && (
              <div className={styles.errorMessage}>
                {formError || error}
              </div>
            )}

            <button
              type="submit"
              className={styles.submitButton}
              disabled={isLoading}
            >
              {isLoading ? (
                <span className={styles.loading}>
                  {isLoginMode ? 'Logging in...' : 'Registering...'}
                </span>
              ) : (
                isLoginMode ? 'Login' : 'Register'
              )}
            </button>
          </form>

          <div className={styles.authFooter}>
            <p className={styles.toggleText}>
              {isLoginMode ? "Don't have an account?" : 'Already have an account?'}
              <button
                type="button"
                onClick={toggleMode}
                className={styles.toggleButton}
                disabled={isLoading}
              >
                {isLoginMode ? 'Register here' : 'Login here'}
              </button>
            </p>
          </div>
        </div>

        <div className={styles.features}>
          <div className={styles.feature}>
            <div className={styles.featureIcon}>🔒</div>
            <div className={styles.featureText}>
              <h3>End-to-End Encryption</h3>
              <p>Messages are encrypted with AES-256-GCM</p>
            </div>
          </div>
          <div className={styles.feature}>
            <div className={styles.featureIcon}>⚡</div>
            <div className={styles.featureText}>
              <h3>Real-time Messaging</h3>
              <p>Instant message delivery via Server-Sent Events</p>
            </div>
          </div>
          <div className={styles.feature}>
            <div className={styles.featureIcon}>🛡️</div>
            <div className={styles.featureText}>
              <h3>Secure Authentication</h3>
              <p>JWT-based authentication with bcrypt hashing</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
