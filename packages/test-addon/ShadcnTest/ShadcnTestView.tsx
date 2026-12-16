import { Button } from '@plone/plate/components/ui/button';
import { Checkbox } from '@plone/plate/components/ui/checkbox';
import { Input } from '@plone/plate/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@plone/plate/components/ui/popover';
import { Separator } from '@plone/plate/components/ui/separator';

/**
 * One of each shadcn component that renders in place, in the variants that
 * read a different role token, and a popover, which renders in a portal.
 * No Tailwind classes of its own: the add-on isn't a Tailwind source.
 */
export default function ShadcnTestView() {
  return (
    <div
      className="shadcn-test"
      style={{ display: 'grid', gap: '1rem', justifyItems: 'start' }}
    >
      <div style={{ display: 'flex', gap: '0.5rem' }}>
        <Button data-variant="default">Default</Button>
        <Button data-variant="secondary" variant="secondary">
          Secondary
        </Button>
        <Button data-variant="outline" variant="outline">
          Outline
        </Button>
      </div>
      <Separator />
      <Input aria-label="shadcn input" placeholder="Input" />
      <Checkbox aria-label="shadcn checkbox" defaultChecked />
      <Popover>
        <PopoverTrigger>Open popover</PopoverTrigger>
        <PopoverContent>Popover content</PopoverContent>
      </Popover>
    </div>
  );
}
