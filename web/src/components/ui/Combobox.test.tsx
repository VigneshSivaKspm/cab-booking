import { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PICKUP_CITIES } from "@shared";
import { Combobox } from "./Combobox";

const OPTIONS = PICKUP_CITIES.map((c) => ({ value: c.id, label: c.name }));

function Harness({ initial = "" }: { initial?: string }) {
  const [v, setV] = useState(initial);
  return (
    <>
      <Combobox id="city" options={OPTIONS} value={v} onChange={setV} placeholder="Select your pickup city" />
      <output data-testid="value">{v}</output>
      <button>other</button>
    </>
  );
}

describe("Combobox (pickup city)", () => {
  it("lists exactly the 35 approved cities and nothing else", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("combobox"));
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options).toHaveLength(35);
    const labels = options.map((o) => o.textContent?.trim());
    expect(labels).not.toContain("Other");
    expect(labels).not.toContain("Select All");
  });

  it("filters while typing and selects with the keyboard", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("combobox"));
    await user.keyboard("mad");
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.textContent?.trim())).toEqual(["Madurai"]);
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("value")).toHaveTextContent("madurai");
  });

  it("never accepts free text: unknown input shows no match and leaves the value empty", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole("combobox"));
    await user.keyboard("Bengaluru");
    expect(screen.queryAllByRole("option")).toHaveLength(0);
    await user.keyboard("{Enter}");
    expect(screen.getByTestId("value")).toHaveTextContent("");
    await user.click(screen.getByRole("button", { name: "other" }));
    expect(screen.getByTestId("value")).toHaveTextContent("");
  });

  it("exposes combobox ARIA semantics", async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByRole("combobox");
    expect(input).toHaveAttribute("aria-expanded", "false");
    await user.click(input);
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(input).toHaveAttribute("aria-controls");
    await user.keyboard("{Escape}");
    expect(input).toHaveAttribute("aria-expanded", "false");
  });
});
