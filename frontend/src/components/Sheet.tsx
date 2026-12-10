import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './ui';

export default function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => { window.removeEventListener('keydown', k); prev?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="scrim sheet-scrim" onMouseDown={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref} onMouseDown={e => e.stopPropagation()}>
        <div className="grab" aria-hidden="true" />
        <header><b>{title}</b><button className="icon" onClick={onClose} aria-label="Close"><Icon n="x" s={16} /></button></header>
        <div className="sheet-b">{children}</div>
      </div>
    </div>
  );
}
