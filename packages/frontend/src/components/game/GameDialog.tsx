import { useTranslation } from "../../i18n/locale";
import { useEffect, useId, useRef, type ReactNode } from "react";

export default function GameDialog({ title, children, onClose, closeLabel }: {
  title: string;
  children: ReactNode;
  onClose: () => void;
  closeLabel?: string;
}) {
  const { t } = useTranslation();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();

  useEffect(() => {
    const element = dialog.current;
    const before = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} className="game-dialog game-panel" aria-labelledby={heading}
      onCancel={(event) => { event.preventDefault(); onClose(); }}>
      <div className="game-dialog-heading">
        <h2 id={heading}>{title}</h2>
        <button type="button" className="game-button" autoFocus onClick={onClose}>{closeLabel ?? t("close")}</button>
      </div>
      {children}
    </dialog>
  );
}
