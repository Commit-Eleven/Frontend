import { useEffect, useId, useRef } from 'react';
import { MaterialIcon } from './MaterialIcon.jsx';

export function ModalHeading({ id, title, onClose, closeDisabled }) {
  return (
    <header className="standard-modal-heading">
      <h2 id={id}>{title}</h2>
      {onClose && (
        <button type="button" className="standard-modal-close" aria-label={title + ' 닫기'} onClick={onClose} disabled={closeDisabled}>
          <MaterialIcon name="close" size={26} />
        </button>
      )}
    </header>
  );
}

export function StandardModal({ title, onClose, closeDisabled, dismissOnBackdrop = true, className, role, descriptionId, initialFocusRef, children }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog.showModal();
    initialFocusRef?.current?.focus();
    return () => dialog.close();
  }, [initialFocusRef]);

  function cancel(event) {
    event.preventDefault();
    if (!closeDisabled) onClose?.();
  }

  function dismissBackdrop(event) {
    if (!dismissOnBackdrop || !onClose || closeDisabled || event.target !== event.currentTarget) return;
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onClose();
  }

  return (
    <dialog ref={dialogRef} className={['standard-modal', className].filter(Boolean).join(' ')}
      role={role} aria-labelledby={titleId} aria-describedby={descriptionId}
      onCancel={cancel} onClick={dismissBackdrop}>
      <ModalHeading id={titleId} title={title} onClose={onClose} closeDisabled={closeDisabled} />
      <div className="standard-modal-body">{children}</div>
    </dialog>
  );
}
