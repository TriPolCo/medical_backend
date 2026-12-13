const PDFDocument = require('pdfkit');

const COLORS = {
  white: '#ffffff',
  emerald: '#047857',
  darkEmerald: '#065f46',
  mint: '#ecfdf5',
  mintBorder: '#a7f3d0',
  slateHead: '#f1f5f9',
  border: '#cbd5e1',
  ink: '#0f172a',
  muted: '#64748b',
};

function fmtKg(val) {
  const n = Number(Number(val || 0).toFixed(1));
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function getPackKg(entry) {
  if (entry.bagWeightKg !== undefined && entry.bagWeightKg !== null) {
    return Number(entry.bagWeightKg);
  }
  const pkts = Number(entry.bags || 0);
  if (pkts > 0) {
    return Number(
      (
        (Number(entry.netWeightKg || 0) -
          Number(entry.looseKg || 0) +
          Number(entry.extraWeightKg || 0)) /
        pkts
      ).toFixed(1)
    );
  }
  return 0;
}

function formatPackLabel(packSet) {
  const vals = Array.from(packSet).filter((v) => v > 0).sort((a, b) => a - b);
  if (vals.length === 0) return '-';
  if (vals.length === 1) return `${fmtKg(vals[0])} kg`;
  if (vals.length === 2) return `${vals.map(fmtKg).join('/')}kg`;
  return 'Mixed';
}

// Merge all entries of the same Crop on a date (Mine + Owner, any pack size) into ONE row
function mergeDayRows(dayEntries) {
  const mergedMap = new Map();
  let dayPkts = 0;
  let dayExtra = 0;
  let dayQty = 0;

  for (const e of dayEntries) {
    const cropName = (e.crop?.name || 'Crop').trim();
    const packKg = getPackKg(e);
    const pkts = Number(e.bags || 0);
    const extra = Number(e.looseKg || 0);
    const qty = Number(e.netWeightKg || 0);

    dayPkts += pkts;
    dayExtra += extra;
    dayQty += qty;

    const key = cropName.toLowerCase();
    if (!mergedMap.has(key)) {
      mergedMap.set(key, {
        cropName,
        packs: new Set(),
        pkts: 0,
        extra: 0,
        qty: 0,
      });
    }
    const row = mergedMap.get(key);
    if (packKg > 0) row.packs.add(Number(fmtKg(packKg)));
    row.pkts += pkts;
    row.extra += extra;
    row.qty += qty;
  }

  return {
    rows: Array.from(mergedMap.values()).map((r) => ({
      cropName: r.cropName,
      packLabel: formatPackLabel(r.packs),
      pkts: r.pkts,
      extra: r.extra,
      qty: r.qty,
    })),
    dayPkts,
    dayExtra,
    dayQty,
  };
}

function drawBarcode(doc, centerX, topY) {
  const bars = [2, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 2, 2, 1, 3, 1, 2, 1, 2, 3, 1, 2, 1];
  const totalW = bars.reduce((a, b) => a + b * 1.5, 0) + (bars.length - 1) * 2.2;
  let x = centerX - totalW / 2;
  doc.fillColor(COLORS.ink);
  for (const b of bars) {
    const w = b * 1.5;
    doc.rect(x, topY, w, 20).fill();
    x += w + 2.2;
  }
}

function drawFooter(doc, m, pageW, pageH, leftText, pageNum, totalPages) {
  doc
    .strokeColor(COLORS.border)
    .lineWidth(0.8)
    .moveTo(m, pageH - 32)
    .lineTo(pageW - m, pageH - 32)
    .stroke();
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORS.muted)
    .text(leftText, m, pageH - 22, { lineBreak: false });
  doc
    .font('Helvetica-Bold')
    .fontSize(8.5)
    .fillColor(COLORS.muted)
    .text(`Page ${pageNum} of ${totalPages}`, m, pageH - 22, {
      width: pageW - 2 * m,
      align: 'right',
      lineBreak: false,
    });
}

function streamMonthlyReceiptPdf(res, { entries, month, year, buyerLabel, adminName }) {
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const monthLabel = `${monthNames[month - 1]} ${year}`;
  const shortYY = String(year).slice(-2);
  const mmPad = String(month).padStart(2, '0');
  const mainReceiptNo = `TH-M${mmPad}${shortYY}-001`;

  // Group entries by dateKey & compute monthly per-crop totals (1 row per crop)
  const dayMap = new Map();
  const cropTotals = new Map();
  let grandPkts = 0;
  let grandExtra = 0;
  let grandQty = 0;

  for (const e of entries) {
    const dt = new Date(e.date);
    const dateKey = dt.toISOString().slice(0, 10);
    if (!dayMap.has(dateKey)) dayMap.set(dateKey, []);
    dayMap.get(dateKey).push(e);

    const cropName = (e.crop?.name || 'Crop').trim();
    const pkts = Number(e.bags || 0);
    const extra = Number(e.looseKg || 0);
    const qty = Number(e.netWeightKg || 0);
    const packKg = getPackKg(e);

    grandPkts += pkts;
    grandExtra += extra;
    grandQty += qty;

    const cropKey = cropName.toLowerCase();
    if (!cropTotals.has(cropKey)) {
      cropTotals.set(cropKey, {
        cropName,
        packs: new Set(),
        pkts: 0,
        extra: 0,
        qty: 0,
      });
    }
    const ct = cropTotals.get(cropKey);
    if (packKg > 0) ct.packs.add(Number(fmtKg(packKg)));
    ct.pkts += pkts;
    ct.extra += extra;
    ct.qty += qty;
  }

  const activeDays = Array.from(dayMap.entries()).sort(([a], [b]) => a.localeCompare(b));
  const mergedDays = activeDays.map(([dateKey, dayEntries]) => ({
    dateKey,
    dayEntries,
    ...mergeDayRows(dayEntries),
  }));
  const totalMergedEntries = mergedDays.reduce((sum, d) => sum + d.rows.length, 0);

  const now = new Date();
  const genDate = now.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  const genTime = now.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const doc = new PDFDocument({
    size: 'A5',
    margin: 0,
    autoFirstPage: false,
    bufferPages: true,
  });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="TrioHarvest_Month_Receipt_${monthNames[month - 1]}_${year}.pdf"`
  );
  doc.pipe(res);

  const pageW = 420;
  const pageH = 595;
  const m = 22;
  const contentW = pageW - 2 * m;
  const footerNotes = [];

  const startNewPage = (footerText) => {
    doc.addPage({ size: 'A5', margin: 0 });
    doc.rect(0, 0, pageW, pageH).fill(COLORS.white);
    footerNotes.push(footerText);
  };

  // ==================== PAGE 1: BRAND COVER ====================
  startNewPage(`TrioHarvest | ${mainReceiptNo}`);
  doc.rect(0, 0, pageW, 122).fill(COLORS.emerald);

  doc
    .font('Helvetica-Bold')
    .fontSize(22)
    .fillColor(COLORS.white)
    .text('TRIOHARVEST', 0, 28, { width: pageW, align: 'center' });
  doc
    .font('Helvetica')
    .fontSize(11)
    .fillColor(COLORS.mint)
    .text('A TriPol Group Company', 0, 56, { width: pageW, align: 'center' });
  doc
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .fillColor(COLORS.white)
    .text('We Grow. We Harvest. We Deliver Fresh.', 0, 74, { width: pageW, align: 'center' });
  doc
    .font('Helvetica')
    .fontSize(9.5)
    .fillColor(COLORS.mint)
    .text('Contact: 7894048878', 0, 92, { width: pageW, align: 'center' });

  doc.rect(m, 144, contentW, 44).fillAndStroke(COLORS.mint, COLORS.mintBorder);
  doc
    .font('Helvetica-Bold')
    .fontSize(11)
    .fillColor(COLORS.darkEmerald)
    .text('BILL TYPE: MONTHLY QUANTITY STATEMENT', m, 154, { width: contentW, align: 'center' });
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(COLORS.emerald)
    .text('MONTH RECEIPT (DATE-WISE DISPATCH BOOK)', m, 170, { width: contentW, align: 'center' });

  let y = 206;
  doc.rect(m, y, contentW, 24).fillAndStroke(COLORS.slateHead, COLORS.border);
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(COLORS.ink)
    .text('STATEMENT DETAILS', m + 10, y + 7);
  y += 24;

  const metaRows = [
    ['Buyer / Party', buyerLabel],
    ['Billing Month', monthLabel],
    ['Monthly Receipt #', mainReceiptNo],
    ['Active Dates', `${mergedDays.length} Days`],
    ['Generated By', adminName],
    ['Generated Date & Time', `${genDate} at ${genTime}`],
  ];
  for (const [k, v] of metaRows) {
    doc.rect(m, y, contentW, 24).fillAndStroke(COLORS.white, COLORS.border);
    doc.font('Helvetica').fontSize(9).fillColor(COLORS.muted).text(k, m + 10, y + 7);
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(COLORS.ink)
      .text(v, m, y + 7, { width: contentW - 10, align: 'right' });
    y += 24;
  }

  y += 16;
  doc.rect(m, y, contentW, 64).fillAndStroke(COLORS.mint, COLORS.emerald);
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(COLORS.darkEmerald)
    .text('MONTHLY VOLUME AT A GLANCE', m, y + 10, { width: contentW, align: 'center' });
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(COLORS.ink)
    .text(
      `Active Days: ${mergedDays.length}   |   Entries: ${totalMergedEntries}   |   Packets: ${grandPkts}`,
      m,
      y + 28,
      { width: contentW, align: 'center' }
    );
  doc
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .fillColor(COLORS.darkEmerald)
    .text(
      `Grand Total Qty: ${fmtKg(grandQty)} kg   |   Extra: ${fmtKg(grandExtra)} kg`,
      m,
      y + 44,
      { width: contentW, align: 'center' }
    );

  drawBarcode(doc, pageW / 2, y + 84);

  // ==================== PAGES 2..N-1: ONE PAGE PER DATE ====================
  const colW = [24, 132, 54, 48, 52, 66];
  const drawTableRow = (
    rowY,
    cells,
    bg = COLORS.white,
    border = COLORS.border,
    bold = false,
    qtyColor = COLORS.darkEmerald
  ) => {
    doc.rect(m, rowY, contentW, 24).fillAndStroke(bg, border);
    let cx = m;
    for (let i = 0; i < cells.length; i++) {
      if (i > 0) {
        doc
          .strokeColor(border)
          .lineWidth(0.6)
          .moveTo(cx, rowY)
          .lineTo(cx, rowY + 24)
          .stroke();
      }
      const align = i >= 2 ? 'right' : 'left';
      const padL = align === 'left' ? cx + 6 : cx;
      const w = colW[i] - 6;
      doc
        .font(bold || i === 1 || i === 5 ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(9)
        .fillColor(i === 5 ? qtyColor : bold ? COLORS.darkEmerald : COLORS.ink)
        .text(cells[i], padL, rowY + 7, { width: w, align, lineBreak: false, ellipsis: true });
      cx += colW[i];
    }
  };

  const genFooterText = `Generated by ${adminName} on ${genDate} ${genTime}`;

  mergedDays.forEach(({ dateKey, dayEntries, rows, dayPkts, dayExtra, dayQty }, idx) => {
    const [yy, mm, dd] = dateKey.split('-').map(Number);
    const txnDate = new Date(Date.UTC(yy, mm - 1, dd)).toLocaleDateString('en-GB', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    });
    const dayReceiptNo = `TH-M${mmPad}${shortYY}-D${String(idx + 1).padStart(2, '0')}`;
    const dayBuyerNames =
      buyerLabel !== 'All Buyers'
        ? buyerLabel
        : Array.from(new Set(dayEntries.map((e) => e.buyer?.name || 'Direct'))).join(', ');

    const drawDayBanner = (isCont = false) => {
      startNewPage(genFooterText);
      doc
        .font('Helvetica-Bold')
        .fontSize(8.8)
        .fillColor(COLORS.emerald)
        .text('TRIOHARVEST · MONTH RECEIPT', m, 18);
      doc
        .font('Helvetica-Bold')
        .fontSize(8.8)
        .fillColor(COLORS.muted)
        .text(`DAY ${String(idx + 1).padStart(2, '0')} OF ${mergedDays.length}`, m, 18, {
          width: contentW,
          align: 'right',
        });

      doc.rect(m, 34, contentW, 34).fill(COLORS.emerald);
      doc
        .font('Helvetica-Bold')
        .fontSize(13)
        .fillColor(COLORS.white)
        .text(isCont ? `${txnDate} (cont.)` : txnDate, m + 12, 44);
      doc
        .font('Courier-Bold')
        .fontSize(9.5)
        .fillColor(COLORS.mint)
        .text(dayReceiptNo, m, 46, { width: contentW - 12, align: 'right' });

      doc.rect(m, 68, contentW, 24).fillAndStroke(COLORS.mint, COLORS.mintBorder);
      doc
        .font('Helvetica-Bold')
        .fontSize(9.2)
        .fillColor(COLORS.ink)
        .text(`Buyer: ${dayBuyerNames}`, m + 12, 75, {
          width: contentW - 95,
          lineBreak: false,
          ellipsis: true,
        });
      doc
        .font('Helvetica-Bold')
        .fontSize(9.2)
        .fillColor(COLORS.darkEmerald)
        .text(`Entries: ${rows.length}`, m, 75, { width: contentW - 12, align: 'right' });

      const headerY = 104;
      drawTableRow(
        headerY,
        ['#', 'Item', 'Pack', 'Pkts', 'Extra', 'Total (kg)'],
        COLORS.slateHead,
        COLORS.border,
        true,
        COLORS.ink
      );
      return headerY + 24;
    };

    let ty = drawDayBanner(false);

    rows.forEach((r, rIdx) => {
      if (ty > pageH - 72) {
        ty = drawDayBanner(true);
      }
      drawTableRow(ty, [
        String(rIdx + 1),
        r.cropName,
        r.packLabel,
        String(r.pkts),
        r.extra > 0 ? `${fmtKg(r.extra)} kg` : '-',
        `${fmtKg(r.qty)} kg`,
      ]);
      ty += 24;
    });

    if (ty > pageH - 68) {
      ty = drawDayBanner(true);
    }

    doc.rect(m, ty, contentW, 26).fillAndStroke(COLORS.mint, COLORS.emerald);
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(COLORS.darkEmerald)
      .text('DAY TOTAL', m + 10, ty + 8);
    doc.text(String(dayPkts), m + colW[0] + colW[1] + colW[2], ty + 8, {
      width: colW[3] - 6,
      align: 'right',
    });
    doc.text(
      dayExtra > 0 ? `${fmtKg(dayExtra)} kg` : '-',
      m + colW[0] + colW[1] + colW[2] + colW[3],
      ty + 8,
      { width: colW[4] - 6, align: 'right' }
    );
    doc.text(
      `${fmtKg(dayQty)} kg`,
      m + colW[0] + colW[1] + colW[2] + colW[3] + colW[4],
      ty + 8,
      { width: colW[5] - 6, align: 'right' }
    );
  });

  // ==================== LAST PAGE: FINAL CALCULATION PAGE ====================
  const drawSummaryHeader = (isCont = false) => {
    startNewPage(genFooterText);
    doc
      .font('Helvetica-Bold')
      .fontSize(8.8)
      .fillColor(COLORS.emerald)
      .text('TRIOHARVEST · MONTH RECEIPT', m, 18);
    doc
      .font('Helvetica-Bold')
      .fontSize(8.8)
      .fillColor(COLORS.muted)
      .text('FINAL PAGE', m, 18, { width: contentW, align: 'right' });

    doc.rect(m, 34, contentW, 34).fill(COLORS.darkEmerald);
    doc
      .font('Helvetica-Bold')
      .fontSize(12)
      .fillColor(COLORS.white)
      .text(isCont ? 'MONTHLY CALCULATION SUMMARY (cont.)' : 'MONTHLY CALCULATION SUMMARY', m + 12, 44);
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor(COLORS.mint)
      .text(monthLabel.toUpperCase(), m, 45, { width: contentW - 12, align: 'right' });

    doc.rect(m, 68, contentW, 24).fillAndStroke(COLORS.mint, COLORS.mintBorder);
    doc
      .font('Helvetica-Bold')
      .fontSize(9.2)
      .fillColor(COLORS.ink)
      .text(`Buyer: ${buyerLabel}`, m + 12, 75);
    doc
      .font('Helvetica')
      .fontSize(8.8)
      .fillColor(COLORS.darkEmerald)
      .text(monthLabel, m, 75, { width: contentW - 12, align: 'right' });

    const headerY = 104;
    drawTableRow(
      headerY,
      ['#', 'Crop / Vegetable', 'Pack', 'Pkts', 'Extra', 'Total (kg)'],
      COLORS.slateHead,
      COLORS.border,
      true,
      COLORS.ink
    );
    return headerY + 24;
  };

  let cy = drawSummaryHeader(false);

  let cIdx = 1;
  for (const st of cropTotals.values()) {
    if (cy > pageH - 72) {
      cy = drawSummaryHeader(true);
    }
    drawTableRow(cy, [
      String(cIdx++),
      st.cropName,
      formatPackLabel(st.packs),
      String(st.pkts),
      st.extra > 0 ? `${fmtKg(st.extra)} kg` : '-',
      `${fmtKg(st.qty)} kg`,
    ]);
    cy += 24;
  }

  if (cy > pageH - 190) {
    cy = drawSummaryHeader(true);
  }

  doc.rect(m, cy, contentW, 26).fillAndStroke(COLORS.mint, COLORS.emerald);
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(COLORS.darkEmerald)
    .text('GRAND MONTH TOTAL', m + 10, cy + 8);
  doc.text(String(grandPkts), m + colW[0] + colW[1] + colW[2], cy + 8, {
    width: colW[3] - 6,
    align: 'right',
  });
  doc.text(
    grandExtra > 0 ? `${fmtKg(grandExtra)} kg` : '-',
    m + colW[0] + colW[1] + colW[2] + colW[3],
    cy + 8,
    { width: colW[4] - 6, align: 'right' }
  );
  doc.text(
    `${fmtKg(grandQty)} kg`,
    m + colW[0] + colW[1] + colW[2] + colW[3] + colW[4],
    cy + 8,
    { width: colW[5] - 6, align: 'right' }
  );

  const by = cy + 38;
  doc.rect(m, by, contentW, 98).fillAndStroke(COLORS.mint, COLORS.emerald);
  doc
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(COLORS.darkEmerald)
    .text('FINAL QUANTITY CALCULATION', m + 12, by + 10);
  doc
    .font('Helvetica')
    .fontSize(9)
    .fillColor(COLORS.ink)
    .text(`Active Days: ${mergedDays.length} Days   |   Entries: ${totalMergedEntries}`, m + 12, by + 30);
  doc.text(`Total Packets: ${grandPkts}   |   Extra Weight: ${fmtKg(grandExtra)} kg`, m + 12, by + 46);
  doc
    .strokeColor(COLORS.emerald)
    .lineWidth(0.8)
    .moveTo(m, by + 66)
    .lineTo(m + contentW, by + 66)
    .stroke();
  doc
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .fillColor(COLORS.darkEmerald)
    .text('NET TOTAL MONTHLY QUANTITY', m + 12, by + 76);
  doc
    .font('Helvetica-Bold')
    .fontSize(12)
    .text(`${fmtKg(grandQty)} kg`, m, by + 75, { width: contentW - 12, align: 'right' });

  drawBarcode(doc, pageW / 2, by + 110);

  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(range.start + i);
    drawFooter(doc, m, pageW, pageH, footerNotes[i] || genFooterText, i + 1, range.count);
  }

  doc.end();
}

module.exports = { streamMonthlyReceiptPdf };