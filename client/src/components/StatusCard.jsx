import { STATUS_INFO } from '../utils/format.js';

export default function StatusCard({ summary }) {
  const info = STATUS_INFO[summary.status] || STATUS_INFO.insufficient_data;
  const progress = Math.min(summary.historyDays, 28);
  const ewma = summary.ewma;
  const ewmaInfo = ewma ? STATUS_INFO[ewma.status] || STATUS_INFO.insufficient_data : null;

  return (
    <section className="card">
      <div className="status-header">
        <h2>Workload ratio</h2>
        <span className={`badge badge-${info.tone}`}>{info.label}</span>
      </div>

      <div className="stats">
        <div className="stat">
          <span className="stat-value">{summary.ratio === null ? '–' : summary.ratio}</span>
          <span className="stat-label">Ratio (acute ÷ chronic)</span>
        </div>
        <div className="stat">
          <span className="stat-value">{summary.acute}</span>
          <span className="stat-label">Acute: average daily load, last 7 days</span>
        </div>
        <div className="stat">
          <span className="stat-value">{summary.chronic}</span>
          <span className="stat-label">Chronic: average daily load, last 28 days</span>
        </div>
      </div>

      <p>{info.text}</p>

      {summary.historyDays < 28 && (
        <div className="progress-wrap">
          <div className="progress">
            <div className="progress-bar" style={{ width: `${(progress / 28) * 100}%` }} />
          </div>
          <span className="muted small">{progress} of 28 days of history</span>
        </div>
      )}

      {ewma && (
        <div className="ewma">
          <div className="status-header">
            <h3>Exponentially weighted (EWMA) ratio</h3>
            <span className={`badge badge-${ewmaInfo.tone}`}>{ewmaInfo.label}</span>
          </div>
          <p className="ewma-values">
            <strong>{ewma.ratio === null ? '–' : ewma.ratio}</strong>
            <span className="muted small">
              {' '}
              acute {ewma.acute} ÷ chronic {ewma.chronic}
            </span>
          </p>
          <p className="muted small">
            Recent days count for more, so a hard session fades out gradually instead of dropping
            out of the window all at once.
          </p>
        </div>
      )}

      <p className="muted small">
        Load = RPE × minutes. The ratio is a screening heuristic for how quickly your training
        changed. It is not a medical diagnosis and cannot predict injury.
      </p>
    </section>
  );
}
