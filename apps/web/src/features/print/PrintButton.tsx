import { Button } from '@forgerp/ui';

interface PrintButtonProps {
  docType: string;
  id: string;
}

export function PrintButton({ docType, id }: PrintButtonProps) {
  return (
    <Button
      variant="outline"
      className="print-hidden"
      onClick={() => window.open(`/print?docType=${encodeURIComponent(docType)}&id=${encodeURIComponent(id)}`, '_blank', 'noopener')}
    >
      Print / PDF
    </Button>
  );
}