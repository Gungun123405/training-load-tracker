import { useState } from 'react';
import { api } from '../services/api.js';
import { SPORTS, todayInZone } from '../utils/format.js';
import ErrorBox from './ErrorBox.jsx';

export default function LogForm({ log, timezone, onSaved, onCancel }) {
  const editing = Boolean(log);
  const today = todayInZone(timezone);

  const [form, setForm] = useState({
    date: log?.date || today,
    sport: log?.sport || 'football',
    durationMinutes: log?.durationMinutes ?? 60,
    rpe: log?.rpe ?? 5,
    notes: log?.notes || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const load = Number(form.rpe) * Number(form.durationMinutes);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const payload = {
      date: form.date,
      sport: form.sport,
      durationMinutes: Number(form.durationMinutes),
      rpe: Number(form.rpe),
      notes: form.notes,
    };
    try {
      if (editing) await api.updateLog(log._id, payload);
      else await api.createLog(payload);
      await onSaved();
      if (!editing) setForm((f) => ({ ...f, notes: '' }));
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="card form" onSubmit={submit}>
      <h2>{editing ? 'Edit session' : 'Log a session'}</h2>
      <ErrorBox error={error} />

      <div className="grid">
        <label>
          Date
          <input type="date" value={form.date} max={today} onChange={set('date')} required />
        </label>
        <label>
          Sport
          <select value={form.sport} onChange={set('sport')}>
            {SPORTS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label>
          Duration (minutes)
          <input
            type="number"
            min="1"
            max="600"
            value={form.durationMinutes}
            onChange={set('durationMinutes')}
            required
          />
        </label>
        <label>
          RPE (0 to 10): how hard it felt
          <input
            type="number"
            min="0"
            max="10"
            step="0.5"
            value={form.rpe}
            onChange={set('rpe')}
            required
          />
        </label>
      </div>

      <label>
        Notes (optional)
        <textarea rows="2" maxLength="500" value={form.notes} onChange={set('notes')} />
      </label>

      <div className="form-footer">
        <span className="muted">Load preview: {Number.isFinite(load) ? load : '–'}</span>
        <div className="actions">
          {editing && (
            <button type="button" className="btn btn-ghost" onClick={onCancel}>
              Cancel
            </button>
          )}
          <button className="btn" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save changes' : 'Add session'}
          </button>
        </div>
      </div>
    </form>
  );
}
