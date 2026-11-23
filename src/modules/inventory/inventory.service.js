const prisma = require('../../config/prisma');

// Safe PDFKit loader
let PDFDocument;
try {
  PDFDocument = require('pdfkit');
} catch (e) {
  PDFDocument = null;
}

class InventoryService {
  // 1. Get all medicines with dynamic per-medicine threshold & low-stock check
  async getMedicines(query = {}) {
    const { search, category, brandId } = query;
    const where = {};

    if (search) {
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { variant: { contains: search, mode: 'insensitive' } }
      ];
    }
    if (category) where.category = { equals: category, mode: 'insensitive' };
    if (brandId) where.brandId = brandId;

    const medicines = await prisma.medicine.findMany({
      where,
      include: {
        brand: true,
        batches: {
          orderBy: { createdAt: 'asc' } // Oldest batch first (FIFO)
        }
      },
      orderBy: { name: 'asc' }
    });

    return medicines.map((med) => {
      const totalStock = med.batches.reduce((sum, b) => sum + (b.currentStock || 0), 0);
      const threshold = med.minStockThreshold !== null && med.minStockThreshold !== undefined ? med.minStockThreshold : 20;
      const isLowStock = totalStock <= threshold;
      const deficit = Math.max(0, threshold - totalStock);

      return {
        ...med,
        minStockThreshold: threshold,
        totalStock,
        isLowStock,
        deficit,
        currentSellingPrice: med.batches.length > 0 ? med.batches[0].sellingPrice : 0
      };
    });
  }

  // 2. Get single medicine by ID with brand and batches
  async getMedicineById(id) {
    return await prisma.medicine.findUnique({
      where: { id },
      include: {
        brand: true,
        batches: {
          orderBy: { createdAt: 'desc' }
        }
      }
    });
  }

  // 3. Create medicine with custom minStockThreshold
  async createMedicine(data) {
    const { name, brandId, category, form, variant, description, minStockThreshold } = data;
    return await prisma.medicine.create({
      data: {
        name: name.trim(),
        brandId,
        category,
        form: form || 'Tablet',
        variant: variant || '',
        description: description || '',
        minStockThreshold: Number(minStockThreshold) > 0 ? Number(minStockThreshold) : 20
      },
      include: { brand: true }
    });
  }

  // 4. Update medicine with partial fields & threshold (Single, Clean Method)
  async updateMedicine(id, data) {
    const updateData = {};
    if (data.name) updateData.name = data.name.trim();
    if (data.brandId) updateData.brandId = data.brandId;
    if (data.category) updateData.category = data.category.trim();
    if (data.form) updateData.form = data.form.trim();
    if (data.variant !== undefined) updateData.variant = data.variant ? data.variant.trim() : null;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.minStockThreshold !== undefined) {
      updateData.minStockThreshold = Number(data.minStockThreshold) > 0 ? Number(data.minStockThreshold) : 20;
    }

    return await prisma.medicine.update({
      where: { id },
      data: updateData,
      include: { brand: true, batches: true }
    });
  }

  // 5. Delete medicine (Fixes missing method error)
  async deleteMedicine(id) {
    return await prisma.medicine.delete({
      where: { id }
    });
  }

  // 6. Restock batch
  async restockBatch(data) {
    const { medicineId, batchNumber, purchasePrice, sellingPrice, quantity, expiryDate, supplierName } = data;

    return await prisma.batch.upsert({
      where: {
        batchNumber_medicineId: { batchNumber: batchNumber.trim(), medicineId }
      },
      update: {
        currentStock: { increment: Number(quantity) },
        initialStock: { increment: Number(quantity) },
        purchasePrice: parseFloat(purchasePrice),
        sellingPrice: parseFloat(sellingPrice),
        expiryDate,
        supplierName
      },
      create: {
        medicineId,
        batchNumber: batchNumber.trim(),
        purchasePrice: parseFloat(purchasePrice),
        sellingPrice: parseFloat(sellingPrice),
        initialStock: Number(quantity),
        currentStock: Number(quantity),
        expiryDate,
        supplierName
      }
    });
  }

  // 7. Live Low Stock Deficit List based on each medicine's specific threshold
  async getLowStockMedicines() {
    const allMedicines = await prisma.medicine.findMany({
      include: {
        brand: true,
        batches: {
          orderBy: { expiryDate: 'asc' }
        }
      },
      orderBy: { name: 'asc' }
    });

    const lowStockList = [];

    for (const med of allMedicines) {
      const totalStock = med.batches.reduce((sum, b) => sum + (b.currentStock || 0), 0);
      const threshold = med.minStockThreshold !== null && med.minStockThreshold !== undefined ? med.minStockThreshold : 20;

      if (totalStock <= threshold) {
        lowStockList.push({
          ...med,
          minStockThreshold: threshold,
          totalStock,
          deficit: Math.max(0, threshold - totalStock),
          urgency: totalStock === 0 ? 'OUT_OF_STOCK' : (totalStock <= threshold * 0.5 ? 'CRITICAL' : 'LOW')
        });
      }
    }

    // Sort by largest shortage first
    return lowStockList.sort((a, b) => b.deficit - a.deficit);
  }

  // 8. Backend Stock Audit & Wholesale Re-order PDF Generation
  // Hyper-Realistic Wholesale Stock Audit & Re-Order Indent PDF with Cell Borders (GSTIN Removed)
  async exportStockPdf(res) {
    if (!PDFDocument) {
      throw new Error('PDFKit module is not installed. Please run "npm install pdfkit" in medShopBackend.');
    }

    const medicines = await this.getMedicines();
    const doc = new PDFDocument({ 
      margin: 30, 
      size: 'A4',
      bufferPages: true 
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="Maa_Sarba_Mangala_Stock_Indent_Report.pdf"');
    doc.pipe(res);

    // Page Geometry: A4 width = 595, margins = 30 -> Printable width = 535 pt
    const startX = 30;
    const tableWidth = 535;

    // Helper: Draw Header Branding (Without GSTIN)
    const drawPageHeader = () => {
      // Top Double Border Header Box
      doc.rect(startX, 25, tableWidth, 68).lineWidth(1).strokeColor('#0f172a').stroke();
      doc.rect(startX + 1.5, 26.5, tableWidth - 3, 65).lineWidth(0.5).strokeColor('#94a3b8').stroke();

      // Store Title & Registered Details
      doc.fontSize(14).font('Helvetica-Bold').fillColor('#0f172a')
         .text('MAA SARBA MANGALA MEDICAL STORE', startX, 33, { width: tableWidth, align: 'center' });

      doc.fontSize(8).font('Helvetica-Bold').fillColor('#0284c7')
         .text('CHEMISTS, DRUGGISTS & SURGICAL DISPOSABLES • RETAIL & WHOLESALE INDENT', startX, 49, { width: tableWidth, align: 'center' });

      doc.fontSize(7.5).font('Helvetica').fillColor('#475569')
         .text('AT/PO-BHIMAPUR, JARADA, GANJAM, ODISHA, PIN-761004 | Helpline: +91 98618 78307', startX, 61, { width: tableWidth, align: 'center' });

      // Cleaned: GSTIN completely removed, keeping official Drug Licenses & State Code
      doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#334155')
         .text('Drug Lic.: ODRET07150 /R, ODRET07151 /RC, ODRET07152 /RX | State: Odisha (Code 21)', startX, 73, { width: tableWidth, align: 'center' });
    };

    drawPageHeader();

    // Summary Calculations
    const totalItems = medicines.length;
    const lowStockCount = medicines.filter((m) => m.isLowStock).length;
    const outOfStockCount = medicines.filter((m) => m.totalStock === 0).length;
    const totalShortageUnits = medicines.reduce((sum, m) => sum + (m.deficit || 0), 0);

    // 4 KPI Summary Metric Boxes
    let currentY = 100;
    const boxW = (tableWidth - 15) / 4;
    const boxH = 28;

    const drawKpiBox = (x, title, value, isAlert = false) => {
      doc.rect(x, currentY, boxW, boxH).lineWidth(0.5).strokeColor(isAlert ? '#dc2626' : '#cbd5e1')
         .fillAndStroke(isAlert ? '#fef2f2' : '#f8fafc', isAlert ? '#f87171' : '#cbd5e1');

      doc.fontSize(6.5).font('Helvetica-Bold').fillColor(isAlert ? '#991b1b' : '#64748b')
         .text(title.toUpperCase(), x + 4, currentY + 4, { width: boxW - 8, align: 'left' });

      doc.fontSize(11).font('Helvetica-Bold').fillColor(isAlert ? '#b91c1c' : '#0f172a')
         .text(String(value), x + 4, currentY + 13, { width: boxW - 8, align: 'left' });
    };

    drawKpiBox(startX, 'Total Medicines', `${totalItems} Items`);
    drawKpiBox(startX + boxW + 5, 'Low Stock Alerts', `${lowStockCount} Items`, lowStockCount > 0);
    drawKpiBox(startX + (boxW + 5) * 2, 'Zero Stock-Out', `${outOfStockCount} Items`, outOfStockCount > 0);
    drawKpiBox(startX + (boxW + 5) * 3, 'Total Units Needed', `+${totalShortageUnits} Pcs`, totalShortageUnits > 0);

    currentY += boxH + 8;

    // Report Subtitle Bar
    doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#0f766e')
       .text('WHOLESALE STOCK AUDIT & RE-ORDER PURCHASE INDENT SHEET', startX, currentY);
    doc.fontSize(7).font('Helvetica').fillColor('#64748b')
       .text(`Generated: ${new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}`, startX, currentY, { width: tableWidth, align: 'right' });

    currentY += 14;

    // Table Column Definitions with exact widths totaling 535 pt
    const colWidths = [
      { name: '#', w: 22, align: 'center' },
      { name: 'Medicine Name & Dosage', w: 155, align: 'left' },
      { name: 'Company / Brand', w: 95, align: 'left' },
      { name: 'Form', w: 53, align: 'left' },
      { name: 'Cur. Stock', w: 45, align: 'right' },
      { name: 'Min Limit', w: 45, align: 'right' },
      { name: 'Shortage', w: 45, align: 'right' },
      { name: 'Procurement Status', w: 75, align: 'center' }
    ];

    // Function to render crisp table header row with borders
    const drawTableHeader = (y) => {
      let xOffset = startX;
      colWidths.forEach((col) => {
        doc.rect(xOffset, y, col.w, 18).lineWidth(0.5).strokeColor('#1e293b').fillAndStroke('#0f172a', '#1e293b');
        doc.fontSize(7).font('Helvetica-Bold').fillColor('#ffffff')
           .text(col.name, xOffset + 2, y + 5, { width: col.w - 4, align: col.align });
        xOffset += col.w;
      });
    };

    drawTableHeader(currentY);
    currentY += 18;

    const rowH = 17;

    // Render Data Rows with Full Vertical and Horizontal Borders
    medicines.forEach((med, idx) => {
      // Page break check (leaves comfortable room for bottom certifications)
      if (currentY > 730) {
        doc.addPage();
        drawPageHeader();
        currentY = 105;
        drawTableHeader(currentY);
        currentY += 18;
      }

      const isAlert = med.isLowStock;
      const isZero = med.totalStock === 0;

      const bgColor = isAlert ? '#fef2f2' : (idx % 2 === 0 ? '#ffffff' : '#f8fafc');
      const borderColor = isAlert ? '#fca5a5' : '#e2e8f0';

      const statusText = isZero ? 'OUT OF STOCK' : (isAlert ? 'RE-ORDER' : 'OK / SAFE');
      const rowData = [
        `${idx + 1}`,
        `${med.name} ${med.variant || ''}`.trim(),
        med.brand?.name || 'Generic',
        med.form || 'Tablet',
        `${med.totalStock}`,
        `${med.minStockThreshold}`,
        isAlert ? `+${med.deficit}` : '0',
        statusText
      ];

      let xOffset = startX;
      colWidths.forEach((col, cIdx) => {
        // Draw complete cell rectangle with border
        doc.rect(xOffset, currentY, col.w, rowH).lineWidth(0.5).strokeColor(borderColor).fillAndStroke(bgColor, borderColor);

        // Styling based on column
        if (cIdx === 6 && isAlert) {
          doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#b91c1c'); // Shortage in bold red
        } else if (cIdx === 7 && isAlert) {
          doc.font('Helvetica-Bold').fontSize(6.5).fillColor(isZero ? '#991b1b' : '#b45309'); // Status badge
        } else if (cIdx === 1) {
          doc.font('Helvetica-Bold').fontSize(7).fillColor('#0f172a');
        } else {
          doc.font('Helvetica').fontSize(7).fillColor('#334155');
        }

        doc.text(rowData[cIdx], xOffset + 3, currentY + 5, { width: col.w - 6, align: col.align, ellipsis: true });
        xOffset += col.w;
      });

      currentY += rowH;
    });

    // ------------------------------------------------------------------------
    // FIXED BOTTOM FOOTER SECTION (Clean placement with no overflow)
    // ------------------------------------------------------------------------
    if (currentY > 670) {
      doc.addPage();
      drawPageHeader();
      currentY = 110;
    } else {
      currentY += 10;
    }

    // 1. Distributor Supply Notice Banner
    doc.rect(startX, currentY, tableWidth, 22).lineWidth(0.5).strokeColor('#cbd5e1').fillAndStroke('#f1f5f9', '#cbd5e1');
    doc.fontSize(6.8).font('Helvetica-Bold').fillColor('#0f766e')
       .text('★ WHOLESALE DISTRIBUTOR NOTE:', startX + 6, currentY + 4, { continued: true });
    doc.font('Helvetica').fillColor('#334155')
       .text(' Please prioritize and supply highlighted red deficit medicines immediately to prevent counter stock-out.');
    doc.fontSize(6).font('Helvetica').fillColor('#64748b')
       .text('Rates charged should be as per standard wholesale trade discounts with valid cash memo / purchase bill.', startX + 6, currentY + 13);

    currentY += 30;

    // 2. Official Store Stamp & Computer Generated Certification Boxes
    const bottomBoxY = currentY;

    // Left: Official Seal Box
    doc.rect(startX, bottomBoxY, 110, 48).lineWidth(0.5).strokeColor('#94a3b8').stroke();
    doc.fontSize(6.5).font('Helvetica-Bold').fillColor('#94a3b8')
       .text('PHARMACY STORE SEAL', startX, bottomBoxY + 18, { width: 110, align: 'center' });
    doc.fontSize(5.5).font('Helvetica')
       .text('(Official Retail Stamp)', startX, bottomBoxY + 28, { width: 110, align: 'center' });

    // Right: Computer Generated Document Certification (No Signature Required)
    const rightBoxW = 210;
    const rightBoxX = startX + tableWidth - rightBoxW;

    doc.rect(rightBoxX, bottomBoxY, rightBoxW, 48).lineWidth(0.5).strokeColor('#cbd5e1').fillAndStroke('#f8fafc', '#cbd5e1');
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#0f172a')
       .text('COMPUTER GENERATED INDENT', rightBoxX, bottomBoxY + 8, { width: rightBoxW, align: 'center' });
    doc.fontSize(6.5).font('Helvetica-Bold').fillColor('#059669')
       .text('NO PHYSICAL SIGNATURE REQUIRED', rightBoxX, bottomBoxY + 18, { width: rightBoxW, align: 'center' });
    doc.fontSize(6).font('Helvetica').fillColor('#64748b')
       .text('Maa Sarba Mangala Medical Store • Jarada, Ganjam', rightBoxX, bottomBoxY + 28, { width: rightBoxW, align: 'center' });
    doc.fontSize(5.5).font('Helvetica-Oblique').fillColor('#94a3b8')
       .text('Verified through MediCyan Central Pharmacy ERP', rightBoxX, bottomBoxY + 37, { width: rightBoxW, align: 'center' });

    // Page Numbers on all pages
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.fontSize(6.5).font('Helvetica').fillColor('#94a3b8')
         .text(`Page ${i + 1} of ${range.count}`, startX, 810, { width: tableWidth, align: 'center' });
    }

    doc.end();
  }
}

module.exports = new InventoryService();