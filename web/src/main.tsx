import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "@fontsource-variable/inter";
import "@fontsource-variable/plus-jakarta-sans";
import "./styles/index.css";
import { applyTheme, DEFAULT_THEME } from "./config/theme";
import App, { preloadRoute } from "./App";

applyTheme(DEFAULT_THEME);

const render = () =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  );

// Keep any prerendered HTML on screen until this route's code is ready.
void preloadRoute(window.location.pathname).then(render, render);
