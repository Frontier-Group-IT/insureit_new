import { NextResponse } from "next/server";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { COMPLETED_CLAIM_PDF_LOGO } from "./completed-claim-pdf-logo";

export type CompletedClaimPdfData = {
  claim_no: string | null;
  insurer_claim_no: string | null;
  current_status: string | null;
  policy_service_source: string | null;
  external_policy_id: string | null;
  insurer_name: string | null;
  policy_no: string | null;
  vehicle_no: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  accident_at: string | null;
  spot_intimation_at: string | null;
  accident_location: string | null;
};
export type CompletedClaimPdfMilestone = {
  details: Record<string, unknown> | null;
};
export type CompletedClaimPdfDocument = {
  document_type: string | null;
};

type Cell = { label: string; value: unknown; key?: string };
type Section = { title: string; rows: Cell[][] };
type FormattedCell = { text: string; currency: boolean; verify: boolean };

const contactKeys = new Set(["contact_number", "contact_phone", "contact_person_name", "contact_person", "driver_phone", "surveyor_phone"]);
const datePattern = /^(?:\d{4}-\d{2}-\d{2}(?:[T ].*)?|\d{2}[-/]\d{2}[-/]\d{4})$/;
const moneyPattern = /(?:^|_)(?:amount|premium|cost)$/;
const amountFormatter = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Format only the presentation. Never repair or reinterpret a stored contact value. */
export function formatCompletedClaimPdfCell(key: string, value: unknown): FormattedCell {
  const raw = value == null ? "" : String(value).trim();
  const plain = (text: string, verify = false): FormattedCell => ({ text, currency: false, verify });
  if (!raw) return plain("Not recorded");
  if (contactKeys.has(key)) return plain(datePattern.test(raw) ? raw + " (verify)" : raw, datePattern.test(raw));
  if (typeof value === "boolean" || /^(yes|no)$/i.test(raw)) return plain(value === true || /^yes$/i.test(raw) ? "Yes" : "No");
  if (moneyPattern.test(key)) {
    const numeric = raw.replace(/^(?:INR|Rs\.?|₹)\s*/i, "");
    if (/^[+-]?\d+(?:,\d+)*(?:\.\d+)?$/.test(numeric)) {
      const amount = Number(numeric.replace(/,/g, ""));
      if (Number.isFinite(amount)) return { text: amountFormatter.format(amount), currency: true, verify: false };
    }
  }
  const iso = raw.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/);
  if (iso) {
    const [, year, month, day, hour, minute] = iso;
    const date = day + "/" + month + "/" + year;
    // Preserve the saved date and clock used by the previous claim PDF; no timezone reinterpretation.
    if (hour !== undefined && minute !== undefined && Number(hour) < 24 && Number(minute) < 60) {
      const h = Number(hour);
      return plain(date + ", " + String(h % 12 || 12).padStart(2, "0") + ":" + minute + (h < 12 ? " AM" : " PM"));
    }
    return plain(date);
  }
  if (/^\d{2}-\d{2}-\d{4}$/.test(raw)) return plain(raw.replace(/-/g, "/"));
  return plain(raw);
}

const fieldLabels: Record<string, string> = {
  driver_phone: "Driver Phone",
  contact_person_name: "Contact Person Name",
  contact_person: "Contact Person",
  contact_number: "Contact Number",
  contact_phone: "Contact Phone",
  dealership_location: "Dealership Location",
  ri_status: "RI Status",
  ri_required: "RI Required",
  ri_requested_date: "RI Requested Date",
  ri_done_date: "RI Done Date",
  do_date: "DO Date",
  do_amount: "DO Amount",
  depreciation_slip_submitted: "Depreciation Slip Submitted",
  satisfaction_voucher_submitted: "Satisfaction Voucher Submitted",
  documents_submit_date: "Documents Submit Date",
};

const fieldGroups = [
  { title: "Driver Particulars", keys: ["driver_name", "driver_phone", "driver_injured", "driver_deceased", "driver_injury_remarks"] },
  { title: "Workshop & Surveyor Details", keys: ["dealership_name", "dealership_location", "contact_person_name", "contact_person", "contact_number", "contact_phone", "surveyor_name", "surveyor_phone", "surveyor_email", "gate_in_date", "spot_survey_done_date"] },
  { title: "Assessment & Repair Details", keys: ["estimate_amount", "assessment_received", "claim_intimation_date", "approval_received_date", "ri_required", "ri_status", "ri_requested_date", "ri_done_date", "repair_complete_date", "vehicle_received", "vehicle_received_date"] },
  { title: "Billing & Settlement Details", keys: ["cashless", "bill_date", "bill_amount", "do_amount", "do_date", "documents_submit_date", "payment_received_date", "payment_received_amount", "depreciation_submitted", "depreciation_slip_submitted", "satisfaction_submitted", "satisfaction_voucher_submitted"] },
];

function cellRows(cells: Cell[]): Cell[][] {
  const rows: Cell[][] = [];
  for (let index = 0; index < cells.length; index += 2) rows.push(cells.slice(index, index + 2));
  return rows;
}

/** Build a print-oriented schedule from the same authorized data as the old renderer. */
export async function buildCompletedClaimPdf(
  claim: CompletedClaimPdfData,
  milestones: CompletedClaimPdfMilestone[],
  documents: CompletedClaimPdfDocument[],
): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle("Motor Insurance Claim Form");
  pdf.setAuthor("INSUREIT");
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const logo = await pdf.embedPng(COMPLETED_CLAIM_PDF_LOGO);
  const pageWidth = 595.28, pageHeight = 841.89, margin = 22;
  const innerWidth = pageWidth - 2 * margin;
  const labelWidth = 117; // Same x-boundaries for single-value and paired rows.
  const ink = rgb(.11, .16, .24), navy = rgb(16 / 255, 41 / 255, 79 / 255);
  const rule = rgb(.74, .78, .83), shade = rgb(.945, .957, .976), muted = rgb(.35, .40, .48);
  let lineHeight = 10, minRowHeight = 14, rowPadding = 4;
  let labelSize = 7.6, valueSize = 8.3, bandHeight = 13, sectionGap = 2;
  const bodyBottom = 45;
  const white = rgb(1, 1, 1);
  const glyphs = new Map<string, string>();

  // Standard PDF fonts support WinAnsi. Preserve supported characters (including
  // accented Latin names), normalize whitespace, and visibly mark unsupported glyphs.
  // Currency uses a drawn rupee glyph below, avoiding a new font dependency.
  const safe = (value: unknown): string => {
    const raw = String(value == null || value === "" ? "Not recorded" : value)
      .replace(/\s+/g, " ").trim();
    return Array.from(raw).map(char => {
      if (glyphs.has(char)) return glyphs.get(char)!;
      let supported = char;
      try { font.encodeText(char); bold.encodeText(char); } catch { supported = "?"; }
      glyphs.set(char, supported);
      return supported;
    }).join("") || "Not recorded";
  };

  const wrap = (raw: unknown, maxWidth: number, size: number, face: PDFFont): string[] => {
    const words = safe(raw).split(" ");
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const trial = line ? line + " " + word : word;
      if (face.widthOfTextAtSize(trial, size) <= maxWidth) { line = trial; continue; }
      if (line) { lines.push(line); line = ""; }
      let fragment = "";
      for (const char of word) {
        if (fragment && face.widthOfTextAtSize(fragment + char, size) > maxWidth) {
          lines.push(fragment);
          fragment = char;
        } else fragment += char;
      }
      line = fragment;
    }
    if (line) lines.push(line);
    return lines.length ? lines : [""];
  };

  const human = (key: string) => key.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()).replace(/\bDo\b/g, "DO").replace(/\bRi\b/g, "RI");
  const excluded = new Set(["external_policy_id", "insurance_company_id", "insurer_id", "policy_id", "claim_id", "customer_id", "account_id", "user_id", "recorded_by", "created_by", "updated_by", "spot_intimation_at", "accident_at", "incident_at", "accident_location", "location", "policy_no", "policy_number", "vehicle_no", "registration_no"]);
  const seen = new Set<string>();
  const displayEntries: Cell[] = milestones.flatMap(m => Object.entries(m.details || {}).filter(([key, value]) => {
    const lower = key.toLowerCase();
    if (excluded.has(lower) || lower.endsWith("_id") || lower.endsWith("_uuid") || value === null || value === "") return false;
    if (!["string", "number", "boolean"].includes(typeof value)) return false;
    if (seen.has(lower)) return false;
    seen.add(lower);
    return true;
  }).map(([key, value]) => ({ key: key.toLowerCase(), label: fieldLabels[key.toLowerCase()] ?? human(key), value })));

  const splitDateTime = (key: string, value: unknown) => {
    const formatted = formatCompletedClaimPdfCell(key, value).text;
    const parts = formatted.match(/^(\d{2}\/\d{2}\/\d{4}), (\d{2}:\d{2} [AP]M)$/);
    return parts ? { date: parts[1], time: parts[2] } : { date: formatted, time: "Not recorded" };
  };
  const accident = splitDateTime("accident_at", claim.accident_at);
  const spot = splitDateTime("spot_intimation_at", claim.spot_intimation_at);
  const sections: Section[] = [
    { title: "Claim & Policy Details", rows: [
      [{ label: "Claim Type", value: claim.policy_service_source === "external" || Boolean(claim.external_policy_id) ? "External" : "Internal" }, { label: "Insurer Claim No.", value: claim.insurer_claim_no }],
      [{ label: "Insurance Company", value: claim.insurer_name }],
      [{ label: "Policy Number", value: claim.policy_no }],
    ] },
    { title: "Vehicle Particulars", rows: [
      [{ label: "Registration No.", value: claim.vehicle_no }, { label: "Vehicle Make", value: claim.vehicle_make }],
      [{ label: "Vehicle Model", value: claim.vehicle_model }],
    ] },
    { title: "Accident Particulars", rows: [
      [{ label: "Accident Date", value: accident.date }, { label: "Accident Time", value: accident.time }],
      [{ label: "Spot Intimation Date", value: spot.date }, { label: "Spot Intimation Time", value: spot.time }],
      [{ label: "Accident Location", value: claim.accident_location }],
    ] },
  ];
  const groupedKeys = new Set<string>();
  for (const group of fieldGroups) {
    const entries = group.keys.flatMap(key => displayEntries.filter(cell => cell.key === key));
    for (const entry of entries) if (entry.key) groupedKeys.add(entry.key);
    if (entries.length) sections.push({ title: group.title, rows: cellRows(entries) });
  }
  // Retain every previously eligible field, even if it is not yet categorized.
  const remaining = displayEntries.filter(entry => !groupedKeys.has(entry.key ?? ""));
  if (remaining.length) sections.push({ title: "Other Recorded Particulars", rows: cellRows(remaining) });
  const documentCounts = new Map<string, number>();
  for (const doc of documents) {
    const label = doc.document_type || "Other Document";
    documentCounts.set(label, (documentCounts.get(label) || 0) + 1);
  }
  const documentOrder = ["rc copy", "insurance copy", "final workshop bill", "accident photo", "accident video", "incident voice note", "other document"];
  const rank = (name: string) => {
    const index = documentOrder.indexOf(name.toLowerCase());
    return index < 0 ? documentOrder.length : index;
  };
  const documentCells = [...documentCounts.entries()].sort(([a], [b]) => rank(a) - rank(b))
    .map(([label, count]) => ({ label, value: count + " uploaded" }));
  sections.push({ title: "Documents Submitted", rows: documentCells.length ? cellRows(documentCells) : [[{ label: "Documents", value: "No documents recorded" }]] });
  const hasVerify = displayEntries.some(cell => formatCompletedClaimPdfCell(cell.key ?? "", cell.value).verify);

  let page = pdf.addPage([pageWidth, pageHeight]);
  let y = pageHeight - margin;
  let freshBodyTop = y;
  const rightText = (text: string, right: number, baseline: number, size: number, face: PDFFont, color = navy) => {
    page.drawText(text, { x: right - face.widthOfTextAtSize(text, size), y: baseline, size, font: face, color });
  };

  const fitText = (text: string, maxWidth: number, size: number, face: PDFFont) => {
    if (face.widthOfTextAtSize(text, size) <= maxWidth) return text;
    let result = text;
    while (result.length && face.widthOfTextAtSize(result + "...", size) > maxWidth) result = result.slice(0, -1);
    return result + "...";
  };
  const controlFull = wrap(claim.claim_no, innerWidth / 2 - 8, 11, bold);
  const statusFull = wrap(claim.current_status, innerWidth / 2 - 8, 10, bold);
  // Keep anomalously long identifiers from consuming the entire header on every page.
  // The complete stored values remain available in the body when the header is shortened.
  if (controlFull.length > 2 || statusFull.length > 2) sections[0].rows.unshift([{ label: "Control No.", value: claim.claim_no }, { label: "Claim Status", value: claim.current_status }]);
  const headerLines = (lines: string[], size: number) => lines.length <= 2 ? lines : [lines[0], fitText(lines.slice(1).join(" "), innerWidth / 2 - 8, size, bold)];
  const header = () => {
    page.drawImage(logo, { x: margin - 2, y: y - 37, width: 38, height: 38 });
    page.drawText("insureit", { x: margin + 39, y: y - 18, size: 18, font: bold, color: navy });
    page.drawText("YOUR SAFETY, OUR PROMISE", { x: margin + 39, y: y - 28, size: 5.7, font: bold, color: navy });
    rightText("MOTOR INSURANCE CLAIM FORM", pageWidth - margin, y - 16, 12, bold);
    rightText("Claim particulars | Customer copy", pageWidth - margin, y - 27, 8, font, muted);
    y -= 40;
    page.drawLine({ start: { x: margin, y }, end: { x: pageWidth - margin, y }, thickness: 1.3, color: navy });
    y -= 9;
    page.drawText("CLAIM CONTROL NO.", { x: margin, y, size: 6.7, font: bold, color: muted });
    rightText("CLAIM STATUS", pageWidth - margin, y, 6.7, bold, muted);
    y -= 11;
    const controlLines = headerLines(controlFull, 11);
    const statusLines = headerLines(statusFull, 10);
    controlLines.forEach((line, index) => page.drawText(line, { x: margin, y: y - index * 12, size: 11, font: bold, color: navy }));
    statusLines.forEach((line, index) => rightText(line, pageWidth - margin, y - index * 12, 10, bold));
    y -= 5 + (Math.max(controlLines.length, statusLines.length) - 1) * 12;
  };
  header();
  freshBodyTop = y;
  const nextPage = () => {
    page = pdf.addPage([pageWidth, pageHeight]);
    y = pageHeight - margin;
    header();
  };

  const drawBand = (title: string) => {
    page.drawRectangle({ x: margin, y: y - bandHeight, width: innerWidth, height: bandHeight, color: navy });
    page.drawText(title.toUpperCase(), { x: margin + 7, y: y - (bandHeight + 8) / 2, size: 8, font: bold, color: white });
    y -= bandHeight;
  };
  const rowHeight = (lines: number) => Math.max(minRowHeight, rowPadding + lines * lineHeight);
  const prepare = (cells: Cell[]) => {
    const cellWidth = innerWidth / cells.length;
    return cells.map(cell => {
      const formatted = formatCompletedClaimPdfCell(cell.key ?? "", cell.value);
      return {
        cell,
        label: wrap(cell.label, labelWidth - 12, labelSize, bold),
        value: wrap(formatted.text, cellWidth - labelWidth - 12 - (formatted.currency ? 8 : 0), valueSize, font),
        currency: formatted.currency,
      };
    });
  };
  type Prepared = ReturnType<typeof prepare>;

  // Draw the rupee glyph as a vector so StandardFonts never try to encode U+20B9.
  const drawRupee = (x: number, baseline: number) => {
    page.drawSvgPath("M 0 0 H 7 M 0 2.1 H 7 M 1 0 C 6.2 0 6.2 4.5 1 4.5 L 0.6 4.5 L 6.2 9", {
      x, y: baseline + 7, scale: .8, borderWidth: .75, borderColor: ink,
    });
  };

  const drawRow = (pairs: Prepared, offset: number, count: number) => {
    const width = innerWidth / pairs.length;
    const height = rowHeight(count);
    const bottom = y - height;
    for (let index = 0; index < pairs.length; index++) {
      const left = margin + index * width;
      page.drawRectangle({ x: left, y: bottom, width: labelWidth, height, color: shade });
    }
    // Draw all rules after fills so the continuous grid is never obscured.
    page.drawRectangle({ x: margin, y: bottom, width: innerWidth, height, borderWidth: .45, borderColor: rule });
    for (let index = 0; index < pairs.length; index++) {
      const left = margin + index * width;
      if (index) page.drawLine({ start: { x: left, y: bottom }, end: { x: left, y }, thickness: .45, color: rule });
      page.drawLine({ start: { x: left + labelWidth, y: bottom }, end: { x: left + labelWidth, y }, thickness: .45, color: rule });
      const pair = pairs[index];
      let labels = pair.label.slice(offset, offset + count);
      const values = pair.value.slice(offset, offset + count);
      if (offset && !labels.length && values.length) labels = wrap(pair.cell.label + " (cont.)", labelWidth - 12, labelSize, bold).slice(0, count);
      const labelBaseline = y - (height - labels.length * lineHeight) / 2 - labelSize;
      const valueBaseline = y - (height - values.length * lineHeight) / 2 - valueSize;
      labels.forEach((text, line) => page.drawText(text, { x: left + 6, y: labelBaseline - line * lineHeight, size: labelSize, font: bold, color: navy }));
      values.forEach((text, line) => {
        const x = left + labelWidth + 6;
        const baseline = valueBaseline - line * lineHeight;
        if (pair.currency && offset === 0 && line === 0) drawRupee(x, baseline);
        page.drawText(text, { x: x + (pair.currency ? 8 : 0), y: baseline, size: valueSize, font, color: ink });
      });
    }
    y = bottom;
  };

  const totalLines = (pairs: Prepared) => Math.max(1, ...pairs.map(pair => Math.max(pair.label.length, pair.value.length)));
  // Measure the complete body using the same wrapping and row geometry as drawing.
  // Prefer the normal 8.3pt text. A second bounded density profile saves space
  // without making the form unreadable; oversized records retain continuation pages.
  const measuredBodyHeight = () => sections.reduce((height, section) => height +
    (section.rows.length ? sectionGap + bandHeight + section.rows.reduce(
      (sum, cells) => sum + rowHeight(totalLines(prepare(cells))), 0) : 0), 0);
  if (measuredBodyHeight() > freshBodyTop - bodyBottom) {
    lineHeight = 9.5;
    minRowHeight = 13;
    rowPadding = 3.5;
    labelSize = 7.4;
    valueSize = 8;
    bandHeight = 12;
    sectionGap = 1;
  }
  const maxFreshRow = freshBodyTop - sectionGap - bandHeight - bodyBottom;
  sections.forEach((section, index) => {
    const title = String(index + 1).padStart(2, "0") + "  " + section.title;
    const rows = section.rows.map(prepare);
    if (!rows.length) return;
    const firstHeight = rowHeight(totalLines(rows[0]));
    // Reserve the heading and the first row together; oversized rows split across pages.
    if (y - sectionGap - bandHeight - (firstHeight <= maxFreshRow ? firstHeight : minRowHeight) < bodyBottom) nextPage();
    y -= sectionGap;
    drawBand(title);
    const continuation = () => {
      nextPage();
      y -= sectionGap;
      drawBand(title + " (continued)");
    };
    rows.forEach(pairs => {
      const lines = totalLines(pairs);
      const height = rowHeight(lines);
      if (height > y - bodyBottom && height <= maxFreshRow) continuation();
      let offset = 0;
      while (offset < lines) {
        if (y - bodyBottom < minRowHeight) continuation();
        const availableLines = Math.max(1, Math.floor((y - bodyBottom - rowPadding) / lineHeight));
        const count = Math.min(lines - offset, availableLines);
        drawRow(pairs, offset, count);
        offset += count;
        if (offset < lines) continuation();
      }
    });
  });

  const generation = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date());
  const pages = pdf.getPages();
  pages.forEach((current, index) => {
    current.drawLine({ start: { x: margin, y: 41 }, end: { x: pageWidth - margin, y: 41 }, thickness: .7, color: navy });
    const footerIdentity = "INSUREIT | System-generated claim information | Control No.: " + safe(claim.claim_no);
    current.drawText(fitText(footerIdentity, innerWidth, 6.8, font), { x: margin, y: 32, size: 6.8, font, color: muted });
    if (hasVerify) current.drawText("Fields marked (verify) require checking against the original claim record.", { x: margin, y: 23, size: 6.8, font, color: muted });
    const generated = "Generated: " + generation + " IST | Amounts in INR";
    current.drawText(generated, { x: margin, y: 14, size: 6.6, font, color: muted });
    const number = "Page " + (index + 1) + " of " + pages.length;
    current.drawText(number, { x: pageWidth - margin - font.widthOfTextAtSize(number, 7), y: 14, size: 7, font, color: muted });
  });
  return pdf.save();
}

/** Shared final Claim Form renderer for authorized Customer and Operations routes.
 * Never expose this directly: each route must authorize the claim and confirm nine stages.
 */
export async function renderCompletedClaimPdf(
  claim: CompletedClaimPdfData,
  milestones: CompletedClaimPdfMilestone[],
  documents: CompletedClaimPdfDocument[],
  preview: boolean,
): Promise<NextResponse> {
  const bytes = await buildCompletedClaimPdf(claim, milestones, documents);
  return new NextResponse(new Uint8Array(bytes), { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": preview ? 'inline; filename="claim-form.pdf"' : 'attachment; filename="claim-form.pdf"',
    "Cache-Control": "private, no-store",
  } });
}
