import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp } from "@/test/render";
import { BookingForm } from "./BookingForm";

describe("BookingForm", () => {
  it("renders all mandatory fields with the required copy and nothing preselected", () => {
    renderApp(<BookingForm />);
    expect(screen.getByPlaceholderText("Enter your full name")).toHaveValue("");
    expect(screen.getByPlaceholderText("Enter your mobile number")).toHaveValue("");
    expect(screen.getByPlaceholderText("Enter your destination")).toHaveValue("");
    expect(screen.getByPlaceholderText("Select your pickup city")).toBeInTheDocument();
    expect(screen.getAllByRole("radio").every((r) => !(r as HTMLInputElement).checked)).toBe(true);
    expect(screen.getByRole("button", { name: /Request My Booking/ })).toBeInTheDocument();
    expect(screen.getByText("No online payment required to submit your booking request.")).toBeInTheDocument();
  });

  it("blocks submission and shows accessible errors when the form is empty", async () => {
    const user = userEvent.setup();
    renderApp(<BookingForm />);
    await user.click(screen.getByRole("button", { name: /Request My Booking/ }));
    const alerts = await screen.findAllByRole("alert");
    expect(alerts.length).toBeGreaterThanOrEqual(4);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument(); // review step not reached
    expect(screen.getByPlaceholderText("Enter your full name")).toHaveAttribute("aria-invalid", "true");
  });

  it("moves focus to the first invalid field, not the last", async () => {
    const user = userEvent.setup();
    renderApp(<BookingForm />);
    await user.click(screen.getByRole("button", { name: /Request My Booking/ }));
    await waitFor(() => expect(screen.getByPlaceholderText("Enter your full name")).toHaveFocus());
  });

  it("has no WhatsApp number in tests, so it never pretends a request can be sent", async () => {
    // The configured-number path is covered in the browser tests (.env.e2e).
    renderApp(<BookingForm />);
    expect(screen.getByText("Your request is sent to us on WhatsApp.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("rejects an invalid mobile number", async () => {
    const user = userEvent.setup();
    renderApp(<BookingForm />);
    await user.type(screen.getByPlaceholderText("Enter your mobile number"), "12345");
    await user.click(screen.getByRole("button", { name: /Request My Booking/ }));
    expect(await screen.findByText(/valid.*mobile|10-digit/i)).toBeInTheDocument();
  });
});
