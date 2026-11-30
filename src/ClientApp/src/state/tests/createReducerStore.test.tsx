import { act, render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { createReducerStore } from "../createReducerStore";

type Door = { status: "closed" } | { status: "open"; openedBy: string };
type DoorAction = { type: "open"; by: string } | { type: "close" };

function doorReducer(door: Door, action: DoorAction): Door {
  switch (action.type) {
    case "open": {
      return { status: "open", openedBy: action.by };
    }
    case "close": {
      return { status: "closed" };
    }
  }
}

const doorStore = createReducerStore(doorReducer, { status: "closed" });

function DoorStatus() {
  const door = doorStore.useSelector((state) => state);
  return <p>{door.status === "open" ? `open, by ${door.openedBy}` : "closed"}</p>;
}

test("a new store starts in its initial state", () => {
  const store = createReducerStore(doorReducer, { status: "open", openedBy: "Jonas" });

  expect(store.getState()).toEqual({ status: "open", openedBy: "Jonas" });
});

test("the reducer's result replaces the state, so nothing of the previous variant is left", () => {
  doorStore.dispatch({ type: "open", by: "Mara" });

  doorStore.dispatch({ type: "close" });

  expect(doorStore.getState()).toStrictEqual({ status: "closed" });
});

test("a dispatched action moves the store to the state its reducer returns", () => {
  doorStore.dispatch({ type: "open", by: "Mara" });

  expect(doorStore.getState()).toEqual({ status: "open", openedBy: "Mara" });
});

test("every store starts each test from its initial state", () => {
  expect(doorStore.getState()).toEqual({ status: "closed" });
});

test("a component shows the selected state and follows each dispatched action", () => {
  render(<DoorStatus />);
  expect(screen.getByText("closed")).toBeVisible();

  act(() => {
    doorStore.dispatch({ type: "open", by: "Mara" });
  });

  expect(screen.getByText("open, by Mara")).toBeVisible();
});

test("reset returns the store to its initial state", () => {
  doorStore.dispatch({ type: "open", by: "Mara" });

  doorStore.reset();

  expect(doorStore.getState()).toEqual({ status: "closed" });
});

test("a subscriber hears every new state until it unsubscribes", () => {
  const heard: Door[] = [];
  const unsubscribe = doorStore.subscribe((door) => {
    heard.push(door);
  });

  doorStore.dispatch({ type: "open", by: "Mara" });
  doorStore.reset();
  unsubscribe();
  doorStore.dispatch({ type: "open", by: "Jonas" });

  expect(heard).toEqual([{ status: "open", openedBy: "Mara" }, { status: "closed" }]);
});
