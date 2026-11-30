import React from 'react';

export interface ConfirmModalButton {
  label: string;
  variant: 'secondary' | 'primary' | 'soft' | 'danger';
  onClick?: () => void;
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  message: React.ReactNode;
  buttons: ConfirmModalButton[];
  onClose: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  open,
  title,
  message,
  buttons,
  onClose,
}) => {
  if (!open) return null;

  const variantClasses: Record<ConfirmModalButton['variant'], string> = {
    secondary: 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50',
    soft: 'border border-navy-200 bg-navy-50 text-navy-900 hover:bg-navy-100',
    primary: 'bg-navy-900 text-white hover:bg-navy-800',
    danger: 'bg-rose-600 text-white hover:bg-rose-700',
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <div className="mt-2 text-sm text-slate-600">{message}</div>
        <div className="mt-5 flex flex-wrap items-center justify-end gap-2.5">
          {buttons.map((btn, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                onClose();
                if (btn.onClick) btn.onClick();
              }}
              className={`h-10 rounded-lg px-4 text-sm font-semibold transition-colors ${variantClasses[btn.variant]}`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
