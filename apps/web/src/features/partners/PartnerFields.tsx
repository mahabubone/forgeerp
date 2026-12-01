import { Button, Input, Label } from '@forgerp/ui';
import type { Address, BankDetails, Contact } from '../../api/types';

export function ContactEditor({
  contacts,
  onChange,
  disabled,
}: {
  contacts: Contact[];
  onChange: (contacts: Contact[]) => void;
  disabled?: boolean;
}) {
  function update(index: number, patch: Partial<Contact>) {
    onChange(contacts.map((contact, i) => (i === index ? { ...contact, ...patch } : contact)));
  }

  return (
    <div className="space-y-2">
      {contacts.length === 0 ? (
        <p className="text-xs text-muted-foreground">No contacts recorded.</p>
      ) : null}
      {contacts.map((contact, index) => (
        <div
          key={index}
          className="grid gap-2 rounded-md border p-3 sm:grid-cols-[1.2fr_1fr_1fr_auto]"
        >
          <div className="space-y-1">
            <Label htmlFor={`contact-name-${index}`} className="sr-only">Contact name {index + 1}</Label>
            <Input
              id={`contact-name-${index}`}
              placeholder="Name"
              value={contact.name ?? ''}
              disabled={disabled}
              onChange={(event) => update(index, { name: event.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`contact-email-${index}`} className="sr-only">Contact email {index + 1}</Label>
            <Input
              id={`contact-email-${index}`}
              type="email"
              placeholder="Email"
              value={contact.email ?? ''}
              disabled={disabled}
              onChange={(event) => update(index, { email: event.target.value })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`contact-phone-${index}`} className="sr-only">Contact phone {index + 1}</Label>
            <Input
              id={`contact-phone-${index}`}
              placeholder="Phone"
              value={contact.phone ?? ''}
              disabled={disabled}
              onChange={(event) => update(index, { phone: event.target.value })}
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            disabled={disabled}
            onClick={() => onChange(contacts.filter((_, i) => i !== index))}
          >
            Remove
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        disabled={disabled}
        onClick={() => onChange([...contacts, { name: '' }])}
      >
        Add contact
      </Button>
    </div>
  );
}

const ADDRESS_FIELDS: { key: keyof Address; label: string; placeholder: string }[] = [
  { key: 'line1', label: 'Address line 1', placeholder: 'Street address' },
  { key: 'line2', label: 'Address line 2', placeholder: 'Suite, unit, building' },
  { key: 'city', label: 'City', placeholder: 'City' },
  { key: 'state', label: 'State / region', placeholder: 'State' },
  { key: 'postalCode', label: 'Postal code', placeholder: 'Postal code' },
  { key: 'country', label: 'Country', placeholder: 'Country' },
];

export function AddressEditor({
  idPrefix,
  value,
  onChange,
  disabled,
}: {
  idPrefix: string;
  value: Address;
  onChange: (address: Address) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {ADDRESS_FIELDS.map((field) => (
        <div key={field.key} className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-${field.key}`}>{field.label}</Label>
          <Input
            id={`${idPrefix}-${field.key}`}
            placeholder={field.placeholder}
            value={value[field.key] ?? ''}
            disabled={disabled}
            onChange={(event) => onChange({ ...value, [field.key]: event.target.value })}
          />
        </div>
      ))}
    </div>
  );
}

const BANK_FIELDS: { key: keyof BankDetails; label: string }[] = [
  { key: 'bankName', label: 'Bank name' },
  { key: 'accountName', label: 'Account name' },
  { key: 'accountNumber', label: 'Account number' },
  { key: 'routingNumber', label: 'Routing number' },
];

export function BankDetailsEditor({
  value,
  onChange,
  disabled,
}: {
  value: BankDetails;
  onChange: (details: BankDetails) => void;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {BANK_FIELDS.map((field) => (
          <div key={field.key} className="space-y-1.5">
            <Label htmlFor={`bank-${field.key}`}>{field.label}</Label>
            <Input
              id={`bank-${field.key}`}
              value={value[field.key] ?? ''}
              disabled={disabled}
              autoComplete="off"
              onChange={(event) => onChange({ ...value, [field.key]: event.target.value })}
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Bank details are restricted and are not shown to users without banking permission.
      </p>
    </div>
  );
}
