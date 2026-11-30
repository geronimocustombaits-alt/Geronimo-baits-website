// Email settings shared by every route that sends mail through Resend.
//
// Until geronimobaits.co.za is verified in Resend, mail can only go out from
// Resend's test address, which can only deliver to your own inbox. So:
//   • EMAIL_FROM not set → everything (including customer copies) goes to you.
//   • EMAIL_FROM set, e.g. "Geronimo Baits <orders@geronimobaits.co.za>"
//     → customers get their own order and payment emails.
// Set EMAIL_FROM in Vercel only AFTER Resend shows the domain as Verified.

export const ADMIN_EMAIL = process.env.ORDER_EMAIL || "geronimocustombaits@gmail.com";

export const EMAIL_FROM =
  process.env.EMAIL_FROM?.trim() || "Geronimo Baits <onboarding@resend.dev>";

export const customerEmailsOn = Boolean(process.env.EMAIL_FROM?.trim());

// Where a customer email should go right now.
export function customerRecipient(customerEmail: string): string {
  return customerEmailsOn && customerEmail ? customerEmail : ADMIN_EMAIL;
}
