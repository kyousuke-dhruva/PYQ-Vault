import { jsonResponse, methodNotAllowed } from "../_lib/http.js";
import {
  getSession,
  requirePermission,
  hashPassword,
} from "../_lib/auth.js";
import { readJson, writeJson } from "../_lib/github.js";
import { getPapers, getDepartments, mapPaper } from "../_lib/catalog.js";
import {
  ensurePath,
  listChildren,
  moveFile,
  rootId,
  uploadPdf,
  viewUrl,
} from "../_lib/drive.js";
import { buildFilename } from "../_lib/naming.js";

function jsonError(message, status = 400) {
  return jsonResponse({ error: message }, status);
}

function query(request, key) {
  return new URL(request.url).searchParams.get(key) || "";
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

async function audit(env, actor, action, target, status = "success", metadata = {}) {
  const logs = await readJson("data/audit-log.json", [], env);
  logs.unshift({
    id: crypto.randomUUID(),
    actor: actor.email,
    action,
    target,
    status,
    metadata,
    created_at: new Date().toISOString(),
  });
  await writeJson("data/audit-log.json", logs.slice(0, 500), `Audit: ${action}`, env);
}

async function countPdfFiles(parentId, env) {
  const children = await listChildren(parentId, env);
  let count = 0;
  for (const item of children) {
    if (item.mimeType === "application/pdf") count += 1;
    else if (item.mimeType === "application/vnd.google-apps.folder") {
      count += await countPdfFiles(item.id, env);
    }
  }
  return count;
}

async function getDriveDepartmentCounts(departmentNames, env) {
  const counts = Object.fromEntries(departmentNames.map((name) => [name, 0]));
  const rootChildren = await listChildren(rootId(env), env);
  const levels = rootChildren.filter(
    (item) => item.mimeType === "application/vnd.google-apps.folder" &&
      (item.name === "UG" || item.name === "PG"),
  );

  for (const level of levels) {
    const folders = await listChildren(level.id, env);
    for (const folder of folders) {
      if (folder.mimeType !== "application/vnd.google-apps.folder") continue;
      if (!Object.prototype.hasOwnProperty.call(counts, folder.name)) continue;
      counts[folder.name] += await countPdfFiles(folder.id, env);
    }
  }
  return counts;
}

async function getDriveTree(parentId, env, department = null) {
  const items = await listChildren(parentId, env);
  const result = [];
  for (const item of items) {
    if (item.mimeType === "application/vnd.google-apps.folder") {
      const nextDepartment = department || item.name;
      const children = await getDriveTree(item.id, env, nextDepartment);
      result.push({ ...item, _department: nextDepartment, _children: children });
      result.push(...children);
    } else {
      result.push({ ...item, _department: department });
    }
  }
  return result;
}

function getActor(request, env, permission) {
  return requirePermission(request, env, permission);
}

async function uploadAdminPaper(request, env, actor) {
  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) {
    return jsonError("Please select a PDF file.");
  }
  if (file.size > 3 * 1024 * 1024) {
    return jsonError("PDF must be 3 MB or smaller.");
  }

  const value = (key) => {
    const item = form.get(key);
    return typeof item === "string" ? item.trim() : "";
  };

  const level = value("level");
  if (!["UG", "PG"].includes(level)) return jsonError("Invalid level.");

  const year = value("year");
  if (!/^\d{4}$/.test(year)) return jsonError("Year must be exactly 4 digits, e.g. 2023.");

  const departmentValue = value("department");
  const isVac = departmentValue === "VAC";
  let department;

  if (isVac) {
    department = { id: "vac", code: "VAC", name: "VAC" };
  } else {
    const departments = await getDepartments(env);
    department = departments.find((item) => item.name === departmentValue);
    if (!department) return jsonError("Invalid department.");
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (new TextDecoder().decode(bytes.subarray(0, 5)) !== "%PDF-") {
    return jsonError("The uploaded file is not a valid PDF.");
  }

  const filename = buildFilename({
    department,
    subject: value("subject"),
    semester: value("semester"),
    year,
    paperType: value("paperType"),
    course: value("course"),
    level,
  });

  const drivePath = isVac
    ? ["VAC", level, value("course"), value("subject"), `Semester ${value("semester")}`, year, value("paperType")]
    : [level, department.name, `Semester ${value("semester")}`, year, value("paperType")];

  const folder = await ensurePath(rootId(env), drivePath, env);
  const existingFiles = await listChildren(folder, env);
  if (existingFiles.some((item) => item.name === filename && item.mimeType === "application/pdf")) {
    return jsonError("A paper with the same filename already exists.", 409);
  }

  const drive = await uploadPdf(bytes, filename, folder, env);
  const item = {
    id: crypto.randomUUID(),
    title: value("title"),
    subject: value("subject"),
    course: value("course"),
    level,
    semester: Number(value("semester")),
    year: Number(year),
    paper_type: value("paperType"),
    paperType: value("paperType"),
    department_code: department.code,
    department_name: department.name,
    department: department.name,
    status: "approved",
    filename,
    drive_file_id: drive.id,
    drive_url: drive.webViewLink || viewUrl(drive.id),
    created_by: actor.id,
    created_at: new Date().toISOString(),
  };

  const papers = await readJson("data/papers.json", [], env);
  papers.push(item);
  await writeJson("data/papers.json", papers, `Publish paper ${item.id}`, env);
  await audit(env, actor, "upload_paper", item.title || item.filename, "success", {
    paper_id: item.id, filename, department: department.name,
    department_code: department.code, is_vac: isVac, drive_file_id: drive.id,
  });

  return jsonResponse({
    message: "Paper uploaded and published successfully.",
    paper: item,
    driveUrl: drive.webViewLink || viewUrl(drive.id),
  });
}

async function reviewSubmission(request, env, actor) {
  const body = await readBody(request);
  if (!body) return jsonError("A valid JSON body is required.");
  const submissions = await readJson("data/submissions.json", [], env);
  const item = submissions.find((submission) => submission.id === body.id);
  if (!item) return jsonError("Submission not found.", 404);
  if (item.status !== "pending") return jsonError("Submission has already been reviewed.");

  if (body.action === "reject") {
    const rejectedFolder = await ensurePath(rootId(env), ["Rejected Submissions"], env);
    await moveFile(item.drive_file_id, rejectedFolder, item.pending_folder_id, env);
    item.status = "rejected";
    item.rejection_reason = String(body.rejection_reason || "").trim();
    item.reviewed_by = actor.id;
    item.reviewed_at = new Date().toISOString();
    item.updated_at = item.reviewed_at;
    item.rejected_folder_id = rejectedFolder;
    await writeJson("data/submissions.json", submissions, `Reject contribution ${item.id}`, env);
    await audit(env, actor, "reject_submission", item.subject || item.title);
    return jsonResponse({ message: "Submission rejected and moved to Rejected Submissions." });
  }

  if (body.action !== "approve") return jsonError("Unknown review action.");

  const folder = await ensurePath(rootId(env), [
    item.level, item.department_name, `Semester ${item.semester}`,
    String(item.year), item.paper_type,
  ], env);
  await moveFile(item.drive_file_id, folder, item.pending_folder_id, env);

  item.status = "approved";
  item.reviewed_by = actor.id;
  item.reviewed_at = new Date().toISOString();
  item.updated_at = item.reviewed_at;
  item.drive_folder = folder;

  const papers = await getPapers(env);
  const paper = {
    id: item.id,
    title: item.title,
    subject: item.subject,
    level: item.level,
    course: item.course,
    semester: item.semester,
    year: item.year,
    paper_type: item.paper_type,
    paperType: item.paper_type,
    department_code: item.department_code,
    department_name: item.department_name,
    department: item.department_name,
    status: "approved",
    filename: item.filename,
    drive_file_id: item.drive_file_id,
    drive_url: item.drive_url,
    source_submission_id: item.id,
    created_by: actor.id,
    created_at: item.created_at,
  };

  papers.unshift(paper);
  await writeJson("data/papers.json", papers, `Approve contribution ${item.id}`, env);
  await writeJson("data/submissions.json", submissions, `Approve contribution ${item.id}`, env);
  await audit(env, actor, "approve_submission", item.title);
  return jsonResponse({ message: "Submission approved and published.", paper });
}

async function createAdmin(request, env, actor) {
  const body = await readBody(request);
  if (!body || !body.email || !body.password || !body.name) {
    return jsonError("Name, email and password are required.");
  }

  const admins = await readJson("data/admins.json", [], env);
  const email = String(body.email).trim().toLowerCase();
  if (admins.some((item) => item.email?.toLowerCase() === email)) {
    return jsonError("An administrator with that email already exists.", 409);
  }

  const { salt, hash } = hashPassword(body.password);
  const item = {
    id: crypto.randomUUID(),
    email,
    name: String(body.name).trim(),
    tier: ["reviewer", "admin", "super_admin"].includes(body.tier) ? body.tier : "reviewer",
    password_salt: salt,
    password_hash: hash,
    is_active: true,
    created_at: new Date().toISOString(),
    last_login_at: null,
  };

  admins.unshift(item);
  await writeJson("data/admins.json", admins, `Create administrator ${item.email}`, env);
  await audit(env, actor, "create_admin", item.email);
  const { password_hash, password_salt, ...safeAdmin } = item;
  return jsonResponse({ message: "Administrator created.", admin: { ...safeAdmin, role: item.tier } }, 201);
}

async function updateAdmin(request, env, actor) {
  const body = await readBody(request);
  if (!body) return jsonError("A valid JSON body is required.");
  const admins = await readJson("data/admins.json", [], env);
  const item = admins.find((admin) => admin.id === body.id);
  if (!item) return jsonError("Administrator not found.", 404);
  if (item.id === actor.id) return jsonError("You cannot modify your own administrator account.", 403);
  if (item.tier === "super_admin") return jsonError("Super Admin accounts are protected and cannot be modified.", 403);
  if (body.tier && !["reviewer", "admin"].includes(body.tier)) return jsonError("Invalid tier.");

  if (body.tier) item.tier = body.tier;
  if (body.password) {
    const { salt, hash } = hashPassword(String(body.password));
    item.password_salt = salt;
    item.password_hash = hash;
  }
  if (typeof body.is_active === "boolean") item.is_active = body.is_active;
  item.updated_at = new Date().toISOString();

  await writeJson("data/admins.json", admins, `Update administrator ${item.email}`, env);
  await audit(env, actor, body.is_active === false ? "disable_admin" : body.is_active === true ? "enable_admin" : "update_admin", item.email, "success", {
    tier: item.tier, is_active: item.is_active,
  });
  const { password_hash, password_salt, ...safeAdmin } = item;
  return jsonResponse({ admin: { ...safeAdmin, role: item.tier } });
}

async function deleteAdmin(request, env, actor) {
  const body = await readBody(request);
  if (!body) return jsonError("A valid JSON body is required.");
  const admins = await readJson("data/admins.json", [], env);
  const item = admins.find((admin) => admin.id === body.id);
  if (!item) return jsonError("Administrator not found.", 404);
  if (item.id === actor.id) return jsonError("You cannot delete your own administrator account.", 403);
  if (item.tier === "super_admin" || item.id === "bootstrap-super-admin") {
    return jsonError("Super Admin accounts cannot be deleted.", 403);
  }

  const index = admins.findIndex((admin) => admin.id === item.id);
  admins.splice(index, 1);
  await writeJson("data/admins.json", admins, `Delete administrator ${item.email}`, env);
  await audit(env, actor, "delete_admin", item.email, "success", {
    deleted_admin_id: item.id, deleted_admin_tier: item.tier,
  });
  return jsonResponse({ message: "Administrator permanently deleted." });
}

export async function onRequest({ request, env }) {
  const action = query(request, "action");
  const method = request.method;

  try {
    if (method === "GET" && action === "profile") {
      const user = getSession(request, env);
      if (!user) return jsonError("Authentication required.", 401);
      return jsonResponse({ user });
    }

    if (method === "GET") {
      const permission = action === "drive-stats" ? "view_drive_stats"
        : action === "review-queue" ? "review_submissions"
        : action === "admins" ? "manage_admins"
        : action === "audit" ? "view_audit_log"
        : "read_papers";

      const { user, response } = getActor(request, env, permission);
      if (response) return response;

      if (action === "session") return jsonResponse({ user });
      if (action === "stats") {
        const [papers, submissions, admins] = await Promise.all([
          getPapers(env), readJson("data/submissions.json", [], env),
          readJson("data/admins.json", [], env),
        ]);
        const now = new Date();
        return jsonResponse({
          totalPapers: papers.filter((paper) => (paper.status || "approved") === "approved").length,
          totalSubmissions: submissions.length,
          pendingSubmissions: submissions.filter((item) => item.status === "pending").length,
          totalAdmins: admins.filter((item) => item.is_active !== false).length,
          uploadsThisMonth: papers.filter((paper) => {
            const date = new Date(paper.created_at || 0);
            return date.getUTCMonth() === now.getUTCMonth() && date.getUTCFullYear() === now.getUTCFullYear();
          }).length,
        });
      }
      if (action === "review-queue") {
        return jsonResponse({ items: (await readJson("data/submissions.json", [], env)).filter((item) => item.status === "pending") });
      }
      if (action === "admins") {
        const admins = await readJson("data/admins.json", [], env);
        const bootstrap = env.INITIAL_ADMIN_EMAIL ? [{
          id: "bootstrap-super-admin",
          email: env.INITIAL_ADMIN_EMAIL,
          name: env.INITIAL_ADMIN_NAME || "Super Admin",
          tier: "super_admin", role: "super_admin", is_active: true, bootstrap: true,
        }] : [];
        return jsonResponse({ admins: [...bootstrap, ...admins].map((item) => ({ ...item, role: item.tier })) });
      }
      if (action === "papers") return jsonResponse({ papers: (await getPapers(env)).map(mapPaper) });
      if (action === "departments") {
        const departments = await getDepartments(env);
        const counts = await getDriveDepartmentCounts(departments.map((item) => item.name), env);
        return jsonResponse({ departments: departments.map((item) => ({ ...item, paper_count: counts[item.name] || 0 })) });
      }
      if (action === "drive-stats") {
        const files = await getDriveTree(rootId(env), env);
        const actualFiles = files.filter((item) => item.mimeType !== "application/vnd.google-apps.folder");
        const folders = files.filter((item) => item.mimeType === "application/vnd.google-apps.folder");
        const storageUsedBytes = actualFiles.reduce((total, item) => total + Number(item.size || 0), 0);
        const now = new Date();
        const uploadsThisMonth = actualFiles.filter((item) => {
          if (!item.createdTime) return false;
          const date = new Date(item.createdTime);
          return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
        }).length;
        const latestFile = [...actualFiles].sort((a, b) => new Date(b.createdTime || 0) - new Date(a.createdTime || 0))[0];
        const ignored = new Set(["Pending Submissions", "Rejected Submissions"]);
        const departmentCounts = {};
        actualFiles.forEach((item) => {
          const department = item._department || "Unknown";
          if (ignored.has(department)) return;
          departmentCounts[department] = (departmentCounts[department] || 0) + 1;
        });
        const byDepartment = Object.entries(departmentCounts)
          .map(([department, count]) => ({ department, count }))
          .sort((a, b) => b.count - a.count);
        return jsonResponse({
          totalFiles: actualFiles.length, totalFolders: folders.length,
          storageUsedBytes, uploadsThisMonth, lastUploadAt: latestFile?.createdTime || null,
          failedUploads: 0, syncStatus: "connected", byDepartment,
        });
      }
      if (action === "audit") return jsonResponse({ logs: await readJson("data/audit-log.json", [], env) });
      return jsonError("Unknown admin action.", 404);
    }

    if (method === "POST" && action === "upload") {
      const { user, response } = getActor(request, env, "publish_papers");
      if (response) return response;
      return await uploadAdminPaper(request, env, user);
    }

    if (method === "POST" && action === "review") {
      const { user, response } = getActor(request, env, "review_submissions");
      if (response) return response;
      return await reviewSubmission(request, env, user);
    }

    if (method === "POST" && action === "admin") {
      const { user, response } = getActor(request, env, "manage_admins");
      if (response) return response;
      return await createAdmin(request, env, user);
    }

    if (method === "PATCH" && action === "admin") {
      const { user, response } = getActor(request, env, "manage_admins");
      if (response) return response;
      return await updateAdmin(request, env, user);
    }

    if (method === "DELETE" && action === "admin") {
      const { user, response } = getActor(request, env, "manage_admins");
      if (response) return response;
      return await deleteAdmin(request, env, user);
    }

    return methodNotAllowed(["GET", "POST", "PATCH", "DELETE"]);
  } catch (error) {
    console.error("ADMIN API ERROR:", error);
    return jsonError("Admin request failed. Check server logs for details.", 500);
  }
}
