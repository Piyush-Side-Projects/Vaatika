import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';

/** Accessible modal built on the native <dialog> element (focus trap and Esc for free). */
export function Dialog({
  open,
  title,
  onClose,
  children,
  className,
}: {
  className?: string;
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={className}
      // React passes close/cancel up through parent components, so a dialog opened from inside
      // another (a sheet) would close its parent too. React only to this dialog's own events.
      onClose={(e) => e.target === e.currentTarget && onClose()}
      aria-labelledby="dialog-title"
      onCancel={(e) => e.target === e.currentTarget && onClose()}
    >
      {open && (
        <>
          <div className="dialog-head">
            <h2 id="dialog-title">{title}</h2>
            <button type="button" className="btn-ghost icon-btn" aria-label="Close" onClick={onClose}>
              <X size={20} />
            </button>
          </div>
          {children}
        </>
      )}
    </dialog>
  );
}
