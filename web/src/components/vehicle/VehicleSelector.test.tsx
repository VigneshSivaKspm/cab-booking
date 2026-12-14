import { useState } from "react";
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { VEHICLE_CATEGORIES } from "@shared";
import { renderApp } from "@/test/render";
import { VehicleSelector } from "./VehicleSelector";

function Harness() {
  const [v, setV] = useState("");
  return (
    <>
      <VehicleSelector value={v} onChange={setV} />
      <output data-testid="value">{v}</output>
    </>
  );
}

describe("VehicleSelector", () => {
  it("shows the six approved categories with none preselected", () => {
    renderApp(<Harness />);
    const radios = screen.getAllByRole("radio");
    expect(radios).toHaveLength(6);
    expect(radios.every((r) => !(r as HTMLInputElement).checked)).toBe(true);
    for (const v of VEHICLE_CATEGORIES) expect(screen.getByText(v.name)).toBeInTheDocument();
  });

  it("selects a vehicle on click and never shows unverified capacity or price", async () => {
    const user = userEvent.setup();
    renderApp(<Harness />);
    await user.click(screen.getByRole("radio", { name: /Innova Crysta/ }));
    expect(screen.getByTestId("value")).toHaveTextContent("innova-crysta");
    expect(document.body.textContent).not.toMatch(/₹|Rs\.?\s?\d|seats?\b/i);
  });
});
