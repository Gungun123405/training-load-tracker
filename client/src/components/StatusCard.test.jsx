import { render, screen } from '@testing-library/react';
import StatusCard from './StatusCard.jsx';

const base = {
  today: '2026-12-13',
  acute: 214.29,
  chronic: 153.39,
  ratio: 1.4,
  status: 'caution',
  historyDays: 33,
  daily: [],
};

describe('StatusCard', () => {
  test('shows the numbers and the status label', () => {
    render(<StatusCard summary={base} />);
    expect(screen.getByText('1.4')).toBeInTheDocument();
    expect(screen.getByText('214.29')).toBeInTheDocument();
    expect(screen.getByText('153.39')).toBeInTheDocument();
    expect(screen.getByText('Caution')).toBeInTheDocument();
  });

  test('does not show the progress bar once there are 28 days of history', () => {
    render(<StatusCard summary={base} />);
    expect(screen.queryByText(/days of history/)).not.toBeInTheDocument();
  });

  test('shows progress toward 28 days and a dash when there is not enough data', () => {
    render(
      <StatusCard
        summary={{ ...base, ratio: null, status: 'insufficient_data', historyDays: 9 }}
      />
    );
    expect(screen.getByText('Not enough data')).toBeInTheDocument();
    expect(screen.getByText('9 of 28 days of history')).toBeInTheDocument();
    expect(screen.getByText('–')).toBeInTheDocument();
  });

  test('always includes the "not a medical diagnosis" disclaimer', () => {
    render(<StatusCard summary={base} />);
    expect(screen.getByText(/not a medical diagnosis/i)).toBeInTheDocument();
  });

  test('shows the EWMA block when the server sends one', () => {
    render(
      <StatusCard
        summary={{
          ...base,
          ewma: { acute: 373.3, chronic: 278.71, ratio: 1.34, status: 'caution', historyDays: 63 },
        }}
      />
    );
    expect(screen.getByText(/Exponentially weighted/)).toBeInTheDocument();
    expect(screen.getByText('1.34')).toBeInTheDocument();
    expect(screen.getAllByText('Caution')).toHaveLength(2);
  });

  test('does not show the EWMA block when the server sends none', () => {
    render(<StatusCard summary={base} />);
    expect(screen.queryByText(/Exponentially weighted/)).not.toBeInTheDocument();
  });
});
