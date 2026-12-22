import jsPDF from 'jspdf';

const SLIDE_W = 297; // 16:9 widescreen landscape (mm)
const SLIDE_H = 167;
const TOTAL_SLIDES = 10;

// Palette
const NAVY: [number, number, number] = [15, 23, 42];          // slate-900
const BLUE: [number, number, number] = [30, 58, 138];         // blue-900
const BLUE_MID: [number, number, number] = [37, 99, 235];     // blue-600
const BLUE_LIGHT: [number, number, number] = [239, 246, 255]; // blue-50
const EMERALD: [number, number, number] = [5, 122, 85];       // emerald-700
const EMERALD_BG: [number, number, number] = [236, 253, 245];
const AMBER: [number, number, number] = [180, 83, 9];         // amber-700
const AMBER_BG: [number, number, number] = [255, 251, 235];
const SLATE_700: [number, number, number] = [51, 65, 85];
const SLATE_500: [number, number, number] = [100, 116, 139];
const SLATE_200: [number, number, number] = [226, 232, 240];
const SLATE_50: [number, number, number] = [248, 250, 252];
const WHITE: [number, number, number] = [255, 255, 255];

export interface DeckOptions {
  preparedBy?: string;
  contactEmail?: string;
  contactPhone?: string;
}

function setFill(doc: jsPDF, rgb: [number, number, number]) {
  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
}
function setDraw(doc: jsPDF, rgb: [number, number, number]) {
  doc.setDrawColor(rgb[0], rgb[1], rgb[2]);
}
function setTxt(doc: jsPDF, rgb: [number, number, number]) {
  doc.setTextColor(rgb[0], rgb[1], rgb[2]);
}

function drawCard(
  doc: jsPDF,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: [number, number, number] = WHITE,
  border: [number, number, number] = SLATE_200,
  radius = 2.5
) {
  setFill(doc, fill);
  setDraw(doc, border);
  doc.setLineWidth(0.35);
  doc.roundedRect(x, y, w, h, radius, radius, 'FD');
}

function drawAccentBar(doc: jsPDF, x: number, y: number, w: number, h: number, color: [number, number, number]) {
  setFill(doc, color);
  doc.roundedRect(x, y, w, h, 0.8, 0.8, 'F');
}

function drawSlideChrome(
  doc: jsPDF,
  slideNo: number,
  sectionTag: string,
  title: string,
  subtitle: string
) {
  setFill(doc, SLATE_50);
  doc.rect(0, 0, SLIDE_W, SLIDE_H, 'F');

  setFill(doc, BLUE);
  doc.rect(0, 0, SLIDE_W, 2.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  setTxt(doc, BLUE_MID);
  doc.text(sectionTag.toUpperCase(), 14, 11.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(19);
  setTxt(doc, NAVY);
  doc.text(title, 14, 20.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  setTxt(doc, SLATE_500);
  doc.text(subtitle, 14, 26.5);

  setDraw(doc, SLATE_200);
  doc.setLineWidth(0.3);
  doc.line(14, 30.5, SLIDE_W - 14, 30.5);

  // Footer
  setDraw(doc, SLATE_200);
  doc.line(14, SLIDE_H - 10, SLIDE_W - 14, SLIDE_H - 10);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  setTxt(doc, BLUE);
  doc.text('PAYSETU COMPLIANCE', 14, SLIDE_H - 5.2);
  doc.setFont('helvetica', 'normal');
  setTxt(doc, SLATE_500);
  doc.text('Client Portal & Supervisor Portal Guide', 52, SLIDE_H - 5.2);
  doc.setFont('helvetica', 'bold');
  setTxt(doc, NAVY);
  doc.text(`Slide ${slideNo} / ${TOTAL_SLIDES}`, SLIDE_W - 14, SLIDE_H - 5.2, { align: 'right' });
}

function drawBulletList(
  doc: jsPDF,
  items: string[],
  x: number,
  startY: number,
  maxW: number,
  lineGap = 5.4,
  fontSize = 8.4,
  bulletColor: [number, number, number] = BLUE_MID,
  textColor: [number, number, number] = SLATE_700
): number {
  let y = startY;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(fontSize);
  for (const item of items) {
    setFill(doc, bulletColor);
    doc.circle(x + 1.2, y - 1.2, 0.85, 'F');
    setTxt(doc, textColor);
    const wrapped = doc.splitTextToSize(item, maxW - 5);
    doc.text(wrapped, x + 4, y);
    y += wrapped.length * (lineGap * 0.78) + lineGap * 0.28;
  }
  return y;
}

function drawRightArrow(doc: jsPDF, x1: number, y: number, x2: number, color: [number, number, number] = BLUE_MID) {
  setDraw(doc, color);
  doc.setLineWidth(0.7);
  doc.line(x1, y, x2 - 1.5, y);
  setFill(doc, color);
  doc.triangle(x2, y, x2 - 2.6, y - 1.6, x2 - 2.6, y + 1.6, 'F');
}

export function exportWorkflowPresentationPdf(opts?: DeckOptions) {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: [SLIDE_W, SLIDE_H],
  });

  const preparedBy = opts?.preparedBy?.trim() || 'PaySetu Compliance';
  const contactLine = [opts?.contactEmail, opts?.contactPhone].filter(Boolean).join('  |  ');
  const todayStr = new Date().toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 1 — COVER SLIDE (CLIENT & SUPERVISOR PORTALS ONLY)
  // ═══════════════════════════════════════════════════════════════════════════
  setFill(doc, NAVY);
  doc.rect(0, 0, SLIDE_W, SLIDE_H, 'F');

  setFill(doc, BLUE);
  doc.rect(SLIDE_W - 88, 0, 88, SLIDE_H, 'F');
  setFill(doc, [23, 37, 84]);
  doc.triangle(SLIDE_W - 88, 0, SLIDE_W - 122, SLIDE_H, SLIDE_W - 88, SLIDE_H, 'F');

  // Brand mark
  setFill(doc, WHITE);
  doc.roundedRect(20, 22, 16, 16, 2.5, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  setTxt(doc, BLUE);
  doc.text('PS', 28, 32.3, { align: 'center' });

  doc.setFontSize(10);
  setTxt(doc, [191, 219, 254]);
  doc.text('PAYSETU COMPLIANCE', 41, 29);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setTxt(doc, [148, 163, 184]);
  doc.text('CLIENT & SUPERVISOR USER PRESENTATION', 41, 34.5);

  // Main Headline
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  setTxt(doc, WHITE);
  doc.text('Client Portal &', 20, 69);
  doc.text('Supervisor Portal', 20, 83);
  doc.text('Complete Guide', 20, 97);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  setTxt(doc, [203, 213, 225]);
  const coverSub = doc.splitTextToSize(
    'Simple step-by-step workflow for managing your Principal Parties, Factories, Supervisors, Workers, Attendance, Salary, BTR, GST Invoice & State Compliance Forms.',
    162
  );
  doc.text(coverSub, 20, 109);

  drawAccentBar(doc, 20, 128, 46, 1.5, [59, 130, 246]);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.8);
  setTxt(doc, [148, 163, 184]);
  doc.text(`Prepared by: ${preparedBy}   |   Date: ${todayStr}`, 20, 138);
  if (contactLine) {
    doc.text(contactLine, 20, 144);
  }

  // Right panel highlight cards
  const coverStats = [
    { big: '2 Portals', sub: 'Client Portal & Supervisor Portal' },
    { big: '1-Click', sub: 'BTR, Slips, Sheets & GST Invoice' },
    { big: '59 Forms', sub: 'Haryana, UP, Rajasthan & Central' },
    { big: 'Live Sync', sub: 'Factory Add + Rejoin / Unrejoin' },
  ];
  coverStats.forEach((s, i) => {
    const sy = 28 + i * 30;
    setFill(doc, [23, 37, 84]);
    setDraw(doc, [59, 130, 246]);
    doc.setLineWidth(0.3);
    doc.roundedRect(SLIDE_W - 76, sy, 62, 23, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    setTxt(doc, WHITE);
    doc.text(s.big, SLIDE_W - 70, sy + 10);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setTxt(doc, [191, 219, 254]);
    doc.text(s.sub, SLIDE_W - 70, sy + 16.5);
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 2 — OVERVIEW: CLIENT PORTAL vs SUPERVISOR PORTAL
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    doc,
    2,
    'Portal Overview',
    'Two Connected Portals Designed for Your Daily Work',
    'Your office team runs payroll & compliance in the Client Portal while each site supervisor manages workers from the Supervisor Portal.'
  );

  // Left: Client Portal
  drawCard(doc, 14, 39, 130, 94, WHITE, [191, 219, 254]);
  setFill(doc, BLUE);
  doc.roundedRect(14, 39, 130, 20, 2.5, 2.5, 'F');
  doc.rect(14, 52, 130, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  setTxt(doc, WHITE);
  doc.text('Client Portal', 22, 49.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setTxt(doc, [191, 219, 254]);
  doc.text('For Company Owner / HR / Payroll / Billing Team', 22, 55.2);

  drawBulletList(
    doc,
    [
      'Create Principal Parties with unique PAN validation.',
      'Add Factories / Sites with unique Factory Code & State.',
      'Create, enable, disable or remove Factory Supervisors.',
      'View all workers added by office or supervisors in real time.',
      'Bulk Excel employee onboarding + 8 joining docs & ID Card PDF.',
      'Upload Daily (1-31) or Summary Attendance Excel / CSV.',
      'Add, rename, delete or restore ANY Earning & Deduction head.',
      'Download BTR, Slips, Wages/OT/Bonus sheets, GST Invoice & 59 forms.',
    ],
    21,
    67,
    116,
    7.8,
    8.2,
    BLUE
  );

  // Right: Supervisor Portal
  drawCard(doc, 153, 39, 130, 94, WHITE, [167, 243, 208]);
  setFill(doc, EMERALD);
  doc.roundedRect(153, 39, 130, 20, 2.5, 2.5, 'F');
  doc.rect(153, 52, 130, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  setTxt(doc, WHITE);
  doc.text('Supervisor Portal', 161, 49.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setTxt(doc, [209, 250, 229]);
  doc.text('For Factory-Floor / Site Incharge (Simple Mobile-Friendly View)', 161, 55.2);

  drawBulletList(
    doc,
    [
      'Logs in easily with assigned Email OTP (no password needed).',
      'Strictly sees ONLY his own assigned Principal Party & Factory.',
      'Cannot view other factories, billing, invoices or salary sheets.',
      'Add new workers one-by-one directly from the factory floor.',
      'Capture Name, Aadhaar, PAN, UAN, ESIC, Bank, IFSC & Wage Rate.',
      'Every worker added syncs immediately to the Client Portal.',
      'Mark worker as Unrejoined (Exit) with date & exit reason.',
      'Mark returning worker as Rejoined with full history timeline.',
    ],
    160,
    67,
    116,
    7.8,
    8.2,
    EMERALD
  );

  // Bottom strip: Login info
  drawCard(doc, 14, 139, 269, 13, BLUE_LIGHT, [191, 219, 254], 1.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  setTxt(doc, BLUE);
  doc.text('Easy & Secure Login:', 20, 147);
  doc.setFont('helvetica', 'normal');
  setTxt(doc, NAVY);
  doc.text(
    'Both Client and Supervisor sign in from the same login page using a 6-digit Email OTP or Google Sign-In. The system opens the right portal automatically.',
    56,
    147
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 3 — 6-STEP COMPLETE WORKFLOW
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    doc,
    3,
    'End-to-End Workflow',
    'Complete 6-Step Monthly Workflow: Setup to Final Filing',
    'Follow these six simple steps every month for fast, error-free payroll, banking, billing & statutory compliance.'
  );

  const row1 = [
    { num: 'STEP 01', by: 'CLIENT PORTAL', title: 'Add Principal\nParty', desc: 'Enter Principal Party name, address & unique 10-digit PAN. Duplicate PAN is blocked.', color: BLUE },
    { num: 'STEP 02', by: 'CLIENT PORTAL', title: 'Add Factory /\nSite Code', desc: 'Create factory under the party with unique Factory Code & State (HR / UP / RJ).', color: BLUE },
    { num: 'STEP 03', by: 'CLIENT PORTAL', title: 'Create Factory\nSupervisor', desc: 'Add supervisor name, mobile & email. Access is locked strictly to that factory.', color: BLUE_MID },
  ];
  const row2 = [
    { num: 'STEP 04', by: 'SUPERVISOR / CLIENT', title: 'Add Workers &\nRejoin / Exit', desc: 'Supervisor adds 1-by-1 on site (or Client uses Bulk Excel). Mark Rejoin / Unrejoin anytime.', color: EMERALD },
    { num: 'STEP 05', by: 'CLIENT PORTAL', title: 'Attendance &\nSalary Heads', desc: 'Upload 1-31 Daily or Summary attendance Excel. Add/delete Earning & Deduction heads.', color: AMBER },
    { num: 'STEP 06', by: 'CLIENT PORTAL', title: 'Download Pack\n& Invoice', desc: 'Export BTR, Slips (1-4/pg), Wages (8/pg), OT, Bonus, GST Invoice & 59 State Forms.', color: NAVY },
  ];

  row1.forEach((st, i) => {
    const bx = 14 + i * 93.5;
    drawCard(doc, bx, 41, 82, 46, WHITE, [191, 219, 254]);
    drawAccentBar(doc, bx, 41, 82, 2.5, st.color);
    setFill(doc, st.color);
    doc.roundedRect(bx + 5, 46.5, 19, 6.5, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    setTxt(doc, WHITE);
    doc.text(st.num, bx + 14.5, 50.9, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    setTxt(doc, SLATE_500);
    doc.text(st.by, bx + 77, 50.9, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    setTxt(doc, NAVY);
    doc.text(st.title, bx + 5, 61);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    setTxt(doc, SLATE_700);
    doc.text(doc.splitTextToSize(st.desc, 72), bx + 5, 73);

    if (i < 2) drawRightArrow(doc, bx + 83, 64, bx + 92.5);
  });

  // Connector line down from Step 3 to Step 4
  setDraw(doc, BLUE_MID);
  doc.setLineWidth(0.6);
  doc.line(242, 87, 242, 93);
  doc.line(242, 93, 55, 93);
  doc.line(55, 93, 55, 98);
  setFill(doc, BLUE_MID);
  doc.triangle(55, 100, 53.3, 97.3, 56.7, 97.3, 'F');

  row2.forEach((st, i) => {
    const bx = 14 + i * 93.5;
    const isFinal = i === 2;
    drawCard(doc, bx, 101, 82, 46, isFinal ? BLUE_LIGHT : WHITE, isFinal ? BLUE : SLATE_200);
    drawAccentBar(doc, bx, 101, 82, 2.5, st.color);
    setFill(doc, st.color);
    doc.roundedRect(bx + 5, 106.5, 19, 6.5, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    setTxt(doc, WHITE);
    doc.text(st.num, bx + 14.5, 110.9, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    setTxt(doc, SLATE_500);
    doc.text(st.by, bx + 77, 110.9, { align: 'right' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    setTxt(doc, NAVY);
    doc.text(st.title, bx + 5, 121);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    setTxt(doc, SLATE_700);
    doc.text(doc.splitTextToSize(st.desc, 72), bx + 5, 133);

    if (i < 2) drawRightArrow(doc, bx + 83, 124, bx + 92.5, EMERALD);
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 4 — PRINCIPAL PARTY -> FACTORY -> SUPERVISOR SETUP
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    doc,
    4,
    'Client Portal | Hierarchy Setup',
    'Principal Party -> Factory / Site -> Supervisor Structure',
    'Organize all your client contracts cleanly so workers, payroll & compliance never get mixed between factories.'
  );

  // Left: Visual Hierarchy Tree
  drawCard(doc, 14, 39, 152, 108, WHITE, SLATE_200);
  const levels = [
    { x: 24, y: 47, w: 132, color: NAVY, label: 'YOUR COMPANY (CLIENT PORTAL)', sub: 'Own Company Profile, Logo, Bank, GSTIN & CLRA Licence' },
    { x: 34, y: 69, w: 122, color: BLUE, label: '1. PRINCIPAL PARTY (Unique PAN)', sub: 'Add each principal employer with mandatory unique PAN' },
    { x: 44, y: 91, w: 112, color: BLUE_MID, label: '2. FACTORY / SITE (Unique Code + State)', sub: 'Example: AMX-P2 | Haryana / UP / Rajasthan auto-detected' },
    { x: 54, y: 113, w: 102, color: EMERALD, label: '3. FACTORY SUPERVISOR (Locked Login)', sub: '1 or more supervisors assigned per factory for daily site work' },
  ];
  levels.forEach((lv, i) => {
    setFill(doc, lv.color);
    doc.roundedRect(lv.x, lv.y, lv.w, 16, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    setTxt(doc, WHITE);
    doc.text(lv.label, lv.x + 4, lv.y + 6.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    setTxt(doc, [226, 232, 240]);
    doc.text(lv.sub, lv.x + 4, lv.y + 12);

    if (i < levels.length - 1) {
      setDraw(doc, SLATE_500);
      doc.setLineWidth(0.5);
      doc.line(lv.x + 5, lv.y + 16, lv.x + 5, levels[i + 1].y + 8);
      doc.line(lv.x + 5, levels[i + 1].y + 8, levels[i + 1].x, levels[i + 1].y + 8);
    }
  });

  // Right: Key Client Controls
  drawCard(doc, 174, 39, 109, 51, BLUE_LIGHT, [191, 219, 254]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  setTxt(doc, BLUE);
  doc.text('2-Step Workspace Selector', 180, 50);
  drawBulletList(
    doc,
    [
      'First select Principal Party by name or PAN.',
      'Then search & pick Factory by Code or Site Name.',
      'All payroll, slips, compliance & workers load strictly for that selected factory.',
    ],
    180,
    59,
    97,
    7.8,
    8.2,
    BLUE
  );

  drawCard(doc, 174, 96, 109, 51, EMERALD_BG, [167, 243, 208]);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  setTxt(doc, EMERALD);
  doc.text('Full Control Over Supervisors', 180, 107);
  drawBulletList(
    doc,
    [
      'Go to Parties & Sites -> 3. Factory Supervisors.',
      'Assign supervisor name, mobile, email & factory.',
      'Disable or Delete anytime - access stops instantly when a supervisor leaves.',
    ],
    180,
    116,
    97,
    7.8,
    8.2,
    EMERALD
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 5 — SUPERVISOR PORTAL (DEDICATED FACTORY FLOOR GUIDE)
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    doc,
    5,
    'Supervisor Portal | Field Guide',
    'How Your Factory Supervisor Uses the Portal Every Day',
    'Zero confusion: a clean, focused screen showing ONLY the assigned factory, its workers & quick action buttons.'
  );

  // 4 Simple Actions on Left Grid
  const supCards = [
    {
      num: '1',
      title: 'Factory-Locked Login',
      color: NAVY,
      desc: 'Supervisor enters registered email, gets 6-digit OTP and lands straight inside their assigned Principal Party & Factory.',
    },
    {
      num: '2',
      title: 'Add Employee (1-by-1)',
      color: BLUE,
      desc: 'Click "+ Add Employee" to fill Name, Father Name, Mobile, DOJ, Dept, Skill, Rate, Aadhaar, PAN, UAN, ESIC, Bank & IFSC.',
    },
    {
      num: '3',
      title: 'Live Sync to Client',
      color: EMERALD,
      desc: 'Every added worker appears instantly in the Client Portal Employee Master with the supervisor name automatically tagged.',
    },
    {
      num: '4',
      title: 'Rejoin / Unrejoin Action',
      color: AMBER,
      desc: 'Click "Unrejoin" to mark an exit date & reason, or "Rejoin" when the worker returns. Complete history is saved safely.',
    },
  ];

  supCards.forEach((sc, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 14 + col * 89;
    const y = 40 + row * 54;
    drawCard(doc, x, y, 83, 47, WHITE, SLATE_200);
    setFill(doc, sc.color);
    doc.roundedRect(x + 5, y + 6, 9, 9, 1.5, 1.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    setTxt(doc, WHITE);
    doc.text(sc.num, x + 9.5, y + 12.1, { align: 'center' });

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    setTxt(doc, NAVY);
    doc.text(sc.title, x + 17.5, y + 12.1);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.9);
    setTxt(doc, SLATE_700);
    doc.text(doc.splitTextToSize(sc.desc, 72), x + 5.5, y + 23.5);
  });

  // Right Side Panel: Mock Portal Summary & Rules
  drawCard(doc, 194, 40, 89, 101, WHITE, [167, 243, 208]);
  setFill(doc, EMERALD);
  doc.roundedRect(194, 40, 89, 18, 2.5, 2.5, 'F');
  doc.rect(194, 51, 89, 7, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  setTxt(doc, WHITE);
  doc.text('What Supervisor Sees', 200, 50);

  drawBulletList(
    doc,
    [
      'Assigned Principal Party & Factory banner.',
      'Live counts: Total, Active, Rejoined & Unrejoined.',
      'Search bar (Name, Code, Mobile, Dept).',
      'Status filter pills (All / Active / Exited).',
      'Added-by tag & Join/Exit History modal.',
    ],
    200,
    67,
    77,
    7.6,
    8,
    EMERALD
  );

  drawCard(doc, 200, 111, 77, 24, AMBER_BG, [253, 230, 138], 1.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.8);
  setTxt(doc, AMBER);
  doc.text('Privacy Protection (Built-in)', 204, 118.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  setTxt(doc, SLATE_700);
  doc.text(
    doc.splitTextToSize(
      'Supervisors CANNOT see salary sheets, GST invoices, BTR files, other factories or settings.',
      69
    ),
    204,
    124.5
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 6 — EMPLOYEE MASTER, DOCS & REJOIN / UNREJOIN
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    doc,
    6,
    'Client Portal | Workforce Management',
    'Employee Onboarding, Joining Docs & Rejoin / Unrejoin',
    'Manage every worker smoothly from joining to exit and re-joining with complete documents & audit trail.'
  );

  const lcCards = [
    {
      title: 'Bulk Excel Onboarding',
      color: BLUE,
      subtitle: 'Add many workers at once',
      items: [
        'Download ready-made .xlsx onboarding template',
        'Upload 100s of workers in seconds',
        'Preview & verify details before saving',
        'Supports Monthly & Daily wage rates',
        'Auto-calculates fixed gross salary',
      ],
    },
    {
      title: '1-by-1 & Site Entries',
      color: EMERALD,
      subtitle: 'Office + Supervisor sync',
      items: [
        'Complete KYC: Aadhaar, PAN, UAN & ESIC',
        'Bank Account, Bank Name & IFSC capture',
        'Department, Designation & Skill category',
        'Shows "Added by Supervisor" tag cleanly',
        'Print Employee ID Card & Offer Letter PDF',
      ],
    },
    {
      title: 'Rejoin & Unrejoin (Exit)',
      color: AMBER,
      subtitle: 'Available in both portals',
      items: [
        'Unrejoin: record Exit Date & Exit Reason',
        'Rejoin: reactivate returning worker in 1 click',
        'Clear Active / Rejoined / Unrejoined badges',
        'Full Join & Exit History timeline saved',
        'Works from Client & Supervisor portals',
      ],
    },
  ];

  lcCards.forEach((c, idx) => {
    const cx = 14 + idx * 92;
    drawCard(doc, cx, 40, 85, 86, WHITE, SLATE_200);
    drawAccentBar(doc, cx, 40, 85, 3, c.color);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    setTxt(doc, NAVY);
    doc.text(c.title, cx + 6, 52);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    setTxt(doc, SLATE_500);
    doc.text(c.subtitle, cx + 6, 57.5);
    drawBulletList(doc, c.items, cx + 6, 66.5, 73, 9.2, 8.2, c.color);
  });

  drawCard(doc, 14, 132, 269, 20, WHITE, SLATE_200);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  setTxt(doc, BLUE);
  doc.text('8 Built-in Joining & Verification Documents Tracked Per Worker:', 20, 140.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  setTxt(doc, SLATE_700);
  doc.text(
    'Aadhaar   |   PAN   |   Bank Proof   |   Photo   |   Qualification   |   Police Verification   |   Medical Fitness   |   Signed Form 11  +  ID Card PDF',
    20,
    147
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 7 — ATTENDANCE UPLOAD & CUSTOM SALARY HEADS
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    doc,
    7,
    'Client Portal | Payroll Engine',
    'Attendance Sheet Upload & Custom Salary Heads Manager',
    'Upload your attendance Excel in seconds and customize Earning & Deduction heads to match any client contract.'
  );

  // Left: Attendance upload
  drawCard(doc, 14, 40, 130, 108, WHITE, SLATE_200);
  drawAccentBar(doc, 14, 40, 130, 3, BLUE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  setTxt(doc, NAVY);
  doc.text('Excel / CSV Attendance Upload', 21, 52);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  setTxt(doc, SLATE_500);
  doc.text('Two smart formats supported automatically:', 21, 58);

  drawCard(doc, 21, 64, 116, 28, BLUE_LIGHT, [191, 219, 254], 1.8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  setTxt(doc, BLUE);
  doc.text('1. Daily Muster Roll (Days 1 to 31)', 26, 72.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setTxt(doc, SLATE_700);
  doc.text('Use P / A / WO / H / L / HD marks for each day.', 26, 79);
  doc.text('Auto-calculates Paid Days, WO, Holidays & NCP Days.', 26, 85);

  drawCard(doc, 21, 97, 116, 25, EMERALD_BG, [167, 243, 208], 1.8);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.2);
  setTxt(doc, EMERALD);
  doc.text('2. Summary Attendance Sheet', 26, 105.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setTxt(doc, SLATE_700);
  doc.text('Upload Paid Days & OT Hours directly with live preview.', 26, 112);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  setTxt(doc, BLUE);
  doc.text('+ Pre-filled Attendance Template (.xlsx) download included', 21, 134);
  doc.setFont('helvetica', 'normal');
  setTxt(doc, SLATE_500);
  doc.text('Also includes 1-click "Fill Full Attendance" & editable payroll grid.', 21, 140.5);

  // Right: Custom Salary Heads
  drawCard(doc, 153, 40, 130, 108, WHITE, SLATE_200);
  drawAccentBar(doc, 153, 40, 130, 3, EMERALD);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12.5);
  setTxt(doc, NAVY);
  doc.text('Custom Salary Heads Manager', 160, 52);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.2);
  setTxt(doc, SLATE_500);
  doc.text('Add, rename, delete or restore ANY Earning or Deduction:', 160, 58);

  drawCard(doc, 160, 64, 56, 46, SLATE_50, SLATE_200, 1.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  setTxt(doc, EMERALD);
  doc.text('Earnings (+)', 164, 71.5);
  drawBulletList(
    doc,
    ['Basic, DA, HRA', 'Conveyance, Other', 'Overtime, Incentive', 'Arrear + Add Any'],
    164,
    79,
    49,
    7.2,
    7.6,
    EMERALD
  );

  drawCard(doc, 220, 64, 56, 46, SLATE_50, SLATE_200, 1.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  setTxt(doc, AMBER);
  doc.text('Deductions (-)', 224, 71.5);
  drawBulletList(
    doc,
    ['PF, ESIC, LWF', 'Advance, Fine', 'Damage/Loss, TDS', 'Other + Add Any'],
    224,
    79,
    49,
    7.2,
    7.6,
    AMBER
  );

  drawBulletList(
    doc,
    [
      'Add unlimited custom heads (e.g. Shift Allowance, Canteen).',
      'Delete/hide standard heads anytime & restore in 1 click.',
      'Auto-syncs with Payroll Grid, Salary Slips, BTR & Excel exports.',
    ],
    160,
    120,
    116,
    7.6,
    8.1,
    BLUE_MID
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 8 — BTR, SALARY SLIPS, ALL SHEETS & GST INVOICE
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    doc,
    8,
    'Client Portal | Reports & Billing',
    'Download BTR, Salary Slips, All Sheets & GST Invoice',
    'Every sheet, bank payout file & tax invoice you need every month - generated instantly in Excel, CSV & PDF.'
  );

  const outputCards = [
    {
      title: 'BTR (Bank Transfer)',
      badge: 'Excel + CSV + PDF',
      desc: 'Ready bank upload files for Generic NEFT/RTGS, HDFC Corporate, ICICI Corporate & SBI CMP. Skips Rs.0 net & alerts missing bank/IFSC.',
      color: BLUE,
    },
    {
      title: 'Form XIX Salary Slips',
      badge: '1, 2, 3 or 4 / Page',
      desc: 'Clean A4 salary slips with cut lines, net pay in words, statutory breakdown & your custom Earning / Deduction heads.',
      color: EMERALD,
    },
    {
      title: 'Wages & Master Sheets',
      badge: 'Form XVII (8 / Page)',
      desc: 'Register of Wages cleanly paginated at 8 workmen per A4 landscape page with signature column + full Master Salary Sheet.',
      color: NAVY,
    },
    {
      title: 'OT & Bonus Sheets',
      badge: 'Excel + PDF',
      desc: 'Dedicated Overtime Sheet (1x / 2x hourly wage rate) and Bonus Act Sheet (8.33% monthly provision & annual total).',
      color: AMBER,
    },
    {
      title: 'Attendance Muster Roll',
      badge: '1-31 Daily Grid',
      desc: 'Full monthly muster roll with P/A/WO/H/L/HD totals, Paid Days, NCP Days & OT hours ready for inspection.',
      color: BLUE_MID,
    },
    {
      title: 'GST Tax Invoice',
      badge: 'PDF + Excel',
      desc: 'Client billing invoice with CGST+SGST or IGST, service charge %, reimbursable PF/ESIC/LWF, bonus & gratuity.',
      color: EMERALD,
    },
  ];

  outputCards.forEach((c, idx) => {
    const col = idx % 3;
    const row = Math.floor(idx / 3);
    const x = 14 + col * 92;
    const y = 39 + row * 56;
    drawCard(doc, x, y, 85, 50, WHITE, SLATE_200);
    drawAccentBar(doc, x, y, 85, 2.5, c.color);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.8);
    setTxt(doc, NAVY);
    doc.text(c.title, x + 5.5, y + 11.5);

    setFill(doc, BLUE_LIGHT);
    doc.roundedRect(x + 5.5, y + 15, 42, 6, 1, 1, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.9);
    setTxt(doc, c.color);
    doc.text(c.badge, x + 7.5, y + 19.2);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.9);
    setTxt(doc, SLATE_700);
    doc.text(doc.splitTextToSize(c.desc, 74), x + 5.5, y + 27.5);
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 9 — 59 AUTO-GENERATED COMPLIANCE FORMS (HR / UP / RJ / CENTRAL)
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    doc,
    9,
    'Client Portal | Statutory Compliance',
    '59 Auto-Generated Forms: Haryana, UP, Rajasthan & Central',
    'The portal auto-detects the factory state and fills all registers automatically - download 1 form or the full State Pack.'
  );

  const states = [
    {
      name: 'Haryana',
      count: '19 Forms',
      lwf: 'LWF: Applicable (0.2% EE / 2x ER)',
      color: BLUE,
      forms: [
        'CLRA Forms XII - XXV (14 forms)',
        'HR LWF Form A (Welfare Fund)',
        'HR S&E Form D (Employees)',
        'HR S&E Form E (Wages & Ded.)',
        'HR MW Form X (Min. Wages)',
        'HR Bonus Form C',
      ],
    },
    {
      name: 'Uttar Pradesh',
      count: '18 Forms',
      lwf: 'LWF: Not Applicable in U.P.',
      color: EMERALD,
      forms: [
        'UP CLRA Forms XII - XXV (14 forms)',
        'UP S&E Form G (Attend. & Wages)',
        'UP S&E Form H (Leave & Holidays)',
        'UP MW Form IV (Overtime)',
        'UP Bonus Form C',
        'Auto NIL returns when zero',
      ],
    },
    {
      name: 'Rajasthan',
      count: '18 Forms',
      lwf: 'LWF: Not Applicable in RJ',
      color: AMBER,
      forms: [
        'RJ CLRA Forms XII - XXV (14 forms)',
        'RJ S&E Form 12 (Emp. & Wages)',
        'RJ S&E Form 13 (Ded. & Fines)',
        'RJ MW Form XI (Min. Wages)',
        'RJ Bonus Form C',
        'Auto NIL returns when zero',
      ],
    },
    {
      name: 'Central 2017',
      count: '4 Forms',
      lwf: 'Ease of Compliance Rules, 2017',
      color: NAVY,
      forms: [
        'Central Form A (Employee Reg.)',
        'Central Form B (Wage Register)',
        'Central Form C (Loan / Recovery)',
        'Central Form D (Attendance)',
        '5-year preservation header',
        'Ministry of Labour format',
      ],
    },
  ];

  states.forEach((st, idx) => {
    const sx = 14 + idx * 69.2;
    drawCard(doc, sx, 39, 64, 92, WHITE, SLATE_200);
    setFill(doc, st.color);
    doc.roundedRect(sx, 39, 64, 21, 2.5, 2.5, 'F');
    doc.rect(sx, 53, 64, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    setTxt(doc, WHITE);
    doc.text(st.name, sx + 4.5, 49);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    setTxt(doc, [226, 232, 240]);
    doc.text(st.count, sx + 4.5, 56);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.9);
    setTxt(doc, st.color);
    doc.text(st.lwf, sx + 4.5, 67);

    drawBulletList(doc, st.forms, sx + 4.5, 75, 55, 8.2, 7.6, st.color);
  });

  drawCard(doc, 14, 136, 269, 16, BLUE_LIGHT, [191, 219, 254], 1.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.8);
  setTxt(doc, BLUE);
  doc.text('1-Click State Pack Export:', 20, 145.5);
  doc.setFont('helvetica', 'normal');
  setTxt(doc, NAVY);
  doc.text(
    'Download ALL forms for Haryana / UP / Rajasthan as a single Multi-Sheet Excel Workbook (with Index) or Cover-Indexed Printable PDF.',
    66,
    145.5
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // SLIDE 10 — STATUTORY RETURNS & QUICK START CLOSING
  // ═══════════════════════════════════════════════════════════════════════════
  doc.addPage([SLIDE_W, SLIDE_H], 'landscape');
  drawSlideChrome(
    doc,
    10,
    'Statutory Returns & Getting Started',
    'EPF, ESIC & Haryana LWF Returns + Quick Start Checklist',
    'Portal-ready monthly contribution files and a simple 3-step launch checklist for your team & supervisors.'
  );

  const chCards = [
    {
      title: 'EPF Challan & ECR 2.0 (.txt)',
      color: BLUE,
      items: [
        'Capped (Rs.15,000), Actual or Exempt mode',
        'Splits A/c 01 (EPF), A/c 10 (EPS), A/c 02 & 21',
        'Exports #~# EPFO ECR text file + TRRN log',
      ],
    },
    {
      title: 'ESIC Return (.csv)',
      color: EMERALD,
      items: [
        'Auto eligibility check on Rs.21,000 ceiling',
        'EE 0.75% & ER 3.25% rounded per ESIC rule',
        'Exports portal-ready monthly contribution CSV',
      ],
    },
    {
      title: 'Haryana LWF & MIS Summary',
      color: AMBER,
      items: [
        '0.2% EE (cap Rs.35/2026) & 2x Employer share',
        'Auto N/A for UP & Rajasthan factories',
        'Dept-wise CTC & Minimum Wage check alert',
      ],
    },
  ];

  chCards.forEach((c, idx) => {
    const x = 14 + idx * 92;
    drawCard(doc, x, 39, 85, 52, WHITE, SLATE_200);
    drawAccentBar(doc, x, 39, 85, 2.5, c.color);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    setTxt(doc, NAVY);
    doc.text(c.title, x + 5.5, 50.5);
    drawBulletList(doc, c.items, x + 5.5, 60, 74, 8.2, 8, c.color);
  });

  // Quick start 3 boxes
  const qs = [
    { step: 'DAY 1: CLIENT SETUP', desc: 'Log in via Email OTP, fill Company Profile, add Principal Party (PAN) & Factory (Code + State).' },
    { step: 'DAY 1: SUPERVISOR ACCESS', desc: 'Create supervisor email under your factory. Share portal link - supervisor adds workers & marks Rejoin/Exit.' },
    { step: 'MONTH END: CLOSE PAYROLL', desc: 'Upload Attendance Excel, set Salary Heads, and download BTR, Slips, GST Invoice, Challans & 59 Forms.' },
  ];
  qs.forEach((q, idx) => {
    const x = 14 + idx * 92;
    drawCard(doc, x, 97, 85, 22, BLUE_LIGHT, [191, 219, 254], 1.8);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    setTxt(doc, BLUE);
    doc.text(q.step, x + 5, 104.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.4);
    setTxt(doc, SLATE_700);
    doc.text(doc.splitTextToSize(q.desc, 75), x + 5, 110);
  });

  // Closing Banner
  setFill(doc, NAVY);
  doc.roundedRect(14, 125, 269, 27, 3, 3, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  setTxt(doc, WHITE);
  doc.text('Ready to Use Your Client & Supervisor Portals', 22, 137);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  setTxt(doc, [203, 213, 225]);
  doc.text(
    'Secure Email OTP Login  |  Strict Factory-Level Privacy  |  Instant Excel, CSV & PDF Downloads',
    22,
    144.8
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  setTxt(doc, [147, 197, 253]);
  doc.text(preparedBy, SLIDE_W - 22, 137, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  setTxt(doc, [203, 213, 225]);
  doc.text(contactLine || 'Thank You!', SLIDE_W - 22, 144.8, { align: 'right' });

  const safeName = preparedBy.replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'PaySetu';
  doc.save(`${safeName}_Client_Supervisor_Portal_PPT.pdf`);
}
