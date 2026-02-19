import { describe, it, expect, vi } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { render } from '../../../test/test-utils';
import FeesSection from '../../parent/FeesSection';

// Mock the hooks
vi.mock('../../../hooks/useParentData', async () => {
  const actual = await vi.importActual('../../../hooks/useParentData');
  return {
    ...actual,
    useFamilyLedger: () => ({
      data: {
        totalOutstanding: 2500,
        totalPaidThisYear: 15000,
        walletBalance: 500,
        paymentPlanActive: false,
      },
      isLoading: false,
    }),
    useInvoices: () => ({
      data: [
        {
          id: 'invoice-1',
          invoiceNumber: 'INV-2024-001',
          totalAmount: 2500,
          paidAmount: 0,
          balance: 2500,
          status: 'unpaid',
          dueDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000).toISOString(),
        },
      ],
      isLoading: false,
    }),
    usePaymentMethods: () => ({
      data: [
        {
          id: 'pm-1',
          type: 'card',
          name: 'Visa ending in 4242',
          isDefault: true,
        },
      ],
      isLoading: false,
    }),
    useMakePayment: () => ({
      mutateAsync: vi.fn().mockResolvedValue({ id: 'payment-1' }),
      isPending: false,
    }),
  };
});

describe('FeesSection', () => {
  it('should render fees section', () => {
    render(<FeesSection />);
    
    expect(screen.getByText('Fees & Payments')).toBeInTheDocument();
  });

  it('should display family ledger summary', () => {
    render(<FeesSection />);
    
    expect(screen.getByText(/total outstanding/i)).toBeInTheDocument();
    expect(screen.getByText(/2,500/)).toBeInTheDocument();
  });

  it('should display invoices list', () => {
    render(<FeesSection />);
    
    expect(screen.getByText('INV-2024-001')).toBeInTheDocument();
  });

  it('should show invoice status', () => {
    render(<FeesSection />);
    
    expect(screen.getByText('unpaid')).toBeInTheDocument();
  });

  it('should have pay button for unpaid invoices', () => {
    render(<FeesSection />);
    
    expect(screen.getByRole('button', { name: /pay/i })).toBeInTheDocument();
  });

  it('should display payment methods', () => {
    render(<FeesSection />);
    
    expect(screen.getByText(/visa ending in 4242/i)).toBeInTheDocument();
  });
});
