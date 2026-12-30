import { useEffect, type ReactNode } from 'react';
import { useView } from '../state/view.ts';

/** Panel on the left, street on the right; the panel can be put away. */
export function Split({ children, stage }: { children: ReactNode; stage: ReactNode }) {
  const wide = useView((s) => s.wide);
  // The next page starts with its panel, or its controls would seem to be missing.
  useEffect(() => () => useView.setState({ wide: false }), []);
  return (
    <div className={`split lesson${wide ? ' is-wide' : ''}`}>
      <div className="panel">{children}</div>
      {stage}
    </div>
  );
}
