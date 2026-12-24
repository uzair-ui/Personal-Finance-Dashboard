import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './Button.jsx';

/**
 * Built on the native dialog, which provides the focus trap, Escape and an inert page.
 * Forms pass `closeOnBackdrop={false}` so a stray click cannot discard typing.
 */
export function Modal({ title, description, onClose, children, size = 'm', closeOnBackdrop = true }) {
  const ref = useRef(null);
  const titleId = useId();
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    document.body.classList.add('modal-open');
    return () => {
      dialog.close();
      if (!document.querySelector('dialog[open]')) document.body.classList.remove('modal-open');
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={`modal modal-${size}`}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onMouseDown={(event) => {
        pressedBackdrop.current = event.target === ref.current;
      }}
      onClick={(event) => {
        if (closeOnBackdrop && pressedBackdrop.current && event.target === ref.current) onClose();
      }}
    >
      <div className="modal-body">
        <header className="modal-head">
          <div>
            <h2 id={titleId}>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <IconButton icon={X} label="Close" onClick={onClose} />
        </header>
        {children}
      </div>
    </dialog>
  );
}
