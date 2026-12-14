import { STATUS_LABELS } from "@shared";
import { csvCell, fmtDateIst, fmtDateTimeIst } from "@/lib/format";
import type { BookingRecord } from "./data";

const HEADERS = ["Booking Reference", "Customer Name", "Mobile Number", "Pickup City", "Drop Location", "Pickup Date & Time (IST)", "Vehicle Category", "Quotation Amount (INR)", "Booking Status", "Source", "Created Date (IST)"];

/** CSV with formula-injection protection (see csvCell) and a UTF-8 BOM so Excel renders Tamil text correctly. */
export function bookingsToCsv(rows: BookingRecord[]): string {
  const lines = [HEADERS.map(csvCell).join(",")];
  for (const b of rows) {
    lines.push(
      [b.reference, b.fullName, b.mobile, b.pickupCityName, b.dropLocation, fmtDateTimeIst(b.pickupAt), b.vehicleName, b.quotationAmount ?? "", STATUS_LABELS[b.status], b.source, fmtDateIst(b.createdAt)]
        .map(csvCell)
        .join(","),
    );
  }
  return "﻿" + lines.join("\r\n");
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
