import { Toast } from "@base-ui/react/toast";
import { ActionNeedingConnection, useConnection } from "./connection";

export const toasts = Toast.createToastManager();

export function Toasts() {
  return (
    <Toast.Provider toastManager={toasts} limit={1}>
      <Toast.Portal>
        <Toast.Viewport className="pointer-events-none fixed inset-x-0 top-(--toasts-top) z-20 mx-auto w-[calc(100%-2rem)] max-w-[calc(28rem-2rem)]">
          <ToastList />
        </Toast.Viewport>
      </Toast.Portal>
    </Toast.Provider>
  );
}

const actionLook =
  "pointer-events-auto relative touch-target flex-none cursor-pointer font-semibold text-amber-hi underline-offset-4 hover:underline focus-visible:shadow-focus";

function ToastList() {
  const { toasts: shown } = Toast.useToastManager();
  const connection = useConnection();
  return shown.map((toast) => (
    <Toast.Root
      key={toast.id}
      toast={toast}
      className="group absolute inset-x-0 top-0 flex items-center gap-2.5 rounded-field border border-ok/50 bg-[#1f2a1b] px-3.5 py-3 text-[13.5px] text-[#dff3d6] shadow-[0_10px_30px_rgb(0_0_0/0.5)] transition-[transform,opacity] duration-300 motion-reduce:transition-none data-ending-style:opacity-0 data-limited:hidden data-starting-style:-translate-y-4 data-starting-style:opacity-0 data-[type=error]:border-danger/50 data-[type=error]:bg-[#2e1a15] data-[type=error]:text-[#ffd9cf]"
    >
      <span aria-hidden="true" className="group-data-[type=error]:hidden">
        ✓
      </span>
      <span aria-hidden="true" className="hidden group-data-[type=error]:inline">
        !
      </span>
      <Toast.Title render={<p />} className="min-w-0 flex-1" />
      {toast.actionProps === undefined ? null : connection.offline ? (
        <span className="pointer-events-auto flex flex-none flex-col items-end">
          <ActionNeedingConnection describedBy={connection.describedBy} className={actionLook}>
            {toast.actionProps.children}
          </ActionNeedingConnection>
          {connection.hint}
        </span>
      ) : (
        <Toast.Action className={actionLook} />
      )}
    </Toast.Root>
  ));
}
