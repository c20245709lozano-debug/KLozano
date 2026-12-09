
import { Resend } from "resend";
import { RESEND_API_KEY, CONTACT_TO_EMAIL } from "astro:env/server";

export const prerender = false;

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
            subject: `New website contact message from ${name}`,
            text: `Name: ${name}\nEmail: ${email}\n\nMessage:\n${message}`,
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
