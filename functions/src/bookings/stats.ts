import { onCall } from "firebase-functions/v2/https";
import { Timestamp } from "firebase-admin/firestore";
import {
  AdminBookingSummary,
  BOOKING_STATUSES,
  BookingStatus,
  DashboardStats,
  getPickupCity,
  getVehicleCategory,
  istToUtc,
  todayInIst,
  utcToIstParts,
} from "../shared";
import { db } from "../lib/admin";
import { callableBase, toSafeError } from "../lib/http";
import { requireStaff } from "../lib/staff";

const WINDOW_DAYS = 365;
const MAX_ANALYTICS_DOCS = 10_000;
const ACTIVE: BookingStatus[] = ["pending", "under_review", "quotation_provided", "confirmed"];

const summary = (d: FirebaseFirestore.QueryDocumentSnapshot): AdminBookingSummary => {
  const x = d.data();
  return {
    id: d.id,
    reference: x.reference,
    customerName: x.fullName,
    pickupCityName: x.pickupCityName,
    vehicleName: x.vehicleName,
    status: x.status,
    pickupAt: (x.pickupAt as Timestamp).toDate().toISOString(),
    createdAt: (x.createdAt as Timestamp).toDate().toISOString(),
  };
};

/**
 * Dashboard figures computed from real data with Firestore aggregation
 * queries. Demand / trend charts scan at most MAX_ANALYTICS_DOCS bookings
 * from the last 12 months (only 4 small fields are read).
 */
export const adminDashboardStats = onCall(callableBase, async (request): Promise<DashboardStats> => {
  try {
    await requireStaff(request, "readBookings");
    const col = db.collection("bookings");
    const now = new Date();
    const todayStart = istToUtc(todayInIst(now), "00:00")!;
    const tomorrowStart = new Date(todayStart.getTime() + 86_400_000);
    const windowStart = Timestamp.fromMillis(now.getTime() - WINDOW_DAYS * 86_400_000);

    const [total, today, upcoming, recent, schedule, window, ...statusCounts] = await Promise.all([
      col.count().get(),
      col.where("createdAt", ">=", Timestamp.fromDate(todayStart)).where("createdAt", "<", Timestamp.fromDate(tomorrowStart)).count().get(),
      col.where("status", "in", ACTIVE).where("pickupAt", ">=", Timestamp.fromDate(now)).count().get(),
      col.orderBy("createdAt", "desc").limit(8).get(),
      col.where("status", "in", ACTIVE).where("pickupAt", ">=", Timestamp.fromDate(now)).orderBy("pickupAt", "asc").limit(10).get(),
      col.where("createdAt", ">=", windowStart).select("createdAt", "vehicleId", "pickupCityId").limit(MAX_ANALYTICS_DOCS).get(),
      ...BOOKING_STATUSES.map((s) => col.where("status", "==", s).count().get()),
    ]);

    const totals = {
      total: total.data().count,
      today: today.data().count,
      upcoming: upcoming.data().count,
    } as DashboardStats["totals"];
    BOOKING_STATUSES.forEach((s, i) => ((totals as unknown as Record<string, number>)[s] = statusCounts[i]!.data().count));

    const monthly = new Map<string, number>();
    const byVehicle = new Map<string, number>();
    const byCity = new Map<string, number>();
    // Pre-fill the last 12 months so empty months still show on the chart
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getTime());
      d.setUTCMonth(d.getUTCMonth() - i, 1);
      monthly.set(utcToIstParts(d).date.slice(0, 7), 0);
    }
    for (const doc of window.docs) {
      const x = doc.data();
      const key = utcToIstParts((x.createdAt as Timestamp).toDate()).date.slice(0, 7);
      if (monthly.has(key)) monthly.set(key, (monthly.get(key) ?? 0) + 1);
      byVehicle.set(x.vehicleId, (byVehicle.get(x.vehicleId) ?? 0) + 1);
      byCity.set(x.pickupCityId, (byCity.get(x.pickupCityId) ?? 0) + 1);
    }

    return {
      generatedAt: now.toISOString(),
      totals,
      recent: recent.docs.map(summary),
      upcomingPickups: schedule.docs.map(summary),
      monthly: [...monthly].map(([month, count]) => ({ month, count })),
      byVehicle: [...byVehicle]
        .map(([id, count]) => ({ id, name: getVehicleCategory(id)?.name ?? id, count }))
        .sort((a, b) => b.count - a.count),
      byCity: [...byCity]
        .map(([id, count]) => ({ id, name: getPickupCity(id)?.name ?? id, count }))
        .sort((a, b) => b.count - a.count),
      windowDays: WINDOW_DAYS,
    };
  } catch (err) {
    throw toSafeError(err, "adminDashboardStats");
  }
});
