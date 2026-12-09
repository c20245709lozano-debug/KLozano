import { Resend } from "resend";
import { RESEND_API_KEY, CONTACT_TO_EMAIL } from "astro:env/server";

export const prerender = false;

function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (character) => {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        };

        return entities[character];
    });
}

function createContactEmailHtml(name, email, message) {
    const safeName = escapeHtml(name);
    const safeEmail = escapeHtml(email);
    const safeMessage = escapeHtml(message);
    const [localPart, domain] = email.split("@");
    const replyLink = `mailto:${encodeURIComponent(localPart)}@${encodeURIComponent(domain)}`;

    return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#fffcde;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#fffcde;">
      <tr>
        <td align="center" style="padding:28px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:620px;background-color:#faf6ee;border:4px solid #0f172a;box-shadow:8px 8px 0 #0f172a;">
            <tr>
              <td style="padding:24px;background-color:#ec4899;border-bottom:4px solid #0f172a;">
                <p style="margin:0 0 12px;font-size:11px;font-weight:800;letter-spacing:2px;text-transform:uppercase;">Lozano Kim &nbsp; / &nbsp; 06. Contact</p>
                <h1 style="margin:0;font-size:26px;line-height:1.2;font-weight:900;text-transform:uppercase;">A little note just landed!</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:26px 24px;">
                <p style="margin:0 0 20px;font-size:13px;font-weight:700;line-height:1.6;">Your inbox just got a little more interesting. ${safeName} dropped you a note.</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="padding:0 0 16px;">
                      <p style="margin:0 0 7px;font-size:10px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;">Name</p>
                      <p style="margin:0;padding:12px 14px;background-color:#fdfbf7;border:2px solid #0f172a;font-size:14px;font-weight:700;">${safeName}</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:0 0 20px;">
                      <p style="margin:0 0 7px;font-size:10px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;">Email</p>
                      <p style="margin:0;padding:12px 14px;background-color:#fdfbf7;border:2px solid #0f172a;font-size:14px;font-weight:700;word-break:break-word;">
                        <a href="${replyLink}" style="color:#0f172a;text-decoration:underline;">${safeEmail}</a>
                      </p>
                    </td>
                  </tr>
                  <tr>
                    <td>
                      <p style="margin:0 0 7px;font-size:10px;font-weight:900;letter-spacing:1.5px;text-transform:uppercase;">Message</p>
                      <p style="margin:0;padding:16px;background-color:#fdfbf7;border:2px solid #0f172a;font-size:14px;line-height:1.7;white-space:pre-wrap;word-break:break-word;">${safeMessage}</p>
                    </td>
                  </tr>
                </table>
                <p style="margin:24px 0 0;">
                  <a href="${replyLink}" style="display:inline-block;padding:13px 18px;background-color:#ec4899;border:3px solid #0f172a;color:#0f172a;font-size:11px;font-weight:900;letter-spacing:1px;text-decoration:none;text-transform:uppercase;">Reply to ${safeName}</a>
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:14px 24px;background-color:#0f172a;color:#faf6ee;font-size:10px;font-weight:700;letter-spacing:1px;text-transform:uppercase;">Lozano Kim &nbsp; / &nbsp; Website Contact</td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function POST({ request, redirect }) {
    try {
        const formData = await request.formData();

        // Honeypot spam protection
        if (formData.get("website")) {
            return redirect("/?status=success#contact", 303);
        }

        // Read and sanitize submitted values
        const name = String(formData.get("name") ?? "").trim();
        const email = String(formData.get("email") ?? "").trim();
        const message = String(formData.get("message") ?? "").trim();

        // Validate email format
        const emailLooksValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

        if (
            !name ||
            !emailLooksValid ||
            !message ||
            name.length > 100 ||
            email.length > 254 ||
            message.length > 2000
        ) {
            console.error("Contact form validation failed.");

            return redirect("/?status=error#contact", 303);
        }

        // Check environment variables
        if (!RESEND_API_KEY || !CONTACT_TO_EMAIL) {
            console.error("Missing RESEND_API_KEY or CONTACT_TO_EMAIL.");

            return redirect("/?status=error#contact", 303);
        }

        // Initialize Resend
        const resend = new Resend(RESEND_API_KEY);

        // Send email
        const { data, error } = await resend.emails.send({
            from: "Website Contact <onboarding@resend.dev>",
            to: CONTACT_TO_EMAIL,
            replyTo: email,
            subject: `A little note just landed from ${name}`,
            text: `Your inbox just got a little more interesting. ${name} dropped you a note.\n\nName: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
            html: createContactEmailHtml(name, email, message),
        });

        // Handle Resend API errors
        if (error) {
            console.error("Resend API error:", error);

            return redirect("/?status=error#contact", 303);
        }

        // Confirm successful API submission in terminal
        console.log("Email successfully submitted to Resend:", data?.id);

        // Return to the homepage and contact section
        return redirect("/?status=success#contact", 303);

    } catch (err) {
        console.error("Contact endpoint unexpected error:", err);

        return redirect("/?status=error#contact", 303);
    }
}
