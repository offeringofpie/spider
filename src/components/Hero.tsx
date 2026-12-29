import { useLayoutEffect } from 'react';
import { defaultStore, useStore } from '../store/store';
import Masthead from './Masthead';

export default function Hero(): React.ReactElement | null {
  const [state] = useStore(defaultStore);
  const doc = state.document;

  useLayoutEffect(() => {
    if (doc.kind === 'loaded') {
      document.getElementById('ssr-hero')?.remove();
    }
  }, [doc.kind]);

  if (doc.kind !== 'loaded') {
    return null;
  }

  return <Masthead post={doc.post} image={doc.leadImageUrl} />;
}
