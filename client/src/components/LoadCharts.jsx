import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { shortDate } from '../utils/format.js';

const COLOR = '#4f7cff';

export function DailyChart({ daily }) {
  const data = daily.map((d) => ({ label: shortDate(d.date), load: d.load }));
  return (
    <section className="card">
      <h2>Daily load, last 28 days</h2>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={3} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="load" name="Load" fill={COLOR} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function WeeklyChart({ weeks }) {
  const data = weeks.map((w) => ({
    label: shortDate(w.weekStart),
    load: w.totalLoad,
    sessions: w.sessions,
  }));
  return (
    <section className="card">
      <h2>Weekly load, last {weeks.length} weeks</h2>
      <p className="muted small">Each bar is a 7-day block, labelled by its first day.</p>
      <div className="chart">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
            <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
            <XAxis dataKey="label" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="load" name="Total load" fill={COLOR} radius={[3, 3, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
