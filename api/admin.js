import formidable from 'formidable';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';

import { json, method, readJsonBody } from './_lib/http.js';
import {
  getSession,
  setSession,
  hasPermission,
  requirePermission,
  hashPassword
} from './_lib/auth.js';

import { getPapers, getDepartments, mapPaper } from './_lib/catalog.js';
import { readJson, writeJson } from './_lib/github.js';

import {
  ensurePath,
  listChildren,
  moveFile,
  rootId,
  uploadPdf,
  viewUrl
} from './_lib/drive.js';

import { buildFilename } from './_lib/naming.js';

async function countPdfFiles(parentId) {
  const children = await listChildren(parentId);

  let count = 0;

  for (const item of children) {
    if (item.mimeType === 'application/pdf') {
      count += 1;
      continue;
    }

    if (item.mimeType === 'application/vnd.google-apps.folder') {
      count += await countPdfFiles(item.id);
    }
  }

  return count;
}

async function getDriveDepartmentCounts(departmentNames) {
  const counts = Object.fromEntries(
    departmentNames.map(name => [name, 0])
  );

  const rootChildren = await listChildren(rootId());

  const levelFolders = rootChildren.filter(
    item =>
      item.mimeType === 'application/vnd.google-apps.folder' &&
      (item.name === 'UG' || item.name === 'PG')
  );

  for (const levelFolder of levelFolders) {
    const departmentFolders = await listChildren(levelFolder.id);

    for (const departmentFolder of departmentFolders) {
      if (
        departmentFolder.mimeType !==
        'application/vnd.google-apps.folder'
      ) {
        continue;
      }

      if (!Object.prototype.hasOwnProperty.call(
        counts,
        departmentFolder.name
      )) {
        continue;
      }

      counts[departmentFolder.name] +=
        await countPdfFiles(departmentFolder.id);
    }
  }

  return counts;
}
export const config = {
  api: {
    bodyParser: false,
    sizeLimit: '4.5mb'
  }
};

const one = v => Array.isArray(v) ? v[0] : v;

function parse(req) {
  return new Promise((resolve, reject) => {
    const form = formidable({
      maxFileSize: 3 * 1024 * 1024,
      maxFiles: 1,
      filter: ({ mimetype, originalFilename }) =>
        mimetype === 'application/pdf' ||
        String(originalFilename || '').toLowerCase().endsWith('.pdf')
    });

    form.parse(req, (err, fields, files) =>
      err
        ? reject(err)
        : resolve({ fields, files })
    );
  });
}

async function audit(
  actor,
  action,
  target,
  status = 'success',
  metadata = {}
) {
  const logs = await readJson('data/audit-log.json', []);

  logs.unshift({
    id: crypto.randomUUID(),
    actor: actor.email,
    action,
    target,
    status,
    metadata,
    created_at: new Date().toISOString()
  });

  await writeJson(
    'data/audit-log.json',
    logs.slice(0, 500),
    `Audit: ${action}`
  );
}

/*
 * Recursively scan the Google Drive folder structure.
 *
 * Example:
 *
 * PYQ Vault
 * +-- CSE
 *     +-- Semester 4
 *         +-- 2025
 *             +-- MAJOR
 *                 +-- paper.pdf
 *
 * Every folder and file is returned so Drive Stats
 * can count the complete Drive tree instead of only
 * the root folder.
 */
async function getDriveTree(parentId, department = null) {
  const items = await listChildren(parentId);
  const result = [];

  for (const item of items) {
    if (item.mimeType === 'application/vnd.google-apps.folder') {
      const nextDepartment = department || item.name;

      const children = await getDriveTree(
        item.id,
        nextDepartment
      );

      result.push({
        ...item,
        _department: nextDepartment,
        _children: children
      });

      result.push(...children);
    } else {
      result.push({
        ...item,
        _department: department
      });
    }
  }

  return result;
}

export default async function handler(req, res) {
  try {
    const url = new URL(
      req.url,
      `http://${req.headers.host || 'localhost'}`
    );

    const action = url.searchParams.get('action') || '';

    /*
     * GET
     */
    if (req.method === 'GET') {

      if (action === 'profile') {
        const user = getSession(req);

        if (!user) {
          return json(res, 401, {
            error: 'Authentication required.'
          });
        }

        return json(res, 200, { user });
      }

      const user = requirePermission(
        req,
        res,
        action === 'drive-stats'
          ? 'view_drive_stats'
          : action === 'review-queue'
            ? 'review_submissions'
            : action === 'admins'
              ? 'manage_admins'
              : action === 'audit'
                ? 'view_audit_log'
                : 'read_papers'
      );

      if (!user) return;

      /*
       * Session
       */
      if (action === 'session') {
        return json(res, 200, { user });
      }

      /*
       * Dashboard stats
       */
      if (action === 'stats') {
        const [
          papers,
          subs,
          admins
        ] = await Promise.all([
          getPapers(),
          readJson('data/submissions.json', []),
          readJson('data/admins.json', [])
        ]);

        return json(res, 200, {
          totalPapers: papers.filter(
            p => (p.status || 'approved') === 'approved'
          ).length,

          totalSubmissions: subs.length,

          pendingSubmissions: subs.filter(
            s => s.status === 'pending'
          ).length,

          totalAdmins: admins.filter(
            a => a.is_active !== false
          ).length,

          uploadsThisMonth: papers.filter(p => {
            const date = new Date(p.created_at || 0);
            const now = new Date();

            return (
              date.getUTCMonth() === now.getUTCMonth() &&
              date.getUTCFullYear() === now.getUTCFullYear()
            );
          }).length
        });
      }

      /*
       * Review queue
       */
      if (action === 'review-queue') {
        return json(res, 200, {
          items: (
            await readJson('data/submissions.json', [])
          ).filter(
            s => s.status === 'pending'
          )
        });
      }

      /*
       * Administrators
       */
      if (action === 'admins') {
        const admins = await readJson(
          'data/admins.json',
          []
        );

        const boot = process.env.INITIAL_ADMIN_EMAIL
          ? [{
              id: 'bootstrap-super-admin',
              email: process.env.INITIAL_ADMIN_EMAIL,
              name:
                process.env.INITIAL_ADMIN_NAME ||
                'Super Admin',
              tier: 'super_admin',
              role: 'super_admin',
              is_active: true,
              bootstrap: true
            }]
          : [];

        return json(res, 200, {
          admins: [...boot, ...admins].map(a => ({
            ...a,
            role: a.tier
          }))
        });
      }

      /*
       * Papers
       */
      if (action === 'papers') {
        return json(res, 200, {
          papers: (
            await getPapers()
          ).map(mapPaper)
        });
      }

      /*
 * Departments
 *
 * Paper counts are calculated from the published
 * paper catalogue instead of scanning Google Drive.
 * This keeps the department statistics consistent
 * with the public vault.
 */
if (action === 'departments') {
  const [deps, papers] = await Promise.all([
    getDepartments(),
    getPapers()
  ]);

  const counts = {};

  papers
    .filter(
      paper =>
        (paper.status || 'approved') === 'approved'
    )
    .forEach(paper => {
      const code =
        String(
          paper.department_code || ''
        )
          .trim()
          .toUpperCase();

      const name =
        String(
          paper.department ||
          paper.department_name ||
          ''
        )
          .trim()
          .toLowerCase();

      if (code) {
        counts[code] =
          (counts[code] || 0) + 1;
      }

      if (name) {
        counts[`name:${name}`] =
          (counts[`name:${name}`] || 0) + 1;
      }
    });

  return json(res, 200, {
    departments: deps.map(department => {
      const code =
        String(department.code || '')
          .trim()
          .toUpperCase();

      const name =
        String(department.name || '')
          .trim()
          .toLowerCase();

      return {
        ...department,

        paper_count:
          counts[code] ||
          counts[`name:${name}`] ||
          0
      };
    })
  });
}

      /*
       * Google Drive statistics
       *
       * IMPORTANT:
       * This recursively scans the entire PYQ Vault
       * folder instead of looking only at its direct
       * children.
       */
      if (action === 'drive-stats') {
        const files = await getDriveTree(rootId());

        const actualFiles = files.filter(
          file =>
            file.mimeType !==
            'application/vnd.google-apps.folder'
        );

        const folders = files.filter(
          file =>
            file.mimeType ===
            'application/vnd.google-apps.folder'
        );

        const storageUsedBytes =
          actualFiles.reduce(
            (total, file) =>
              total + Number(file.size || 0),
            0
          );

        const now = new Date();

        const uploadsThisMonth =
          actualFiles.filter(file => {
            if (!file.createdTime) return false;

            const date =
              new Date(file.createdTime);

            return (
              date.getMonth() === now.getMonth() &&
              date.getFullYear() === now.getFullYear()
            );
          }).length;

        const latestFile =
          [...actualFiles]
            .sort(
              (a, b) =>
                new Date(
                  b.createdTime || 0
                ) -
                new Date(
                  a.createdTime || 0
                )
            )[0];

        /*
         * Department distribution
         */
        const SYSTEM_FOLDERS = new Set([
          'Pending Submissions',
          'Rejected Submissions'
        ]);

        const departmentCounts = {};

        actualFiles.forEach(file => {
          const department =
            file._department || 'Unknown';

          if (SYSTEM_FOLDERS.has(department)) {
            return;
          }

          departmentCounts[department] =
            (departmentCounts[department] || 0) + 1;
        });

        const byDepartment =
          Object.entries(departmentCounts)
            .map(([department, count]) => ({
              department,
              count
            }))
            .sort(
              (a, b) => b.count - a.count
            );

        return json(res, 200, {
          totalFiles: actualFiles.length,

          totalFolders: folders.length,

          storageUsedBytes,

          uploadsThisMonth,

          lastUploadAt:
            latestFile?.createdTime || null,

          failedUploads: 0,

          syncStatus: 'connected',

          byDepartment
        });
      }

      return json(res, 404, {
        error: 'Unknown admin action.'
      });
    }

    /*
     * Trusted admin upload
     */
    if (
  req.method === 'POST' &&
  action === 'upload'
) {
  const user = requirePermission(req, res, 'publish_papers');

  if (!user) return;

  const { fields, files } = await parse(req);

  const file = one(files.file);

  if (!file) {
    return json(res, 400, {
      error: 'Please select a PDF file.'
    });
  }

  const value = key =>
    String(one(fields[key]) ?? '').trim();

  const level = value('level');

  if (level !== 'UG' && level !== 'PG') {
    return json(res, 400, {
      error: 'Invalid level.'
    });
  }

  const year = value('year');

  if (!/^\d{4}$/.test(year)) {
    return json(res, 400, {
      error: 'Year must be exactly 4 digits, e.g. 2023.'
    });
  }

  /*
   * VAC is a separate upload category.
   * It is intentionally NOT added to the normal
   * university department list.
   */
  const departmentValue = value('department');

  const isVac = departmentValue === 'VAC';

  let dept;

  if (isVac) {
    dept = {
      id: 'vac',
      code: 'VAC',
      name: 'VAC'
    };
  } else {
    const deps = await getDepartments();

    dept = deps.find(
      d => d.name === departmentValue
    );

    if (!dept) {
      return json(res, 400, {
        error: 'Invalid department.'
      });
    }
  }

  const filename = buildFilename({
    department: dept,
    subject: value('subject'),
    semester: value('semester'),
    year,
    paperType: value('paperType'),
    course: value('course'),
    level
  });

  /*
   * Normal department structure:
   *
   * PYQ Vault/
   * └── UG/
   *     └── Physics/
   *         └── Semester 1/
   *             └── 2024/
   *                 └── MAJOR/
   *
   * VAC structure:
   *
   * PYQ Vault/
   * └── VAC/
   *     └── UG/
   *         └── BSc/
   *             └── VAC1101/
   *                 └── Semester 1/
   *                     └── 2024/
   *                         └── VAC/
   */

  const drivePath = isVac
    ? [
        'VAC',
        level,
        value('course'),
        value('subject'),
        `Semester ${value('semester')}`,
        year,
        value('paperType')
      ]
    : [
        level,
        dept.name,
        `Semester ${value('semester')}`,
        year,
        value('paperType')
      ];

  const folder = await ensurePath(
    rootId(),
    drivePath
  );

  const existingFiles = await listChildren(folder);

  const duplicate = existingFiles.find(
    existing =>
      existing.name === filename &&
      existing.mimeType === 'application/pdf'
  );

  if (duplicate) {
    return json(res, 409, {
      error: 'A paper with the same filename already exists.'
    });
  }

  const drive = await uploadPdf(
    file.buffer,
    filename,
    folder
  );

  const item = {
    id: crypto.randomUUID(),

    title: value('title'),

    subject: value('subject'),

    course: value('course'),

    level,

    semester: Number(value('semester')),

    year: Number(year),

    paper_type: value('paperType'),

    paperType: value('paperType'),

    department_code: dept.code,

    department_name: dept.name,

    department: dept.name,

    status: 'approved',

    filename,

    drive_file_id: drive.id,

    drive_url:
      drive.webViewLink ||
      viewUrl(drive.id),

    created_by: user.id,

    created_at: new Date().toISOString()
  };

  const papers = await readJson(
    PAPERS_FILE,
    []
  );

  papers.push(item);

  await writeJson(
    PAPERS_FILE,
    papers
  );

  await appendAuditLog({
    action: 'upload_paper',
    actor: user.id,
    actor_email: user.email,
    details: {
      paper_id: item.id,
      filename,
      department: dept.name,
      department_code: dept.code,
      is_vac: isVac,
      drive_file_id: drive.id
    }
  });

  return json(res, 200, {
    message:
      'Paper uploaded and published successfully.',

    paper: item,

    driveUrl:
      drive.webViewLink ||
      viewUrl(drive.id)
  });
}

    /*
     * Review submission
     */
    if (
      req.method === 'POST' &&
      action === 'review'
    ) {
      const user =
        requirePermission(
          req,
          res,
          'review_submissions'
        );

      if (!user) return;

      const body =
        await readJsonBody(req);

      const subs =
        await readJson(
          'data/submissions.json',
          []
        );

      const item =
        subs.find(
          s => s.id === body.id
        );

      if (!item) {
        return json(res, 404, {
          error:
            'Submission not found.'
        });
      }

      if (
        item.status !== 'pending'
      ) {
        return json(res, 400, {
          error:
            'Submission has already been reviewed.'
        });
      }

      /*
       * Reject
       *
       * Keep the submission in the JSON history,
       * but move the physical PDF out of the
       * Pending Submissions folder.
       */
      if (
        body.action === 'reject'
      ) {
        const rejectedFolder =
          await ensurePath(
            rootId(),
            ['Rejected Submissions']
          );

        await moveFile(
          item.drive_file_id,
          rejectedFolder,
          item.pending_folder_id
        );

        item.status = 'rejected';

        item.rejection_reason =
          String(
            body.rejection_reason || ''
          ).trim();

        item.reviewed_by =
          user.id;

        item.reviewed_at =
          new Date().toISOString();

        item.updated_at =
          item.reviewed_at;

        item.rejected_folder_id =
          rejectedFolder;

        await writeJson(
          'data/submissions.json',
          subs,
          `Reject contribution ${item.id}`
        );

        await audit(
          user,
          'reject_submission',
          item.subject || item.title
        );

        return json(res, 200, {
          message:
            'Submission rejected and moved to Rejected Submissions.'
        });
      }

      if (
        body.action !== 'approve'
      ) {
        return json(res, 400, {
          error:
            'Unknown review action.'
        });
      }

      /*
       * Approve
       */
      const folder =
        await ensurePath(
          rootId(),
          [
            item.level,
            item.department_name,
            `Semester ${item.semester}`,
            String(item.year),
            item.paper_type
          ]
        );

      await moveFile(
        item.drive_file_id,
        folder,
        item.pending_folder_id
      );

      item.status = 'approved';

      item.reviewed_by =
        user.id;

      item.reviewed_at =
        new Date().toISOString();

      item.updated_at =
        item.reviewed_at;

      item.drive_folder =
        folder;

      const papers =
        await getPapers();

      const paper = {
        id: item.id,

        title: item.title,

        subject:
          item.subject,

        level:
          item.level,

        course:
          item.course,

        semester:
          item.semester,

        year:
          item.year,

        paper_type:
          item.paper_type,

        paperType:
          item.paper_type,

        department_code:
          item.department_code,

        department_name:
          item.department_name,

        department:
          item.department_name,

        status: 'approved',

        filename:
          item.filename,

        drive_file_id:
          item.drive_file_id,

        drive_url:
          item.drive_url,

        source_submission_id:
          item.id,

        created_by:
          user.id,

        created_at:
          item.created_at
      };

      papers.unshift(paper);

      await writeJson(
        'data/papers.json',
        papers,
        `Approve contribution ${item.id}`
      );

      await writeJson(
        'data/submissions.json',
        subs,
        `Approve contribution ${item.id}`
      );

      await audit(
        user,
        'approve_submission',
        item.title
      );

      return json(res, 200, {
        message:
          'Submission approved and published.',
        paper
      });
    }

    /*
     * Create administrator
     */
    if (
      req.method === 'POST' &&
      action === 'admin'
    ) {
      const user =
        requirePermission(
          req,
          res,
          'manage_admins'
        );

      if (!user) return;

      const body =
        await readJsonBody(req);

      if (
        !body.email ||
        !body.password ||
        !body.name
      ) {
        return json(res, 400, {
          error:
            'Name, email and password are required.'
        });
      }

      const admins =
        await readJson(
          'data/admins.json',
          []
        );

      if (
        admins.some(
          a =>
            a.email.toLowerCase() ===
            String(
              body.email
            ).toLowerCase()
        )
      ) {
        return json(res, 409, {
          error:
            'An administrator with that email already exists.'
        });
      }

      const {
        salt,
        hash
      } = hashPassword(
        body.password
      );

      const item = {
        id: crypto.randomUUID(),

        email:
          String(
            body.email
          ).trim().toLowerCase(),

        name:
          String(
            body.name
          ).trim(),

        tier:
          [
            'reviewer',
            'admin',
            'super_admin'
          ].includes(
            body.tier
          )
            ? body.tier
            : 'reviewer',

        password_salt:
          salt,

        password_hash:
          hash,

        is_active: true,

        created_at:
          new Date().toISOString(),

        last_login_at:
          null
      };

      admins.unshift(item);

      await writeJson(
        'data/admins.json',
        admins,
        `Create administrator ${item.email}`
      );

      await audit(
        user,
        'create_admin',
        item.email
      );

      return json(res, 201, {
        message:
          'Administrator created.',

        admin: {
          ...item,
          password_hash:
            undefined,
          password_salt:
            undefined,
          role:
            item.tier
        }
      });
    }

    /*
    /*
     * Update administrator
     */
    if (
      req.method === 'PATCH' &&
      action === 'admin'
    ) {
      const user =
        requirePermission(
          req,
          res,
          'manage_admins'
        );

      if (!user) return;

      const body =
        await readJsonBody(req);

      const admins =
        await readJson(
          'data/admins.json',
          []
        );

      const item =
        admins.find(
          a => a.id === body.id
        );

      if (!item) {
        return json(res, 404, {
          error:
            'Administrator not found.'
        });
      }

      /*
       * You cannot modify your own administrator
       * account through account management.
       */
      if (item.id === user.id) {
        return json(res, 403, {
          error:
            'You cannot modify your own administrator account.'
        });
      }

      /*
       * Super Admin accounts are permanently protected.
       * Nobody can modify, disable, or delete them.
       */
      if (item.tier === 'super_admin') {
        return json(res, 403, {
          error:
            'Super Admin accounts are protected and cannot be modified.'
        });
      }

      /*
       * Only Admin and Reviewer are assignable here.
       * Super Admin cannot be created through this update route.
       */
      if (
        body.tier &&
        ![
          'reviewer',
          'admin'
        ].includes(
          body.tier
        )
      ) {
        return json(res, 400, {
          error:
            'Invalid tier.'
        });
      }

      if (body.tier) {
        item.tier =
          body.tier;
      }

      if (body.password) {
        const { salt, hash } =
          hashPassword(
            String(body.password)
          );

        item.password_salt = salt;
        item.password_hash = hash;
      }

      /*
       * Super Admin can enable or disable
       * Admin and Reviewer accounts.
       */
      if (typeof body.is_active === 'boolean') {
        item.is_active =
          body.is_active;
      }

      item.updated_at =
        new Date().toISOString();

      await writeJson(
        'data/admins.json',
        admins,
        `Update administrator ${item.email}`
      );

      await audit(
        user,
        body.is_active === false
          ? 'disable_admin'
          : body.is_active === true
            ? 'enable_admin'
            : 'update_admin',
        item.email,
        'success',
        {
          tier: item.tier,
          is_active: item.is_active
        }
      );

      return json(res, 200, {
        admin: {
          ...item,
          password_hash:
            undefined,
          password_salt:
            undefined,
          role:
            item.tier
        }
      });
    }

    /*
     * Delete administrator
     */
    if (
      req.method === 'DELETE' &&
      action === 'admin'
    ) {
      const user =
        requirePermission(
          req,
          res,
          'manage_admins'
        );

      if (!user) return;

      const body =
        await readJsonBody(req);

      const admins =
        await readJson(
          'data/admins.json',
          []
        );

      const item =
        admins.find(
          a => a.id === body.id
        );

      if (!item) {
        return json(res, 404, {
          error:
            'Administrator not found.'
        });
      }

      /*
       * An administrator cannot delete their own
       * account.
       */
      if (item.id === user.id) {
        return json(res, 403, {
          error:
            'You cannot delete your own administrator account.'
        });
      }

      /*
       * Super Admin accounts are permanently protected.
       * Nobody can delete a Super Admin.
       */
      if (item.tier === 'super_admin') {
        return json(res, 403, {
          error:
            'Super Admin accounts cannot be deleted.'
        });
      }

      /*
       * Keep the bootstrap Super Admin protected even
       * if its tier is ever changed accidentally.
       */
      if (item.id === 'bootstrap-super-admin') {
        return json(res, 403, {
          error:
            'The bootstrap Super Admin account cannot be deleted.'
        });
      }

      /*
       * Permanently remove the administrator.
       */
      const index =
        admins.findIndex(
          a => a.id === item.id
        );

      if (index === -1) {
        return json(res, 404, {
          error:
            'Administrator not found.'
        });
      }

      admins.splice(index, 1);

      await writeJson(
        'data/admins.json',
        admins,
        `Delete administrator ${item.email}`
      );

      await audit(
        user,
        'delete_admin',
        item.email,
        'success',
        {
          deleted_admin_id: item.id,
          deleted_admin_tier: item.tier
        }
      );

      return json(res, 200, {
        message:
          'Administrator permanently deleted.'
      });
    }

    return json(res, 404, {
      error:
        'Unknown admin action.'
    });

  } catch (e) {
    console.error('ADMIN API ERROR:', e);
    return json(res, 500, {
      error:
        e.message ||
        'Admin request failed.',
      details: String(e)
    });
  }
}







