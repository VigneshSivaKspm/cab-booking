import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderApp } from "@/test/render";
import { DEFAULT_SETTINGS, mergeSettings } from "@/config/business";
import { WhatsAppFab } from "@/components/layout/WhatsAppFab";
import { Footer } from "@/components/layout/Footer";
import Contact from "@/pages/Contact";
import AttachVehicle from "@/pages/AttachVehicle";

describe("WhatsApp +91 9655030405 integration across forms and links", () => {
  it("keeps the default WhatsApp number when remote contact.whatsapp is empty", () => {
    const merged = mergeSettings(DEFAULT_SETTINGS, { contact: { phone: "", whatsapp: "", email: "", address: "", hours: "" } });
    expect(merged.contact.whatsapp).toBe("+919655030405");
  });

  it("renders floating WhatsApp button and footer link targeting +91 9655030405", () => {
    renderApp(
      <>
        <Footer />
        <WhatsAppFab />
      </>,
    );
    expect(screen.getByRole("link", { name: /Chat with us on WhatsApp/ })).toHaveAttribute("href", expect.stringMatching(/^https:\/\/wa\.me\/919655030405\?text=/));
    expect(screen.getByRole("link", { name: /WhatsApp \+91 96550 30405/ })).toHaveAttribute("href", expect.stringMatching(/^https:\/\/wa\.me\/919655030405\?text=/));
  });

  it("redirects Contact form submissions to WhatsApp +91 9655030405 and handles blocked popups", async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, "open").mockReturnValue(null);
    try {
      renderApp(<Contact />, "/contact");
      expect(screen.getByRole("link", { name: "Chat on WhatsApp" })).toHaveAttribute("href", expect.stringMatching(/^https:\/\/wa\.me\/919655030405\?text=/));

      await user.type(screen.getByLabelText(/Full Name/), "Anita");
      await user.type(screen.getByLabelText(/Mobile Number/), "9876543210");
      await user.type(screen.getByLabelText(/Message/), "Need a cab to Ooty.");
      await user.click(screen.getByRole("button", { name: /Send on WhatsApp/ }));

      expect(openSpy).toHaveBeenCalledTimes(1);
      const url = String(openSpy.mock.calls[0]![0]);
      expect(url).toMatch(/^https:\/\/wa\.me\/919655030405\?text=/);
      expect(decodeURIComponent(url)).toContain("Name: Anita");
      expect(decodeURIComponent(url)).toContain("Need a cab to Ooty.");
      expect(screen.getByRole("status")).toHaveTextContent(/press Send in WhatsApp/i);
      expect(screen.getByRole("link", { name: /Open WhatsApp/ })).toHaveAttribute("href", url);
    } finally {
      openSpy.mockRestore();
    }
  });

  it("redirects Attach Your Vehicle form submissions to WhatsApp +91 9655030405", async () => {
    const user = userEvent.setup();
    const openSpy = vi.spyOn(window, "open").mockImplementation(() => ({}) as Window);
    try {
      renderApp(<AttachVehicle />, "/attach-your-vehicle");
      await user.type(screen.getByLabelText(/^Name/), "Murugan P");
      await user.type(screen.getByLabelText(/E-mail Address/), "murugan@example.test");
      await user.type(screen.getByLabelText(/^Phone/), "9876543210");
      await user.type(screen.getByLabelText(/Years of Experience/), "8");
      await user.type(screen.getByLabelText(/License Number/), "TN58 20150012345");
      await user.selectOptions(screen.getByLabelText(/Type of Vehicle/), "volvo-bus");
      await user.click(screen.getByRole("checkbox"));
      await user.click(screen.getByRole("button", { name: /Send on WhatsApp/ }));

      expect(openSpy).toHaveBeenCalledTimes(1);
      const url = String(openSpy.mock.calls[0]![0]);
      expect(url).toMatch(/^https:\/\/wa\.me\/919655030405\?text=/);
      expect(decodeURIComponent(url)).toContain("Name: Murugan P");
      expect(decodeURIComponent(url)).toContain("Type of Vehicle: Volvo Bus");
      expect(screen.getByRole("status")).toHaveTextContent(/press Send in WhatsApp/i);
    } finally {
      openSpy.mockRestore();
    }
  });
});
