import { describe, expect, it, vi } from "vitest";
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

  it("uses the configured WhatsApp number by default without showing an unavailable alert", async () => {
    renderApp(<BookingForm />);
    expect(screen.getByText("Your request is sent to us on WhatsApp.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("opens the review modal and redirects to WhatsApp +91 9655030405 on confirmation", async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => ({}) as Window);
    try {
      renderApp(<BookingForm />);
      await user.type(screen.getByPlaceholderText("Enter your full name"), "Arun Kumar");
      await user.type(screen.getByPlaceholderText("Enter your mobile number"), "9876543210");
      await user.click(screen.getByPlaceholderText("Select your pickup city"));
      await user.click(screen.getByRole("option", { name: "Madurai" }));
      await user.type(screen.getByPlaceholderText("Enter your destination"), "Chennai Airport");
      await user.click(screen.getByLabelText(/Pickup Date/));
      const enabledDays = screen.getAllByRole("button").filter((b) => b.hasAttribute("data-day") && !b.hasAttribute("disabled"));
      await user.click(enabledDays[4]!);
      await user.selectOptions(screen.getByLabelText("Hour"), "9");
      await user.selectOptions(screen.getByLabelText("Minute"), "30");
      await user.selectOptions(screen.getByLabelText("AM or PM"), "AM");
      await user.click(screen.getByRole("radio", { name: /Innova Crysta/ }));
      await user.click(screen.getByRole("checkbox"));
      await user.click(screen.getByRole("button", { name: /Request My Booking/ }));

      expect(await screen.findByRole("dialog")).toHaveTextContent("Review your booking request");
      await user.click(screen.getByRole("button", { name: /Send on WhatsApp/ }));

      expect(openSpy).toHaveBeenCalledTimes(1);
      const [openedUrl, target, features] = openSpy.mock.calls[0]!;
      expect(String(openedUrl)).toMatch(/^https:\/\/wa\.me\/919655030405\?text=/);
      expect(decodeURIComponent(String(openedUrl))).toContain("Name: Arun Kumar");
      expect(decodeURIComponent(String(openedUrl))).toContain("Pickup City: Madurai");
      expect(target).toBe("_blank");
      expect(features).toBe("noopener,noreferrer");
      expect(screen.getByText(/Now press Send in WhatsApp/i)).toBeInTheDocument();
    } finally {
      openSpy.mockRestore();
    }
  });

  it("rejects an invalid mobile number", async () => {
    const user = userEvent.setup();
    renderApp(<BookingForm />);
    await user.type(screen.getByPlaceholderText("Enter your mobile number"), "12345");
    await user.click(screen.getByRole("button", { name: /Request My Booking/ }));
    expect(await screen.findByText(/valid.*mobile|10-digit/i)).toBeInTheDocument();
  });
});
