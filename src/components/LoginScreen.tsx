import { useState } from 'react';
import { Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';

interface LoginScreenProps {
  onSuccess: (email: string) => void;
}

export function LoginScreen({ onSuccess }: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string; email?: string };
      if (!res.ok) {
        setError(data.error || 'Invalid email or password.');
        setLoading(false);
        return;
      }
      onSuccess(data.email || email.trim());
    } catch {
      setError('Connection error — please try again.');
      setLoading(false);
    }
  };

  return (
    <div
      className="app-shell"
      style={{
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        paddingBottom: 'max(2rem, env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="card card-hero" style={{ padding: '1.5rem 1.25rem' }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            marginBottom: '1.35rem',
          }}
        >
          <div
            className="squircle sq-emerald"
            style={{ inlineSize: 48, blockSize: 48, borderRadius: 15, marginBottom: '0.85rem' }}
          >
            <Lock size={22} />
          </div>
          <h1 style={{ fontSize: '1.4rem', fontWeight: 700, letterSpacing: '-0.03em' }}>
            CoreCut
          </h1>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-soft)', marginTop: 4 }}>
            Private personal tracker · Sign in to continue
          </p>
        </div>

        <form onSubmit={handleSubmit} className="stack-sm" style={{ gap: '0.8rem' }}>
          <div className="field">
            <label htmlFor="login-email">Email</label>
            <input
              id="login-email"
              className="text-input"
              type="email"
              autoComplete="username"
              inputMode="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">Password</label>
            <div style={{ position: 'relative' }}>
              <input
                id="login-password"
                className="text-input"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                style={{ paddingRight: '2.8rem' }}
              />
              <button
                type="button"
                aria-label={showPass ? 'Hide password' : 'Show password'}
                onClick={() => setShowPass((s) => !s)}
                style={{
                  position: 'absolute',
                  right: 4,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  minInlineSize: 38,
                  minBlockSize: 38,
                  display: 'grid',
                  placeItems: 'center',
                  color: 'var(--text-soft)',
                }}
              >
                {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              style={{
                fontSize: '0.78rem',
                color: 'var(--rose)',
                background: 'var(--rose-dim)',
                border: '1px solid rgba(251,113,133,0.28)',
                borderRadius: 10,
                padding: '0.55rem 0.75rem',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn btn-white btn-full"
            disabled={loading}
            style={{ marginTop: '0.25rem' }}
          >
            {loading ? <span className="spinner" /> : 'Sign In'}
            {!loading && <ArrowRight size={15} />}
          </button>
        </form>
      </div>
    </div>
  );
}
