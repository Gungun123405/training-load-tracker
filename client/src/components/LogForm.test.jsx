import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { api } from '../services/api.js';
import LogForm from './LogForm.jsx';

vi.mock('../services/api.js', () => ({
  api: { createLog: vi.fn(), updateLog: vi.fn() },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

describe('LogForm', () => {
  test('previews the load as RPE times minutes and updates when RPE changes', () => {
    render(<LogForm timezone="UTC" onSaved={vi.fn()} />);
    expect(screen.getByText('Load preview: 300')).toBeInTheDocument(); // 5 x 60

    fireEvent.change(screen.getByLabelText(/RPE/), { target: { value: '8' } });
    expect(screen.getByText('Load preview: 480')).toBeInTheDocument(); // 8 x 60
  });

  test('sends the right payload and calls onSaved after a successful save', async () => {
    api.createLog.mockResolvedValue({});
    const onSaved = vi.fn();
    render(<LogForm timezone="UTC" onSaved={onSaved} />);

    fireEvent.change(screen.getByLabelText(/RPE/), { target: { value: '8' } });
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(api.createLog).toHaveBeenCalledTimes(1);
    expect(api.createLog).toHaveBeenCalledWith(
      expect.objectContaining({ sport: 'football', durationMinutes: 60, rpe: 8 })
    );
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  test('shows the server validation message and does not call onSaved on failure', async () => {
    api.createLog.mockRejectedValue(
      Object.assign(new Error('Validation failed'), { details: ['RPE must be between 0 and 10'] })
    );
    const onSaved = vi.fn();
    render(<LogForm timezone="UTC" onSaved={onSaved} />);

    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Validation failed');
    expect(screen.getByText('RPE must be between 0 and 10')).toBeInTheDocument();
    expect(onSaved).not.toHaveBeenCalled();
  });

  test('in edit mode it uses updateLog with the log id and shows a cancel button', async () => {
    api.updateLog.mockResolvedValue({});
    const log = {
      _id: 'abc123',
      date: '2026-12-10',
      sport: 'gym',
      durationMinutes: 45,
      rpe: 6,
      notes: '',
    };
    const onCancel = vi.fn();
    render(<LogForm log={log} timezone="UTC" onSaved={vi.fn()} onCancel={onCancel} />);

    expect(screen.getByText('Edit session')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));
    expect(api.updateLog).toHaveBeenCalledWith(
      'abc123',
      expect.objectContaining({ sport: 'gym', durationMinutes: 45, rpe: 6 })
    );

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
  });
});
