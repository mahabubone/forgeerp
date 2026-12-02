import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EmptyState, ErrorState, LoadingState, PageHeader } from '../components/StateViews';
import { PrintButton } from '../features/print/PrintButton';

describe('shared state views', () => {
  it('renders page header with description', () => {
    render(<PageHeader title="Products" description="Manage the catalog" />);
    expect(screen.getByRole('heading', { name: 'Products' })).toBeInTheDocument();
    expect(screen.getByText('Manage the catalog')).toBeInTheDocument();
  });

  it('renders loading, empty, and error states with accessible text', () => {
    render(<LoadingState label="Loading customers" />);
    expect(screen.getByText('Loading customers')).toBeInTheDocument();

    render(<EmptyState title="No customers" description="Create one to begin" />);
    expect(screen.getByText('No customers')).toBeInTheDocument();
    expect(screen.getByText('Create one to begin')).toBeInTheDocument();

    render(<ErrorState message="Could not load" />);
    expect(screen.getByText('Could not load')).toBeInTheDocument();
  });
});

describe('PrintButton', () => {
  it('opens the document print route in a new tab', () => {
    const open = vi.spyOn(window, 'open').mockImplementation(() => null);
    render(<PrintButton docType="sales_order" id="order-1" />);
    screen.getByRole('button', { name: 'Print / PDF' }).click();
    expect(open).toHaveBeenCalledWith(
      '/print?docType=sales_order&id=order-1',
      '_blank',
      'noopener',
    );
    open.mockRestore();
  });
});