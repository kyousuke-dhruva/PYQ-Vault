export const paperMeta=p=>`${p.department||"Department pending"} · ${p.course} · Semester ${p.semester} · ${p.year} · ${p.examType}`;
export const countSubject=(subject,papers)=>papers.filter(p=>p.subject===subject).length;
