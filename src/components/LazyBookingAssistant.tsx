"use client";

import dynamic from "next/dynamic";

const BookingAssistant = dynamic(
  () => import("./BookingAssistant").then((mod) => mod.BookingAssistant),
  { ssr: false }
);

export function LazyBookingAssistant() {
  return <BookingAssistant />;
}
