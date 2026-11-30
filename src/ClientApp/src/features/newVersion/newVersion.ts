import { createReducerStore } from "../../state/createReducerStore";

export interface ServiceWorkerVersions {
  register: () => Promise<unknown>;
  update: () => Promise<unknown>;
  messageSkipWaiting: () => void;
  addEventListener: (type: "waiting" | "controlling", listener: () => void) => void;
}

type NewVersionState = { status: "current" } | { status: "waiting"; reload: () => void };

type NewVersionAction = { type: "new-version-waiting"; reload: () => void };

function newVersionReducer(_state: NewVersionState, action: NewVersionAction): NewVersionState {
  switch (action.type) {
    case "new-version-waiting":
      return { status: "waiting", reload: action.reload };
  }
}

export const newVersion = createReducerStore(newVersionReducer, { status: "current" });

export function watchForNewVersion(serviceWorker: ServiceWorkerVersions, reloadPage: () => void): () => void {
  const reload = () => {
    serviceWorker.addEventListener("controlling", reloadPage);
    serviceWorker.messageSkipWaiting();
  };
  serviceWorker.addEventListener("waiting", () => {
    newVersion.dispatch({ type: "new-version-waiting", reload });
  });
  const lookForNewVersion = () => {
    if (document.visibilityState === "visible") {
      void serviceWorker.update();
    }
  };
  document.addEventListener("visibilitychange", lookForNewVersion);
  void serviceWorker.register();
  return () => {
    document.removeEventListener("visibilitychange", lookForNewVersion);
  };
}
