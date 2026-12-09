import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, Modal } from './kit';

type ConfirmFn = (message: string, options?: { title?: string; confirmLabel?: string }) => Promise<boolean>;

const ConfirmContext = createContext<ConfirmFn>(async () => false);

export function useConfirm(): ConfirmFn {
  return useContext(ConfirmContext);
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<{ message: string; title: string; confirmLabel: string } | null>(null);
  const resolver = useRef<((value: boolean) => void) | null>(null);

  const confirm = useCallback<ConfirmFn>((message, options) => {
    setRequest({
      message,
      title: options?.title ?? 'Confirm action',
      confirmLabel: options?.confirmLabel ?? 'Continue',
    });
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const settle = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = null;
    setRequest(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Modal
        open={Boolean(request)}
        onClose={() => settle(false)}
        title={request?.title ?? 'Confirm action'}
        footer={
          <>
            <Button variant="ghost" onClick={() => settle(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={() => settle(true)}>
              {request?.confirmLabel ?? 'Continue'}
            </Button>
          </>
        }
      >
        <div className="flex gap-3">
          <span className="mt-0.5 text-plasma">
            <AlertTriangle size={18} />
          </span>
          <p className="whitespace-pre-line text-sm leading-relaxed text-ink/90">{request?.message}</p>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}
