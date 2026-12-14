import { ReactElement } from "react";
import { render } from "@testing-library/react";
import { domAnimation, LazyMotion } from "motion/react";
import { MemoryRouter } from "react-router";
import { SettingsProvider } from "@/hooks/useSettings";

/** Renders with the same providers as the real app (router, settings, LazyMotion). */
export function renderApp(ui: ReactElement, route = "/") {
  return render(
    <LazyMotion features={domAnimation} strict>
      <MemoryRouter initialEntries={[route]}>
        <SettingsProvider>{ui}</SettingsProvider>
      </MemoryRouter>
    </LazyMotion>,
  );
}
