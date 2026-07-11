/** Xuất PDF từ DOM — lazy load, hỗ trợ tiếng Việt đầy đủ */
export async function exportInvoicePdf(element, filename) {
  if (!element) throw new Error('Không tìm thấy nội dung hoá đơn');

  const [{ default: jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas'),
  ]);

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
    logging: false,
  });

  const imgData = canvas.toDataURL('image/png');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 10;
  const contentW = pageW - margin * 2;
  const imgH = (canvas.height * contentW) / canvas.width;

  let heightLeft = imgH;
  let position = margin;

  doc.addImage(imgData, 'PNG', margin, position, contentW, imgH);
  heightLeft -= pageH - margin * 2;

  while (heightLeft > 0) {
    position = heightLeft - imgH + margin;
    doc.addPage();
    doc.addImage(imgData, 'PNG', margin, position, contentW, imgH);
    heightLeft -= pageH - margin * 2;
  }

  doc.save(`${filename}.pdf`);
}
