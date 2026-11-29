import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { startErrorReporting } from "../features/errorReporting/errorReporting";
import { App } from "./App";

const root = document.querySelector("#root");
if (root === null) {
  throw new Error("index.html has no #root element.");
}

void startErrorReporting();

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
