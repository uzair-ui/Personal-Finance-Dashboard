import { useRef, useState } from 'react';
import { Button } from './Button.jsx';
import { Modal } from './Modal.jsx';

export function ConfirmDialog({ title, children, confirmLabel = 'Delete', tone = 'danger', onConfirm, onClose }) {
  const [error, setError] = useState('');
  const done = useRef(false);

  const confirm = () => {
    if (done.current) return;
    done.current = true;
    try {
      onConfirm();
      onClose();
    } catch (failure) {
      done.current = false;
      if (failure.name !== 'FinanceError') throw failure;
      setError(failure.message);
    }
  };

  return (
    <Modal title={title} onClose={onClose} size="s">
      <div className="confirm-text">{children}</div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="modal-foot">
        <Button variant="secondary" onClick={onClose} autoFocus>Cancel</Button>
        <Button variant={tone} onClick={confirm}>{confirmLabel}</Button>
      </footer>
    </Modal>
  );
}
