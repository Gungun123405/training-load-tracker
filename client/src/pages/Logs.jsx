import { useCallback, useEffect, useState } from 'react';
import { api } from '../services/api.js';
import { useAuth } from '../context/AuthContext.jsx';
import ErrorBox from '../components/ErrorBox.jsx';
import LogForm from '../components/LogForm.jsx';
import LogList from '../components/LogList.jsx';
import { SPORTS } from '../utils/format.js';

const EMPTY_FILTERS = { sport: '', from: '', to: '' };

export default function Logs() {
  const { user } = useAuth();
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [editing, setEditing] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.listLogs({ ...filters, page, limit: 10 });
      setLogs(data.logs);
      setPagination({ page: data.page, pages: data.pages, total: data.total });
      setError(null);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const changeFilter = (field) => (e) => {
    setFilters((f) => ({ ...f, [field]: e.target.value }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const handleSaved = async () => {
    setEditing(null);
    await load();
  };

  const handleDelete = async (log) => {
    if (!window.confirm(`Delete the ${log.sport} session on ${log.date}?`)) return;
    try {
      await api.deleteLog(log._id);
      // if that was the last item on this page, go back one page
      if (logs.length === 1 && page > 1) setPage(page - 1);
      else await load();
    } catch (err) {
      setError(err);
    }
  };

  const filtered = Object.values(filters).some(Boolean);

  return (
    <div className="stack">
      <h1>Training logs</h1>

      <LogForm
        key={editing ? editing._id : 'new'}
        log={editing}
        timezone={user.timezone}
        onSaved={handleSaved}
        onCancel={() => setEditing(null)}
      />

      <section className="card">
        <div className="filters">
          <label>
            Sport
            <select value={filters.sport} onChange={changeFilter('sport')}>
              <option value="">All</option>
              {SPORTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <label>
            From
            <input type="date" value={filters.from} onChange={changeFilter('from')} />
          </label>
          <label>
            To
            <input type="date" value={filters.to} onChange={changeFilter('to')} />
          </label>
          {filtered && (
            <button className="btn btn-ghost" onClick={clearFilters}>
              Clear filters
            </button>
          )}
        </div>

        <ErrorBox error={error} />
        {loading ? (
          <p className="muted center">Loading…</p>
        ) : (
          <LogList logs={logs} onEdit={setEditing} onDelete={handleDelete} />
        )}

        <div className="pager">
          <button
            className="btn btn-ghost"
            disabled={pagination.page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </button>
          <span className="muted">
            Page {pagination.page} of {pagination.pages} ({pagination.total} sessions)
          </span>
          <button
            className="btn btn-ghost"
            disabled={pagination.page >= pagination.pages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </button>
        </div>
      </section>
    </div>
  );
}
