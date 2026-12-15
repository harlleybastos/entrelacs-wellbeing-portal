import { useState, type FormEvent } from 'react';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { BrandMark } from '../components/PortalLayout';
import { ApiError } from '../lib/api';

export function LoginPage() {
  const { user, signIn } = useAuth();
  const [email, setEmail] = useState('alex.morgan@northstar.demo');
  const [password, setPassword] = useState('DemoPass123!');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={user.role === 'hr_admin' ? '/hr' : '/employee'} replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : 'Unable to sign in. Try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-art-panel">
        <div className="login-brand">
          <BrandMark />
          <span>entrelacs</span>
        </div>
        <div className="login-art-copy">
          <div className="eyebrow light-eyebrow">A MORE CONNECTED WORKPLACE</div>
          <h1>
            Wellbeing starts with <em>connection.</em>
          </h1>
          <p>Check in on your connections, support at work and workload.</p>
        </div>
        <div className="login-art-bottom">
          <div className="orbit orbit-one" />
          <div className="orbit orbit-two" />
          <div className="orbit orbit-three" />
          <span>Fictional, non-clinical assessment</span>
        </div>
      </div>

      <div className="login-form-panel">
        <div className="login-mobile-brand">
          <BrandMark />
          <span>entrelacs</span>
        </div>
        <div className="login-form-wrap">
          <div className="eyebrow">WELCOME BACK</div>
          <h2>Sign in to your workspace</h2>
          <p className="login-intro">Choose a fictional account below. Use synthetic data only.</p>

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="email">Work email</label>
            <div className="input-wrap">
              <Mail size={17} aria-hidden="true" />
              <input
                id="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </div>

            <div className="password-label-row">
              <label htmlFor="password">Password</label>
              <span className="form-hint">Demo environment</span>
            </div>
            <div className="input-wrap">
              <LockKeyhole size={17} aria-hidden="true" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              <button
                className="reveal-button"
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>

            {error && (
              <div className="form-error" role="alert">
                {error}
              </div>
            )}
            <button className="primary-button login-submit" type="submit" disabled={submitting}>
              {submitting ? 'Signing in...' : 'Sign in'} <ArrowRight size={17} />
            </button>
          </form>

          <div className="demo-access">
            <div className="demo-access-heading">LOCAL DEMONSTRATION ONLY</div>
            <div className="demo-account-row">
              <span>Northstar employee</span>
              <button
                type="button"
                onClick={() => {
                  setEmail('alex.morgan@northstar.demo');
                  setPassword('DemoPass123!');
                }}
              >
                Use Northstar employee
              </button>
            </div>
            <div className="demo-account-row">
              <span>Northstar HR</span>
              <button
                type="button"
                onClick={() => {
                  setEmail('hr.admin@northstar.demo');
                  setPassword('DemoPass123!');
                }}
              >
                Use Northstar HR
              </button>
            </div>
            <div className="demo-account-row">
              <span>Cedar employee</span>
              <button
                type="button"
                onClick={() => {
                  setEmail('emerson.gray@cedar.demo');
                  setPassword('DemoPass123!');
                }}
              >
                Use Cedar employee
              </button>
            </div>
            <div className="demo-account-row">
              <span>Cedar HR</span>
              <button
                type="button"
                onClick={() => {
                  setEmail('hr.admin@cedar.demo');
                  setPassword('DemoPass123!');
                }}
              >
                Use Cedar HR
              </button>
            </div>
            <p>
              All demo accounts use the password <code>DemoPass123!</code>.
            </p>
          </div>
        </div>
        <div className="login-legal">
          By continuing, you acknowledge that this is a demonstration application.
        </div>
      </div>
    </div>
  );
}
