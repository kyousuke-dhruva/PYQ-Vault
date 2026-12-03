import { jsonResponse, methodNotAllowed } from "../_lib/http.js";

const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set(["application/pdf", "image/png", "image/jpeg"]);

function field(form, name) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function toBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);

  try {
    if (!env.RESEND_API_KEY) {
      return jsonResponse({ error: "Email service is not configured." }, 500);
    }

    const form = await request.formData();
    const name = field(form, "name");
    const email = field(form, "email");
    const issueType = field(form, "issueType");
    const subject = field(form, "subject");
    const description = field(form, "description");
    const pageUrl = field(form, "pageUrl");

    if (!name || !email || !issueType || !subject || !description) {
      return jsonResponse({ error: "Please complete all required fields." }, 400);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ error: "Please enter a valid email address." }, 400);
    }
    if (description.length > 1000) {
      return jsonResponse({ error: "Description must be 1000 characters or less." }, 400);
    }

    const attachment = form.get("attachment");
    const attachments = [];

    if (attachment instanceof File && attachment.size > 0) {
      if (attachment.size > MAX_FILE_SIZE) {
        return jsonResponse({ error: "Attachment must be 5 MB or smaller." }, 400);
      }

      const type = String(attachment.type || "").toLowerCase();
      const filename = String(attachment.name || "").toLowerCase();
      const extensionAllowed = /\.(pdf|png|jpe?g)$/.test(filename);

      if (!ALLOWED_TYPES.has(type) && !extensionAllowed) {
        return jsonResponse({ error: "Only PNG, JPG/JPEG, and PDF files are allowed." }, 400);
      }

      attachments.push({
        filename: attachment.name || "attachment",
        content: toBase64(new Uint8Array(await attachment.arrayBuffer())),
      });
    }

    const html = `
      <div style="font-family:Arial,sans-serif;line-height:1.6;color:#171717">
        <h2>New Contact Message</h2>
        <p><strong>Name:</strong> ${escapeHtml(name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Issue Type:</strong> ${escapeHtml(issueType)}</p>
        <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
        <hr />
        <p><strong>Description:</strong></p>
        <p>${escapeHtml(description).replace(/\n/g, "<br />")}</p>
        ${pageUrl ? `<p><strong>Page:</strong> ${escapeHtml(pageUrl)}</p>` : ""}
      </div>
    `;

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "BHATTADEV EXAM VAULT <contact@bhattadevexamvault.site>",
        to: ["contact@bhattadevexamvault.site"],
        reply_to: email,
        subject: `[${issueType}] ${subject}`,
        html,
        ...(attachments.length ? { attachments } : {}),
      }),
    });

    const result = await response.json();
    if (!response.ok) {
      console.error("Resend API error:", response.status, result);
      return jsonResponse({ error: "Unable to send your message right now." }, 502);
    }

    return jsonResponse({
      success: true,
      message: "Your message has been sent successfully.",
    });
  } catch (error) {
    console.error("CONTACT API ERROR:", error);
    return jsonResponse({ error: "Something went wrong while sending your message." }, 500);
  }
}
