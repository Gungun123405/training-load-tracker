export default function LogList({ logs, onEdit, onDelete }) {
  if (logs.length === 0) {
    return <p className="muted center">No sessions found. Add your first one above.</p>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Sport</th>
            <th>Minutes</th>
            <th>RPE</th>
            <th>Load</th>
            <th>Notes</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log._id}>
              <td>{log.date}</td>
              <td>{log.sport}</td>
              <td>{log.durationMinutes}</td>
              <td>{log.rpe}</td>
              <td>{log.load}</td>
              <td className="notes">{log.notes}</td>
              <td className="row-actions">
                <button className="btn btn-ghost" onClick={() => onEdit(log)}>
                  Edit
                </button>
                <button className="btn btn-danger" onClick={() => onDelete(log)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
