import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  Alert,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Dialog,
  Input,
  Label,
  Select,
  Spinner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
} from '@forgerp/ui';

describe('shared UI components', () => {
  it('renders buttons with variants and disabled state', () => {
    render(
      <>
        <Button>Primary</Button>
        <Button variant="outline" disabled>Disabled</Button>
      </>,
    );
    expect(screen.getByRole('button', { name: 'Primary' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Disabled' })).toBeDisabled();
  });

  it('renders badges with all variants', () => {
    render(
      <>
        <Badge variant="default">Default</Badge>
        <Badge variant="secondary">Secondary</Badge>
        <Badge variant="outline">Outline</Badge>
        <Badge variant="success">Success</Badge>
        <Badge variant="warning">Warning</Badge>
        <Badge variant="destructive">Destructive</Badge>
        <Badge variant="info">Info</Badge>
      </>,
    );
    for (const label of ['Default', 'Secondary', 'Outline', 'Success', 'Warning', 'Destructive', 'Info']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
  });

  it('renders alerts with accessible roles and titles', () => {
    render(
      <>
        <Alert variant="error" title="Failed">Error detail</Alert>
        <Alert variant="info" title="Note">Info detail</Alert>
        <Alert variant="success">Saved</Alert>
        <Alert variant="warning">Careful</Alert>
      </>,
    );
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(screen.getByText('Failed')).toBeInTheDocument();
    expect(screen.getByText('Error detail')).toBeInTheDocument();
    expect(screen.getAllByRole('status')).toHaveLength(2);
  });

  it('renders form labels and controls with accessible names', () => {
    render(
      <>
        <Label htmlFor="ui-input">Name</Label>
        <Input id="ui-input" placeholder="Name" />
        <Label htmlFor="ui-textarea">Notes</Label>
        <Textarea id="ui-textarea" placeholder="Notes" />
        <Label htmlFor="ui-select">Choice</Label>
        <Select id="ui-select"><option value="a">A</option></Select>
      </>,
    );
    expect(screen.getByLabelText('Name')).toBeInTheDocument();
    expect(screen.getByLabelText('Notes')).toBeInTheDocument();
    expect(screen.getByLabelText('Choice')).toBeInTheDocument();
  });

  it('renders card and table structure', () => {
    render(
      <Card>
        <CardHeader><CardTitle>Title</CardTitle></CardHeader>
        <CardContent>
          <Table>
            <TableHeader><TableRow><TableHead>Column</TableHead></TableRow></TableHeader>
            <TableBody><TableRow><TableCell>Cell</TableCell></TableRow></TableBody>
          </Table>
        </CardContent>
      </Card>,
    );
    expect(screen.getByRole('heading', { name: 'Title' })).toBeInTheDocument();
    expect(screen.getByRole('columnheader', { name: 'Column' })).toBeInTheDocument();
    expect(screen.getByText('Cell')).toBeInTheDocument();
  });

  it('renders a labelled spinner', () => {
    render(<Spinner label="Loading records" />);
    expect(screen.getByRole('status', { name: 'Loading records' })).toBeInTheDocument();
  });

  it('applies click handlers once', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Click</Button>);
    screen.getByRole('button', { name: 'Click' }).click();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('allows dismissing a dialog by default and can disable dismissal', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <Dialog open onOpenChange={onOpenChange} title="Editable dialog">
        Content
      </Dialog>,
    );
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);

    onOpenChange.mockClear();
    rerender(
      <Dialog open onOpenChange={onOpenChange} title="Wake dialog" dismissible={false}>
        Waking up
      </Dialog>,
    );
    expect(screen.queryByRole('button', { name: 'Close dialog' })).not.toBeInTheDocument();
    const dialog = screen.getByRole('dialog', { name: 'Wake dialog' });
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    fireEvent.click(dialog);
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});
