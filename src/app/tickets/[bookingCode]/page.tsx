import { TicketConfirmationClient } from "@/components/TicketConfirmationClient";

export const dynamic = "force-dynamic";

export default async function TicketConfirmationPage({
  params,
}: {
  params: Promise<{ bookingCode: string }>;
}) {
  const { bookingCode } = await params;
  return <TicketConfirmationClient bookingCode={bookingCode} />;
}
