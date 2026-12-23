import type { BlockViewProps } from '@plone/types';

/** Shows the variation the block renders, so tests can click it. */
export default function EnhancedTestView({ variation }: BlockViewProps) {
  return (
    <div className="enhanced-test block">
      <p>Enhanced test: {variation?.id}</p>
    </div>
  );
}
