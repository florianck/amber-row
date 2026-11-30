import { onlineManager } from "@tanstack/react-query";
import { act } from "@testing-library/react";

export const needsConnection = "Nur mit Verbindung möglich";

export function goOffline(): void {
  act(() => {
    onlineManager.setOnline(false);
  });
}

export function goOnline(): void {
  act(() => {
    onlineManager.setOnline(true);
  });
}

export function offlineStateOf(control: HTMLElement) {
  const hints = (control.getAttribute("aria-describedby") ?? "")
    .split(" ")
    .map((id) => document.querySelector(`[id="${id}"]`)?.textContent ?? "");
  return { disabled: control.getAttribute("aria-disabled"), hints };
}

export const needingConnection = { disabled: "true", hints: [needsConnection] };
