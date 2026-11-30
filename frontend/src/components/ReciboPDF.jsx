import jsPDF from 'jspdf';
import 'jspdf-autotable';
import dayjs from 'dayjs';

/**
 * Genera un PDF de recibo (venta o compra) con el logo de la granja.
 *
 * @param {Object} recibo - Objeto Recibo (tipo, numero, fecha, cliente_o_proveedor, nit, detalle, total, forma_pago, observaciones)
 * @param {Object} granja - Objeto Granja (nombre, razon_social, nit, ubicacion, telefono, email, logoFinal)
 */
export function generarReciboPDF(recibo, granja) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const margen = 15;

  // ====== LOGO (esquina superior izquierda) ======
  if (granja?.logoFinal) {
    try {
      // logoFinal es una URL (puede ser /media/... o http://...)
      doc.addImage(granja.logoFinal, 'PNG', margen, 10, 30, 30);
    } catch (e) {
      console.warn('No se pudo cargar el logo:', e);
    }
  }

  // ====== DATOS DE LA GRANJA (esquina superior derecha) ======
  doc.setFontSize(11);
  doc.setFont('helvetica', 'bold');
  doc.text(granja?.razon_social || granja?.nombre || 'AVICONTROL', pageWidth - margen, 18, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  if (granja?.nit) {
    doc.text(`NIT: ${granja.nit}`, pageWidth - margen, 24, { align: 'right' });
  }
  if (granja?.ubicacion) {
    doc.text(granja.ubicacion, pageWidth - margen, 29, { align: 'right' });
  }
  if (granja?.telefono) {
    doc.text(`Tel: ${granja.telefono}`, pageWidth - margen, 34, { align: 'right' });
  }

  // ====== TÍTULO DEL RECIBO ======
  const titulo = recibo.tipo === 'venta' ? 'RECIBO DE VENTA' : 'RECIBO DE COMPRA';
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text(titulo, pageWidth / 2, 55, { align: 'center' });

  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`N° ${recibo.numero}`, pageWidth / 2, 62, { align: 'center' });

  // ====== DATOS DEL CLIENTE / PROVEEDOR ======
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text(
    recibo.tipo === 'venta' ? 'Cliente:' : 'Proveedor:',
    margen, 75
  );
  doc.setFont('helvetica', 'normal');
  doc.text(recibo.cliente_o_proveedor, margen + 22, 75);

  if (recibo.nit) {
    doc.setFont('helvetica', 'bold');
    doc.text('NIT/CI:', margen, 81);
    doc.setFont('helvetica', 'normal');
    doc.text(recibo.nit, margen + 16, 81);
  }

  doc.setFont('helvetica', 'bold');
  doc.text('Fecha:', pageWidth - margen - 40, 75);
  doc.setFont('helvetica', 'normal');
  doc.text(dayjs(recibo.fecha).format('DD/MM/YYYY'), pageWidth - margen - 15, 75);

  // ====== TABLA DE DETALLE ======
  const filas = (recibo.detalle || []).map((d) => [
    d.producto || d.descripcion || '-',
    d.cantidad,
    `Bs. ${Number(d.precio || d.precio_unitario || 0).toFixed(2)}`,
    `Bs. ${Number(d.subtotal || (d.cantidad * (d.precio || d.precio_unitario || 0))).toFixed(2)}`,
  ]);

  doc.autoTable({
    startY: 90,
    head: [['Producto / Descripción', 'Cantidad', 'Precio Unit.', 'Subtotal']],
    body: filas,
    theme: 'grid',
    headStyles: { fillColor: [41, 128, 185], textColor: 255, fontStyle: 'bold' },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: {
      1: { halign: 'center' },
      2: { halign: 'right' },
      3: { halign: 'right' },
    },
    margin: { left: margen, right: margen },
  });

  // ====== TOTAL ======
  const finalY = doc.lastAutoTable.finalY + 8;
  doc.setFontSize(12);
  doc.setFont('helvetica', 'bold');
  doc.text(`TOTAL: Bs. ${Number(recibo.total).toFixed(2)}`, pageWidth - margen, finalY, { align: 'right' });

  // ====== FORMA DE PAGO ======
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(`Forma de pago: ${recibo.forma_pago}`, margen, finalY);

  // ====== OBSERVACIONES ======
  if (recibo.observaciones) {
    doc.setFontSize(9);
    doc.text('Observaciones:', margen, finalY + 12);
    doc.text(doc.splitTextToSize(recibo.observaciones, pageWidth - margen * 2), margen, finalY + 17);
  }

  // ====== FIRMA ======
  const firmaY = finalY + 45;
  doc.setDrawColor(120, 120, 120);
  doc.line(margen, firmaY, margen + 60, firmaY);
  doc.line(pageWidth - margen - 60, firmaY, pageWidth - margen, firmaY);
  doc.setFontSize(8);
  doc.text('Firma Autorizada', margen + 12, firmaY + 5);
  doc.text('Recibí Conforme', pageWidth - margen - 50, firmaY + 5);

  // ====== PIE ======
  doc.setFontSize(7);
  doc.setTextColor(120, 120, 120);
  doc.text(
    'Este documento es un comprobante interno y no constituye factura fiscal.',
    pageWidth / 2,
    doc.internal.pageSize.getHeight() - 10,
    { align: 'center' }
  );

  // ====== GUARDAR ======
  doc.save(`Recibo_${recibo.numero}_${dayjs(recibo.fecha).format('YYYYMMDD')}.pdf`);
}