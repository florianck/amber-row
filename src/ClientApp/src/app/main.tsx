import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Workbox } from "workbox-window";
import { startErrorReporting } from "../features/errorReporting/errorReporting";
import { watchForNewVersion } from "../features/newVersion/newVersion";
import { App } from "./App";
import "./styles.css";

const root = document.querySelector("#root");
if (root === null) {
  throw new Error("index.html has no #root element.");
}

void startErrorReporting();
const touchScreen = globalThis.matchMedia("(hover: none)");
document.addEventListener("contextmenu", (event) => {
  if (touchScreen.matches && event.target instanceof Element && event.target.closest("a[href], button, img") !== null) {
    event.preventDefault();
  }
});
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  watchForNewVersion(new Workbox("/sw.js"), () => {
    globalThis.location.reload();
  });
}

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
