import { jsonResponse, methodNotAllowed } from "../_lib/http.js";
import { getDepartments } from "../_lib/catalog.js";
import { readJson, writeJson } from "../_lib/github.js";
import { ensurePath, rootId, uploadPdf, viewUrl } from "../_lib/drive.js";
import { buildFilename } from "../_lib/naming.js";

const MAX_PDF_SIZE = 3 * 1024 * 1024;

function field(form, name) {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return methodNotAllowed(["POST"]);

  try {
    const form = await request.formData();
    const file = form.get("file");

    if (!(file instanceof File) || file.size === 0) {
      return jsonResponse({ error: "Please select a PDF file." }, 400);
    }
    if (file.size > MAX_PDF_SIZE) {
      return jsonResponse({ error: "PDF must be 3 MB or smaller." }, 400);
    }

    const required = [
      "name", "email", "department", "level", "subject",
      "course", "semester", "year", "paperType",
    ];
    const values = Object.fromEntries(required.map((key) => [key, field(form, key)]));

    for (const key of required) {
      if (!values[key]) {
        return jsonResponse({ error: `${key} is required.` }, 400);
      }
    }

    const email = values.email.toLowerCase();
    const gmailPattern = /^[a-z0-9][a-z0-9.]{4,28}[a-z0-9]@gmail\.com$/;
    if (!gmailPattern.test(email) || email.split("@")[0].includes("..")) {
      return jsonResponse({ error: "Please enter a valid Gmail address." }, 400);
    }

    if (!/^\d{4}$/.test(values.year)) {
      return jsonResponse({ error: "Year must be exactly 4 digits, e.g. 2023." }, 400);
    }

    if (!["UG", "PG"].includes(values.level)) {
      return jsonResponse({ error: "Invalid level." }, 400);
    }

    const departments = await getDepartments(env);
    const department = departments.find((item) => item.name === values.department);
    if (!department) {
      return jsonResponse({ error: "Invalid department." }, 400);
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const header = new TextDecoder().decode(bytes.subarray(0, 5));
    if (header !== "%PDF-") {
      return jsonResponse({ error: "The uploaded file is not a valid PDF." }, 400);
    }

    const id = crypto.randomUUID();
    const filename = buildFilename({
      department,
      subject: values.subject,
      semester: values.semester,
      year: values.year,
      paperType: values.paperType,
    });

    const pendingFolder = await ensurePath(
      rootId(env),
      ["Pending Submissions"],
      env,
    );

    const driveFile = await uploadPdf(bytes, `${id}__${filename}`, pendingFolder, env);
    const submissions = await readJson("data/submissions.json", [], env);

    const now = new Date().toISOString();
    const item = {
      id,
      status: "pending",
      submitterName: values.name,
      submitter_email: email,
      department_id: department.id,
      department_code: department.code,
      department_name: department.name,
      department: department.name,
      level: values.level,
      subject: values.subject,
      course: values.course,
      semester: Number(values.semester),
      year: Number(values.year),
      paper_type: values.paperType,
      paperType: values.paperType,
      title: values.subject,
      notes: field(form, "notes"),
      filename,
      drive_file_id: driveFile.id,
      drive_url: driveFile.webViewLink || viewUrl(driveFile.id),
      pending_folder_id: pendingFolder,
      created_at: now,
      updated_at: now,
    };

    submissions.unshift(item);
    await writeJson("data/submissions.json", submissions, `Add contribution ${id}`, env);

    return jsonResponse({
      message: "Submission received and queued for review.",
      submissionId: id,
      filename,
    }, 201);
  } catch (error) {
    console.error("CONTRIBUTE API ERROR:", error);
    return jsonResponse({ error: "Submission failed. Please try again." }, 500);
  }
}
