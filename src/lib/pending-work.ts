// How many changes are on their way to the API right now, so one loader can cover the whole page (see
// components/common/work-overlay.tsx). `useAction` calls begin/end around every server action.

let count = 0;
const listeners = new Set<() => void>();

const emit = () => listeners.forEach((listener) => listener());

export function beginWork(): void {
  count += 1;
  emit();
}

export function endWork(): void {
  count = Math.max(0, count - 1);
  emit();
}

export function subscribeToWork(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const workInProgress = (): boolean => count > 0;
