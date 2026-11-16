import { toast } from 'sonner';

export function notify(message: string, opts?: { duration?: number }) {
  const text = String(message || '').trim();
  if (!text) return;
  toast.success(text, { duration: opts?.duration });
}

export function notifySuccess(message: string, opts?: { duration?: number }) {
  const text = String(message || '').trim();
  if (!text) return;
  toast.success(text, { duration: opts?.duration });
}

export function notifyError(message: string, opts?: { duration?: number }) {
  const text = String(message || '').trim();
  if (!text) return;
  toast.error(text, { duration: opts?.duration });
}
