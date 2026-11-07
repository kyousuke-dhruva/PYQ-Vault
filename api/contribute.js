import formidable from 'formidable';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';

import {json,method} from './_lib/http.js';
import {getDepartments} from './_lib/catalog.js';
import {readJson,writeJson} from './_lib/github.js';
import {ensurePath,rootId,uploadPdf,viewUrl} from './_lib/drive.js';
import {buildFilename} from './_lib/naming.js';

export const config={
  api:{
    bodyParser:false,
    sizeLimit:'4.5mb'
  }
};

function parse(req){
  return new Promise((resolve,reject)=>{
    const form=formidable({
      maxFileSize:3*1024*1024,
      maxFiles:1,
      filter:({mimetype,originalFilename})=>
        mimetype==='application/pdf' ||
        String(originalFilename||'').toLowerCase().endsWith('.pdf')
    });

    form.parse(req,(err,fields,files)=>
      err
        ? reject(err)
        : resolve({fields,files})
    );
  });
}

const one=v=>Array.isArray(v)?v[0]:v;

export default async function handler(req,res){

  if(!method(req,res,['POST'])) return;

  try{

    const {fields,files}=await parse(req);

    const file=one(files.file);

    if(!file){
      return json(res,400,{
        error:'Please select a PDF file.'
      });
    }

    const value=k=>String(
      one(fields[k])??''
    ).trim();

    const required=[
      'name',
      'email',
      'department',
      'level',
      'subject',
      'course',
      'semester',
      'year',
      'paperType'
    ];

    for(const k of required){

      if(!value(k)){
        return json(res,400,{
          error:`${k} is required.`
        });
      }

    }

    const email = value('email').trim().toLowerCase();
    const gmailPattern = /^[a-z0-9][a-z0-9.]{4,28}[a-z0-9]@gmail\.com$/;
    const username = email.split("@")[0];

    if (
      !gmailPattern.test(email) ||
      username.includes("..")
    ) {
      return json(res,400,{
        error:'Please enter a valid Gmail address.'
      });
    }

    const year=value('year');

    if(!/^\d{4}$/.test(year)){
      return json(res,400,{
        error:'Year must be exactly 4 digits, e.g. 2023.'
      });
    }

    const deps=await getDepartments();

    const dept=deps.find(
      d=>d.name===value('department')
    );

    if(!dept){
      return json(res,400,{
        error:'Invalid department.'
      });
    }

    const id=crypto.randomUUID();

    const filename=buildFilename({
      department:dept,
      subject:value('subject'),
      semester:value('semester'),
      year:value('year'),
      paperType:value('paperType')
    });

    const pendingFolder=await ensurePath(
      rootId(),
      ['Pending Submissions']
    );

    const bytes=await fs.readFile(
      file.filepath
    );

    const drive=await uploadPdf(
      bytes,
      `${id}__${filename}`,
      pendingFolder
    );

    const submissions=await readJson(
      'data/submissions.json',
      []
    );

    const item={
      id,
      status:'pending',

      submitterName:value('name'),
      submitter_email:email,

      department_id:dept.id,
      department_code:dept.code,
      department_name:dept.name,
      department:dept.name,
      level:value('level'),
      subject:value('subject'),
      course:value('course'),
      semester:Number(value('semester')),
      year:Number(year),

      paper_type:value('paperType'),
      paperType:value('paperType'),

      // Kept internally for compatibility with the
      // existing reviewer/catalog system.
      title:value('subject'),

      notes:value('notes'),

      filename,

      drive_file_id:drive.id,
      drive_url:
        drive.webViewLink ||
        viewUrl(drive.id),

      pending_folder_id:pendingFolder,

      created_at:new Date().toISOString(),
      updated_at:new Date().toISOString()
    };

    submissions.unshift(item);

    await writeJson(
      'data/submissions.json',
      submissions,
      `Add contribution ${id}`
    );

    return json(res,201,{
      message:'Submission received and queued for review.',
      submissionId:id,
      filename
    });

  }catch(e){

    return json(res,500,{
      error:e.message||'Submission failed.'
    });

  }
}



