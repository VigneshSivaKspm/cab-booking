import { env } from "@/config/env";

/**
 * Minimal read-only Firestore REST client for PUBLIC documents (business
 * settings and vehicles — both world-readable by security rules). Public pages
 * use this instead of the Firestore SDK so visitors never download the ~580 kB
 * SDK unless they submit a booking, track one, or open the admin area.
 */
type FsValue =
  | { stringValue: string }
  | { integerValue: string }
  | { doubleValue: number }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { mapValue: { fields?: Record<string, FsValue> } }
  | { arrayValue: { values?: FsValue[] } };

function decode(v: FsValue): unknown {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return v.doubleValue;
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("mapValue" in v) return decodeFields(v.mapValue.fields ?? {});
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(decode);
  return undefined;
}

function decodeFields(fields: Record<string, FsValue>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, decode(v)]));
}

function base(): string {
  const { projectId } = env.firebase;
  const host = env.useEmulators ? "http://127.0.0.1:8080" : "https://firestore.googleapis.com";
  return `${host}/v1/projects/${projectId}/databases/(default)/documents`;
}

const keyParam = () => (env.firebase.apiKey ? `?key=${encodeURIComponent(env.firebase.apiKey)}` : "");

export async function restGetDoc(path: string, signal?: AbortSignal): Promise<Record<string, unknown> | null> {
  const res = await fetch(`${base()}/${path}${keyParam()}`, { signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Firestore REST ${res.status}`);
  const json = (await res.json()) as { fields?: Record<string, FsValue> };
  return decodeFields(json.fields ?? {});
}

export async function restListDocs(collection: string, signal?: AbortSignal): Promise<{ id: string; data: Record<string, unknown> }[]> {
  const res = await fetch(`${base()}/${collection}${keyParam()}${keyParam() ? "&" : "?"}pageSize=50`, { signal });
  if (!res.ok) throw new Error(`Firestore REST ${res.status}`);
  const json = (await res.json()) as { documents?: { name: string; fields?: Record<string, FsValue> }[] };
  return (json.documents ?? []).map((d) => ({ id: d.name.split("/").pop()!, data: decodeFields(d.fields ?? {}) }));
}
