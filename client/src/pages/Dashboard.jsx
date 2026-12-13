import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import ErrorBox from '../components/ErrorBox.jsx';
import StatusCard from '../components/StatusCard.jsx';
import { DailyChart, WeeklyChart } from '../components/LoadCharts.jsx';

export default function Dashboard() {
  const [summary, setSummary] = useState(null);
  const [weeks, setWeeks] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.all([api.summary(), api.weekly(8)])
      .then(([s, w]) => {
        if (!alive) return;
        setSummary(s);
        setWeeks(w.weeks);
      })
      .catch((err) => alive && setError(err))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  if (loading) return <p className="muted center">Loading dashboard…</p>;
  if (error) return <ErrorBox error={error} />;

  const empty = summary.historyDays === 0;

  return (
    <div className="stack">
      <div className="page-header">
        <h1>Dashboard</h1>
        <span className="muted">Today: {summary.today}</span>
      </div>

      {empty && (
        <div className="alert alert-info">
          No sessions logged yet. <Link to="/logs">Log your first session</Link> to see your
          workload.
        </div>
      )}

      <StatusCard summary={summary} />
      <WeeklyChart weeks={weeks} />
      <DailyChart daily={summary.daily} />
    </div>
  );
}
