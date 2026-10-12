import formidable from "formidable";
import fs from "node:fs/promises";
import { Resend } from "resend";

import { json, method } from "./_lib/http.js";

export const config = {
  api: {
    bodyParser: false,
    sizeLimit: "5.5mb"
  }
};

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg"
]);

function one(value) {
  return Array.isArray(value) ? value[0] : value;
}

function parse(req) {
  return new Promise((resolve, reject) => {
    const form = formidable({
      maxFileSize: MAX_FILE_SIZE,
      maxFiles: 1,
      allowEmptyFiles: true
    });

    form.parse(req, (err, fields, files) => {
      if (err) {
        reject(err);
        return;
      }

      resolve({ fields, files });
    });
  });
}

export default async function handler(req, res) {
  if (!method(req, res, ["POST"])) return;

  try {
    if (!process.env.RESEND_API_KEY) {
      return json(res, 500, {
        error: "Email service is not configured."
      });
    }

    const { fields, files } = await parse(req);

    const value = (key) =>
      String(one(fields[key]) ?? "").trim();

    const name = value("name");
    const email = value("email");
    const issueType = value("issueType");
    const subject = value("subject");
    const description = value("description");
    const pageUrl = value("pageUrl");

    if (!name) {
      return json(res, 400, {
        error: "Name is required."
      });
    }

    if (!email) {
      return json(res, 400, {
        error: "Email address is required."
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json(res, 400, {
        error: "Please enter a valid email address."
      });
    }

    if (!issueType) {
      return json(res, 400, {
        error: "Issue type is required."
      });
    }

    if (!subject) {
      return json(res, 400, {
        error: "Subject is required."
      });
    }

    if (!description) {
      return json(res, 400, {
        error: "Description is required."
      });
    }

    if (description.length > 1000) {
      return json(res, 400, {
        error: "Description must be 1000 characters or less."
      });
    }

    const attachment = one(files.attachment);

    if (attachment) {
      if (attachment.size > MAX_FILE_SIZE) {
        return json(res, 400, {
          error: "Attachment must be 5 MB or smaller."
        });
      }

      const mimetype = String(
        attachment.mimetype || ""
      ).toLowerCase();

      const filename = String(
        attachment.originalFilename || ""
      ).toLowerCase();

      const validType =
        ALLOWED_TYPES.has(mimetype) ||
        filename.endsWith(".pdf") ||
        filename.endsWith(".png") ||
        filename.endsWith(".jpg") ||
        filename.endsWith(".jpeg");

      if (!validType) {
        return json(res, 400, {
          error: "Only PNG, JPG/JPEG, and PDF files are allowed."
        });
      }
    }

    const resend = new Resend(
      process.env.RESEND_API_KEY
    );

    const attachments = [];

    if (attachment) {
      const bytes = await fs.readFile(
        attachment.filepath
      );

      attachments.push({
        filename:
          attachment.originalFilename || "attachment",
        content: bytes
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

        ${
          pageUrl
            ? `<p><strong>Page:</strong> ${escapeHtml(pageUrl)}</p>`
            : ""
        }
      </div>
    `;

    const result = await resend.emails.send({
      from:
        "BHATTADEV EXAM VAULT <contact@bhattadevexamvault.site>",
      to: [
        "contact@bhattadevexamvault.site"
      ],
      replyTo: email,
      subject: `[${issueType}] ${subject}`,
      html,
      attachments
    });

    if (result.error) {
      console.error("Resend error:", result.error);

      return json(res, 502, {
        error: "Unable to send your message right now."
      });
    }

    return json(res, 200, {
      success: true,
      message: "Your message has been sent successfully."
    });

  } catch (error) {
    console.error("Contact API error:", error);

    if (
      error?.code === "ETOOBIG" ||
      error?.httpCode === 413
    ) {
      return json(res, 400, {
        error: "Attachment must be 5 MB or smaller."
      });
    }

    return json(res, 500, {
      error: "Something went wrong while sending your message."
    });
  }
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

