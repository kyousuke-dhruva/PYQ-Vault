export const MAX_PDF_SIZE = 3 * 1024 * 1024;
export const MAX_PDF_SIZE_MB = 3;

export function validatePdfFile(file) {
  if (!file) return 'Please select a PDF file.';
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return 'Only PDF files are accepted.';
  }
  if (file.size > MAX_PDF_SIZE) {
    return `Please keep the PDF at or below ${MAX_PDF_SIZE_MB} MB.`;
  }
  return '';
}
