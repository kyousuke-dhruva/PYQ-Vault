export const paperMeta = p =>
  `${p.department || "Department pending"} | ${p.level || "Level pending"} | ${p.course || "Course pending"} | Semester ${p.semester} | ${p.year} | ${p.examType || p.paperType || ""}`;

export const countSubject = (subject, papers) =>
  papers.filter(p => p.subject === subject).length;
