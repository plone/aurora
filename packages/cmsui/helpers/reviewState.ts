/** The colors of the review states' dots, the same as in the Contents view. */
const STATE_COLORS: Record<string, string> = {
  private: 'bg-quanta-rose',
  published: 'bg-quanta-cobalt',
  intranet: 'bg-quanta-neon',
  draft: 'bg-[#f6a808]',
};

/** The class with the color of a review state's dot. */
export const reviewStateColor = (state: string | null | undefined) =>
  (state && Object.hasOwn(STATE_COLORS, state) && STATE_COLORS[state]) ||
  'bg-quanta-dolphin';
