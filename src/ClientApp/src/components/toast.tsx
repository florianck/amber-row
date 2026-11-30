import { Toast } from "@base-ui/react/toast";

export const toasts = Toast.createToastManager();

export function Toasts() {
  return (
    <Toast.Provider toastManager={toasts} limit={1}>
      <Toast.Portal>
        <Toast.Viewport className="pointer-events-none fixed inset-x-0 top-3.5 z-20 mx-auto w-[calc(100%-2rem)] max-w-[calc(28rem-2rem)]">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

function ToastList() {
  const { toasts: shown } = Toast.useToastManager();
  return shown.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      className="absolute inset-x-0 top-0 flex items-center gap-2.5 rounded-field border border-ok/50 bg-[#1f2a1b] px-3.5 py-3 text-[13.5px] text-[#dff3d6] shadow-[0_10px_30px_rgb(0_0_0/0.5)] transition-[transform,opacity] duration-300 data-ending-style:opacity-0 data-limited:hidden data-starting-style:-translate-y-4 data-starting-style:opacity-0"
    >
      <span aria-hidden="true">✓</span>
      <Toast.Title render={<p />} className="min-w-0 flex-1" />
    </Toast.Root>
  ));
}
