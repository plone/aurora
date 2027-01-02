/**
 * Changes the blocks of a type in a Plate value, at any depth, with a
 * function that gets the node of each. Leaves the other nodes as they are.
 */
export function mapBlockNodes<T>(
  value: T,
  type: string,
  change: (node: Record<string, unknown>) => Record<string, unknown>,
): T {
  if (Array.isArray(value)) {
    return value.map((node) => mapBlockNodes(node, type, change)) as T;
  }
  if (!value || typeof value !== 'object') return value;
  const node = value as Record<string, unknown>;
  const mapped: Record<string, unknown> = Array.isArray(node.children)
    ? { ...node, children: mapBlockNodes(node.children, type, change) }
    : node;
  return (node['@type'] === type ? change(mapped) : mapped) as T;
}
