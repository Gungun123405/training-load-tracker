import { render, screen } from '@testing-library/react';
import ErrorBox from './ErrorBox.jsx';

describe('ErrorBox', () => {
  test('renders nothing without an error', () => {
    const { container } = render(<ErrorBox error={null} />);
    expect(container).toBeEmptyDOMElement();
  });

  test('shows the message and each detail line', () => {
    const error = Object.assign(new Error('Validation failed'), {
      details: ['RPE must be between 0 and 10', 'Duration must be at least 1 minute'],
    });
    render(<ErrorBox error={error} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Validation failed');
    expect(screen.getByText('RPE must be between 0 and 10')).toBeInTheDocument();
    expect(screen.getByText('Duration must be at least 1 minute')).toBeInTheDocument();
  });

  test('works when there are no details', () => {
    render(<ErrorBox error={new Error('Something went wrong')} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong');
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument();
  });
});
