import { create } from "zustand";

export interface ReducerStore<State, Action> {
  useSelector: <Selected>(selector: (state: State) => Selected) => Selected;
  getState: () => State;
  dispatch: (action: Action) => void;
  reset: () => void;
  subscribe: (listener: (state: State) => void) => () => void;
}

const everyStore = new Set<{ reset: () => void }>();

export function createReducerStore<State, Action>(
  reducer: (state: State, action: Action) => State,
  initial: State,
): ReducerStore<State, Action> {
  const useStore = create<State>()(() => initial);
  const store: ReducerStore<State, Action> = {
    useSelector: (selector) => useStore(selector),
    getState: () => useStore.getState(),
    dispatch: (action) => {
      useStore.setState(reducer(useStore.getState(), action), true);
    },
    reset: () => {
      useStore.setState(initial, true);
    },
    subscribe: (listener) => useStore.subscribe(listener),
  };
  everyStore.add(store);
  return store;
}

export function resetEveryReducerStore(): void {
  for (const store of everyStore) {
    store.reset();
  }
}
