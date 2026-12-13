import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import ErrorBox from '../components/ErrorBox.jsx';
import { detectTimeZone } from '../utils/format.js';

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const timezone = detectTimeZone();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await register({ ...form, timezone });
      navigate('/');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="card form narrow" onSubmit={submit}>
      <h1>Create an account</h1>
      <ErrorBox error={error} />
      <label>
        Name
        <input value={form.name} onChange={set('name')} required />
      </label>
      <label>
        Email
        <input type="email" value={form.email} onChange={set('email')} required />
      </label>
      <label>
        Password (8 to 72 characters)
        <input
          type="password"
          minLength="8"
          maxLength="72"
          value={form.password}
          onChange={set('password')}
          required
        />
      </label>
      <p className="muted small">
        Detected time zone: <strong>{timezone}</strong>. It decides what "today" means for you.
      </p>
      <button className="btn" disabled={busy}>
        {busy ? 'Creating…' : 'Register'}
      </button>
      <p className="muted">
        Already registered? <Link to="/login">Log in</Link>
      </p>
    </form>
  );
}
