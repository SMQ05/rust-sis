import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import { render } from '../../../test/test-utils';
import { Skeleton, CircularProgress, LinearProgress, Backdrop } from '@mui/material';

describe('Loading States', () => {
  describe('Skeleton Loading', () => {
    it('should render skeleton with correct variant', () => {
      render(<Skeleton variant="rectangular" width={210} height={118} data-testid="skeleton" />);
      
      const skeleton = screen.getByTestId('skeleton');
      expect(skeleton).toBeInTheDocument();
      expect(skeleton).toHaveClass('MuiSkeleton-rectangular');
    });

    it('should render circular skeleton', () => {
      render(<Skeleton variant="circular" width={40} height={40} data-testid="circular-skeleton" />);
      
      const skeleton = screen.getByTestId('circular-skeleton');
      expect(skeleton).toHaveClass('MuiSkeleton-circular');
    });

    it('should render text skeleton', () => {
      render(<Skeleton variant="text" width={210} data-testid="text-skeleton" />);
      
      const skeleton = screen.getByTestId('text-skeleton');
      expect(skeleton).toHaveClass('MuiSkeleton-text');
    });
  });

  describe('Circular Progress', () => {
    it('should render circular progress', () => {
      render(<CircularProgress data-testid="circular-progress" />);
      
      expect(screen.getByTestId('circular-progress')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should render with custom size', () => {
      render(<CircularProgress size={60} data-testid="large-progress" />);
      
      const progress = screen.getByTestId('large-progress');
      expect(progress).toHaveStyle({ width: '60px', height: '60px' });
    });
  });

  describe('Linear Progress', () => {
    it('should render linear progress', () => {
      render(<LinearProgress data-testid="linear-progress" />);
      
      expect(screen.getByTestId('linear-progress')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toBeInTheDocument();
    });

    it('should render determinate progress with value', () => {
      render(<LinearProgress variant="determinate" value={75} data-testid="determinate-progress" />);
      
      const progress = screen.getByTestId('determinate-progress');
      expect(progress).toHaveAttribute('aria-valuenow', '75');
    });
  });

  describe('Backdrop Loading', () => {
    it('should render backdrop when open', () => {
      render(
        <Backdrop open={true} data-testid="backdrop">
          <CircularProgress />
        </Backdrop>
      );
      
      expect(screen.getByTestId('backdrop')).toBeInTheDocument();
    });

    it('should not render backdrop when closed', () => {
      render(
        <Backdrop open={false} data-testid="backdrop-closed">
          <CircularProgress />
        </Backdrop>
      );
      
      expect(screen.queryByTestId('backdrop-closed')).not.toBeVisible();
    });
  });
});

describe('Error States', () => {
  it('should display error alert', () => {
    render(
      <div role="alert" className="MuiAlert-root MuiAlert-standardError">
        An error occurred
      </div>
    );
    
    expect(screen.getByRole('alert')).toHaveTextContent('An error occurred');
  });

  it('should display warning alert', () => {
    render(
      <div role="alert" className="MuiAlert-root MuiAlert-standardWarning">
        Please check your input
      </div>
    );
    
    expect(screen.getByRole('alert')).toHaveTextContent('Please check your input');
  });

  it('should display info alert', () => {
    render(
      <div role="alert" className="MuiAlert-root MuiAlert-standardInfo">
        New updates available
      </div>
    );
    
    expect(screen.getByRole('alert')).toHaveTextContent('New updates available');
  });

  it('should display success alert', () => {
    render(
      <div role="alert" className="MuiAlert-root MuiAlert-standardSuccess">
        Operation completed successfully
      </div>
    );
    
    expect(screen.getByRole('alert')).toHaveTextContent('Operation completed successfully');
  });
});

describe('Empty States', () => {
  it('should display empty state message', () => {
    render(
      <div className="empty-state">
        <h3>No data available</h3>
        <p>There are no items to display</p>
      </div>
    );
    
    expect(screen.getByText('No data available')).toBeInTheDocument();
    expect(screen.getByText('There are no items to display')).toBeInTheDocument();
  });

  it('should display empty state with action', () => {
    render(
      <div className="empty-state">
        <h3>No assignments yet</h3>
        <button>Create Assignment</button>
      </div>
    );
    
    expect(screen.getByText('No assignments yet')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create assignment/i })).toBeInTheDocument();
  });
});
