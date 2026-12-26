/**
 * Loads the PDF libraries only when a PDF is actually generated,
 * so they don't slow down opening the pages.
 */
export async function loadPdfTools() {
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ]);
  return { jsPDF, html2canvas };
}
