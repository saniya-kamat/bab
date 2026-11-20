import type { RawReservationT } from "../schemas/reservation.schema";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** <r25:key xl:href="...">value</r25:key>, or <r25:key/> when empty */
const tag = (k: string, v: unknown, href?: string) => {
  const attr = href ? ` xl:href="${esc(href)}"` : "";
  return v === undefined || v === "" || v === null
    ? `<r25:${k}${attr}/>`
    : `<r25:${k}${attr}>${esc(String(v))}</r25:${k}>`;
};

// Fields that carry an xl:href link in real 25Live responses.
const HREFS: Record<string, (v: string) => string> = {
  event_id: (v) => `event.xml?event_id=${v}`,
  organization_id: (v) => `organization.xml?organization_id=${v}`,
};

const field = ([k, v]: [string, unknown]) =>
  tag(k, v, v && HREFS[k] ? HREFS[k](String(v)) : undefined);

/** Serialize raw mock reservations into the 25Live XML envelope (for a mock server). */
export function toR25Xml(rs: RawReservationT[], pubdate = "2026-11-20T15:24:14-05:00"): string {
  const body = rs
    .map((r) => {
      const { space_reservation, ...rest } = r as any;
      const spaces = (Array.isArray(space_reservation) ? space_reservation : [])
        .map(
          (s: any) =>
            `<r25:space_reservation xl:href="space.xml?space_id=${esc(String(s.space_id))}">${Object.entries(s)
              .map(field)
              .join("")}</r25:space_reservation>`,
        )
        .join("");
      return `<r25:reservation xl:href="reservation.xml?rsrv_id=${esc(String(r.reservation_id))}">${Object.entries(rest)
        .map(field)
        .join("")}${spaces}</r25:reservation>`;
    })
    .join("\n");
  return `<r25:reservations xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xl="http://www.w3.org/1999/xlink" xmlns:r25="http://www.collegenet.com/r25" pubdate="${pubdate}" engine="accl">\n${body}\n</r25:reservations>`;
}