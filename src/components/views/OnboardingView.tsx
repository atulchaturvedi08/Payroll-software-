import React, { useEffect, useState } from 'react';
import {
  UserPlus,
  FileDown,
  FolderDown,
  Printer,
  CheckCircle2,
  Clock,
  Save,
} from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import {
  DocumentKey,
  DocumentStatus,
  Employee,
  RateType,
  SkillCategory,
  StatutoryMode,
} from '../../types/payroll';
import {
  formatDateIN,
  formatINR,
  getDocumentChecklistLabel,
  maskAadhaar,
  validateAadhaar,
  validateIFSC,
  validatePAN,
  validateUAN,
} from '../../utils/formatters';
import { exportOnboardingDocPdf } from '../../utils/pdfExport';
import { exportCompletePersonalFilePdf } from '../../utils/personalFilePdf';
import { PageHeader } from '../ui/PageHeader';

const DOC_KEYS: DocumentKey[] = [
  'aadhaar',
  'pan',
  'bankProof',
  'photo',
  'qualification',
  'policeVerification',
  'medicalFitness',
  'signedForm11',
];

type JoiningDocId =
  | 'offer'
  | 'appointment'
  | 'epf11'
  | 'epf2'
  | 'esic1'
  | 'gratuityF'
  | 'formXIV'
  | 'formXV'
  | 'idcard';

const JOINING_DOCS: { id: JoiningDocId; label: string; subtitle: string }[] = [
  { id: 'offer', label: 'Offer / Joining Letter', subtitle: 'Contract deployment offer' },
  { id: 'appointment', label: 'Appointment Letter', subtitle: 'Terms, wages & probation' },
  { id: 'epf11', label: 'EPF Form 11', subtitle: 'Composite declaration form' },
  { id: 'epf2', label: 'EPF Form 2', subtitle: 'PF & EPS nomination' },
  { id: 'esic1', label: 'ESIC Form 1', subtitle: 'Declaration & IP family form' },
  { id: 'gratuityF', label: 'Form F (Gratuity)', subtitle: 'Payment of Gratuity nomination' },
  { id: 'formXIV', label: 'Form XIV (CLRA)', subtitle: 'Employment Card (Rule 76)' },
  { id: 'formXV', label: 'Form XV (CLRA)', subtitle: 'Service Certificate' },
  { id: 'idcard', label: 'ID Card / Gate Pass', subtitle: 'Printable site identity badge' },
];

function createBlankEmployee(nextCode: string, defaultClientId: string): Employee {
  return {
    id: `emp-${Date.now()}`,
    empCode: nextCode,
    name: '',
    fatherOrHusbandName: '',
    gender: 'Male',
    dob: '1996-01-01',
    mobile: '',
    email: '',
    presentAddress: 'Gurugram, Haryana',
    permanentAddress: '',
    aadhaar: '',
    pan: '',
    uan: '',
    esicIp: '',
    bankName: 'State Bank of India',
    bankAccount: '',
    ifsc: '',
    clientSiteId: defaultClientId,
    department: 'Production',
    designation: 'Operator',
    skillCategory: 'Semi-Skilled',
    rateType: 'Monthly',
    basicRate: 10800,
    daRate: 2400,
    hraRate: 1800,
    conveyanceRate: 1000,
    otherAllowanceRate: 600,
    doj: new Date().toISOString().slice(0, 10),
    status: 'Active',
    nomineeName: '',
    nomineeRelation: 'Wife',
    emergencyContact: '',
    statutory: {
      pfMode: 'capped',
      pfEmployeeRate: 12,
      esicMode: 'capped',
      lwfEnabled: true,
      bonusPercent: 8.33,
      gratuityEnabled: false,
      overtimeMultiplier: 2,
    },
    documents: {
      aadhaar: { status: 'pending' },
      pan: { status: 'pending' },
      bankProof: { status: 'pending' },
      photo: { status: 'pending' },
      qualification: { status: 'pending' },
      policeVerification: { status: 'pending' },
      medicalFitness: { status: 'pending' },
      signedForm11: { status: 'pending' },
    },
  };
}

export const OnboardingView: React.FC = () => {
  const {
    state,
    onboardingFocusId,
    setOnboardingFocusId,
    addEmployee,
    updateEmployee,
    notify,
  } = usePayroll();

  const [tab, setTab] = useState<'form' | 'docs'>('form');
  const [selectedDocId, setSelectedDocId] = useState<JoiningDocId>('appointment');
  const [isNew, setIsNew] = useState(onboardingFocusId === 'NEW');

  const getNextCode = () => {
    const n = state.employees.length + 1;
    return `SBW-${String(n).padStart(3, '0')}`;
  };

  const initialEmp =
    onboardingFocusId && onboardingFocusId !== 'NEW'
      ? state.employees.find((e) => e.id === onboardingFocusId) || state.employees[0]
      : onboardingFocusId === 'NEW'
        ? createBlankEmployee(getNextCode(), state.clients[0]?.id || 'site-1')
        : state.employees[0];

  const [form, setForm] = useState<Employee>(
    initialEmp || createBlankEmployee('SBW-001', state.clients[0]?.id || 'site-1')
  );
  const [docEmpId, setDocEmpId] = useState<string>(
    initialEmp?.id || state.employees[0]?.id || ''
  );

  useEffect(() => {
    if (!onboardingFocusId) return;
    if (onboardingFocusId === 'NEW') {
      setIsNew(true);
      setForm(createBlankEmployee(getNextCode(), state.clients[0]?.id || 'site-1'));
      setTab('form');
    } else {
      const found = state.employees.find((e) => e.id === onboardingFocusId);
      if (found) {
        setIsNew(false);
        setForm(found);
        setDocEmpId(found.id);
      }
    }
    setOnboardingFocusId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onboardingFocusId]);

  const docEmployee =
    state.employees.find((e) => e.id === docEmpId) || state.employees[0];
  const docClient = state.clients.find((c) => c.id === docEmployee?.clientSiteId);

  const handleSelectEdit = (id: string) => {
    if (id === 'NEW') {
      setIsNew(true);
      setForm(createBlankEmployee(getNextCode(), state.clients[0]?.id || 'site-1'));
      return;
    }
    const found = state.employees.find((e) => e.id === id);
    if (found) {
      setIsNew(false);
      setForm(found);
      setDocEmpId(found.id);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.empCode.trim()) {
      notify('Employee code and full name are required.', 'error');
      return;
    }
    if (form.aadhaar && !validateAadhaar(form.aadhaar)) {
      notify('Aadhaar number must be exactly 12 digits.', 'error');
      return;
    }
    if (form.pan && !validatePAN(form.pan)) {
      notify('PAN format should be like ABCDE1234F.', 'error');
      return;
    }
    if (!validateUAN(form.uan)) {
      notify('UAN must be 12 digits (or left blank).', 'error');
      return;
    }
    if (!validateIFSC(form.ifsc)) {
      notify('IFSC format should be like SBIN0011534.', 'error');
      return;
    }

    if (isNew) {
      addEmployee({ ...form, pan: form.pan.toUpperCase(), ifsc: form.ifsc.toUpperCase() });
      setIsNew(false);
      setDocEmpId(form.id);
    } else {
      updateEmployee({ ...form, pan: form.pan.toUpperCase(), ifsc: form.ifsc.toUpperCase() });
    }
  };

  const monthlyTotal =
    (Number(form.basicRate) +
      Number(form.daRate) +
      Number(form.hraRate) +
      Number(form.conveyanceRate) +
      Number(form.otherAllowanceRate)) *
    (form.rateType === 'Daily' ? 26 : 1);

  const buildDocContent = (
    docId: JoiningDocId,
    emp: Employee
  ): { title: string; kv: [string, string][]; paragraphs: string[] } => {
    const empMonthly =
      (emp.basicRate + emp.daRate + emp.hraRate + emp.conveyanceRate + emp.otherAllowanceRate) *
      (emp.rateType === 'Daily' ? 26 : 1);
    const kv: [string, string][] = [
      ['Employee Name / Code', `${emp.name} (${emp.empCode})`],
      ['Father / Husband Name', emp.fatherOrHusbandName || '—'],
      ['Department / Designation', `${emp.department} / ${emp.designation}`],
      ['Skill Category / Rate Type', `${emp.skillCategory} (${emp.rateType})`],
      ['Date of Joining', formatDateIN(emp.doj)],
      ['Client Site / Principal Employer', docClient?.principalEmployer || '—'],
      ['Monthly Equivalent Gross', formatINR(empMonthly)],
      ['PF / ESIC / LWF Config', `PF: ${emp.statutory.pfMode} | ESIC: ${emp.statutory.esicMode} | LWF: ${emp.statutory.lwfEnabled ? 'Yes' : 'No'}`],
      ['Nominee', `${emp.nomineeName || '—'} (${emp.nomineeRelation || '—'})`],
      ['Bank Account / IFSC', `${emp.bankName} · ${emp.bankAccount || '—'} · ${emp.ifsc || '—'}`],
    ];

    switch (docId) {
      case 'offer':
        return {
          title: 'Offer & Joining Letter',
          kv,
          paragraphs: [
            `Dear ${emp.name}, we are pleased to offer you contractual deployment as ${emp.designation} (${emp.skillCategory}) with ${state.company.name}, to be deputed at ${docClient?.principalEmployer || 'our client establishment'} effective from ${formatDateIN(emp.doj)}.`,
            `Your gross monthly equivalent remuneration will be ${formatINR(empMonthly)} (Basic ${formatINR(emp.basicRate)}, DA ${formatINR(emp.daRate)}, HRA ${formatINR(emp.hraRate)}, Conveyance ${formatINR(emp.conveyanceRate)}, Other ${formatINR(emp.otherAllowanceRate)}). Statutory deductions for EPF, ESIC, and Haryana LWF apply as per your enrolled compliance profile.`,
            `Please bring original Aadhaar, PAN, bank passbook, passport photographs, and qualification documents on the date of joining for verification.`,
          ],
        };
      case 'appointment':
        return {
          title: 'Appointment Letter',
          kv,
          paragraphs: [
            `This confirms your appointment on the rolls of ${state.company.name} (CLRA License: ${state.company.clraLicenseNo}) effective ${formatDateIN(emp.doj)} as ${emp.designation} in the ${emp.department} department.`,
            `Your employment is co-terminus with the work order issued by the Principal Employer (${docClient?.workOrderNo || 'as applicable'}). Wages shall be disbursed electronically to your bank account on or before the 7th of every succeeding month as per the Payment of Wages Act.`,
            `You are required to adhere strictly to factory safety guidelines, daily attendance muster (Form XVI), and code of conduct at the deployed premises.`,
          ],
        };
      case 'epf11':
        return {
          title: 'EPF Composite Declaration Form 11',
          kv: [
            ...kv,
            ['Date of Birth / Gender', `${formatDateIN(emp.dob)} / ${emp.gender}`],
            ['Previous Member of EPF/EPS', emp.uan ? 'Yes (Existing UAN Linked)' : 'No (New Member)'],
          ],
          paragraphs: [
            `I, ${emp.name}, S/o / D/o / W/o ${emp.fatherOrHusbandName || '—'}, hereby declare that the particulars furnished above (including UAN ${emp.uan || 'to be allotted'}, Aadhaar ${maskAadhaar(emp.aadhaar)}, and Bank details) are true and correct to the best of my knowledge.`,
            `I understand my EPF contribution is configured as "${emp.statutory.pfMode.toUpperCase()}" (${emp.statutory.pfEmployeeRate}% of eligible Basic+DA wages) under EPFO Establishment Code ${state.company.pfCode}.`,
          ],
        };
      case 'epf2':
        return {
          title: 'EPF Form 2 — Nomination & Declaration Form',
          kv: [
            ...kv,
            ['EPF Nominee Share', '100%'],
            ['Present Address', emp.presentAddress],
            ['Permanent Address', emp.permanentAddress || emp.presentAddress],
          ],
          paragraphs: [
            `I hereby nominate ${emp.nomineeName || '—'} (${emp.nomineeRelation || '—'}) to receive the entire amount (100%) standing to my credit in the Employees' Provident Fund (EPF) in the event of my death, and declare my family particulars for Employees' Pension Scheme (EPS-95).`,
          ],
        };
      case 'esic1':
        return {
          title: 'ESIC Declaration Form 1',
          kv: [
            ...kv,
            ['ESIC Employer Code', state.company.esicCode],
            ['Dispensary / Branch Office', `ESIC Dispensary, ${state.company.city}, Haryana`],
          ],
          paragraphs: [
            `Declaration under Regulation 11 & 12 of the ESI (General) Regulations, 1950. Insured Person ${emp.name} (IP No: ${emp.esicIp || 'Pending Allotment'}) is enrolled under ${emp.statutory.esicMode.toUpperCase()} ESIC applicability (0.75% Employee / 3.25% Employer).`,
            `Family member for medical benefits: ${emp.nomineeName || '—'} (${emp.nomineeRelation || '—'}).`,
          ],
        };
      case 'gratuityF':
        return {
          title: 'Form F — Payment of Gratuity Nomination',
          kv,
          paragraphs: [
            `Sub-rule (1) of Rule 6 under the Payment of Gratuity (Central / Haryana) Rules. I, ${emp.name}, hereby nominate ${emp.nomineeName || '—'} (${emp.nomineeRelation || '—'}) to receive 100% of any gratuity payable after completion of continuous service as provided under the Act.`,
          ],
        };
      case 'formXIV':
        return {
          title: 'Form XIV — Employment Card (CLRA Rule 76)',
          kv: [
            ['Name & Address of Contractor', `${state.company.name}, ${state.company.address}, ${state.company.city}`],
            ['Nature & Location of Work', `${emp.designation} at ${docClient?.name || 'Client Site'}`],
            ...kv,
          ],
          paragraphs: [
            `Issued to the workman within 3 days of employment under Rule 76 of the Contract Labour (Regulation & Abolition) Central / Haryana Rules. Contractor License No: ${state.company.clraLicenseNo}.`,
          ],
        };
      case 'formXV':
        return {
          title: 'Form XV — Service Certificate (CLRA Rule 77)',
          kv: [
            ...kv,
            ['Date of Exit', emp.doe ? formatDateIN(emp.doe) : 'Currently Employed'],
            ['Tenure Status', emp.status],
          ],
          paragraphs: [
            `Certified that ${emp.name} (${emp.empCode}) has worked under our contract manpower deployment at ${docClient?.principalEmployer || 'client premises'} from ${formatDateIN(emp.doj)} ${emp.doe ? 'to ' + formatDateIN(emp.doe) : 'till date'} as ${emp.designation}. Wages and statutory dues have been paid as recorded in Form XVII.`,
          ],
        };
      case 'idcard':
      default:
        return {
          title: 'Employee Identity Card & Gate Pass',
          kv,
          paragraphs: [
            `This identity card authorizes ${emp.name} (${emp.empCode}) to enter ${docClient?.name || 'the assigned client premises'} solely for official duty as ${emp.designation}. Valid only while employed with ${state.company.name}. Emergency Contact: ${emp.emergencyContact || emp.mobile}.`,
          ],
        };
    }
  };

  const activeDoc = docEmployee ? buildDocContent(selectedDocId, docEmployee) : null;

  return (
    <div>
      <PageHeader
        title="Onboarding & Joining Documents"
        meta="Per-employee PF/ESIC/LWF rules · KYC checklist · Printable Offer, Form 11, Form 2, ESIC Form 1, Form XIV & ID Card"
        actions={
          <div className="flex rounded-md border border-slate-300 bg-white p-0.5">
            <button
              onClick={() => setTab('form')}
              className={`rounded px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'form' ? 'bg-blue-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Employee Form &amp; Rules
            </button>
            <button
              onClick={() => setTab('docs')}
              className={`rounded px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                tab === 'docs' ? 'bg-blue-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Joining Documents Pack
            </button>
          </div>
        }
      />

      {tab === 'form' ? (
        <form onSubmit={handleSave} className="space-y-6">
          {/* Switch between New vs Existing Employee */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-5 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-semibold text-slate-500">Editing:</span>
              <select
                value={isNew ? 'NEW' : form.id}
                onChange={(e) => handleSelectEdit(e.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-900 focus:outline-none"
              >
                <option value="NEW">+ New Employee Onboarding</option>
                {state.employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.empCode} — {emp.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  handleSelectEdit('NEW');
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <UserPlus className="h-3.5 w-3.5" /> New Worker
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-800"
              >
                <Save className="h-3.5 w-3.5" /> {isNew ? 'Save & Onboard' : 'Save Changes'}
              </button>
            </div>
          </div>

          {/* Personal & Employment */}
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="mb-4 border-b border-slate-100 pb-2 font-display text-sm font-semibold text-slate-900">
              1. Personal, Deployment &amp; Bank Details
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Employee Code *</span>
                <input
                  required
                  value={form.empCode}
                  onChange={(e) => setForm({ ...form, empCode: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-xs font-medium text-slate-600">Full Name *</span>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Father / Husband Name</span>
                <input
                  value={form.fatherOrHusbandName}
                  onChange={(e) => setForm({ ...form, fatherOrHusbandName: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Client Site</span>
                <select
                  value={form.clientSiteId}
                  onChange={(e) => setForm({ ...form, clientSiteId: e.target.value })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                >
                  {state.clients.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Department</span>
                <input
                  value={form.department}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Designation</span>
                <input
                  value={form.designation}
                  onChange={(e) => setForm({ ...form, designation: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Skill Category</span>
                <select
                  value={form.skillCategory}
                  onChange={(e) => setForm({ ...form, skillCategory: e.target.value as SkillCategory })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                >
                  {(['Unskilled', 'Semi-Skilled', 'Skilled', 'Highly Skilled', 'Supervisory'] as SkillCategory[]).map((sk) => (
                    <option key={sk} value={sk}>
                      {sk}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Date of Joining</span>
                <input
                  type="date"
                  value={form.doj}
                  onChange={(e) => setForm({ ...form, doj: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Date of Birth</span>
                <input
                  type="date"
                  value={form.dob}
                  onChange={(e) => setForm({ ...form, dob: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Mobile</span>
                <input
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Status</span>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as Employee['status'] })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                >
                  <option value="Active">Active</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Exited">Exited</option>
                </select>
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Aadhaar (12 digits)</span>
                <input
                  value={form.aadhaar}
                  onChange={(e) => setForm({ ...form, aadhaar: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">PAN</span>
                <input
                  value={form.pan}
                  onChange={(e) => setForm({ ...form, pan: e.target.value.toUpperCase() })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">UAN (12 digits)</span>
                <input
                  value={form.uan}
                  onChange={(e) => setForm({ ...form, uan: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">ESIC IP No.</span>
                <input
                  value={form.esicIp}
                  onChange={(e) => setForm({ ...form, esicIp: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Bank Name</span>
                <input
                  value={form.bankName}
                  onChange={(e) => setForm({ ...form, bankName: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Bank Account No.</span>
                <input
                  value={form.bankAccount}
                  onChange={(e) => setForm({ ...form, bankAccount: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">IFSC Code</span>
                <input
                  value={form.ifsc}
                  onChange={(e) => setForm({ ...form, ifsc: e.target.value.toUpperCase() })}
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm uppercase focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Nominee Name &amp; Relation</span>
                <div className="flex gap-2">
                  <input
                    placeholder="Name"
                    value={form.nomineeName}
                    onChange={(e) => setForm({ ...form, nomineeName: e.target.value })}
                    className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                  />
                  <input
                    placeholder="Relation"
                    value={form.nomineeRelation}
                    onChange={(e) => setForm({ ...form, nomineeRelation: e.target.value })}
                    className="w-24 rounded-md border border-slate-300 px-2 py-2 text-sm focus:border-blue-900 focus:outline-none"
                  />
                </div>
              </label>
            </div>
          </section>

          {/* Wage Structure + Per-Employee Statutory Rules */}
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                2. Wage Structure &amp; Per-Employee PF / ESIC / LWF Rules
              </h2>
              <span className="font-mono text-xs font-semibold text-blue-900 tabular-nums">
                Monthly Equivalent Gross: {formatINR(monthlyTotal)}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6 mb-5">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Rate Type</span>
                <select
                  value={form.rateType}
                  onChange={(e) => setForm({ ...form, rateType: e.target.value as RateType })}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                >
                  <option value="Monthly">Monthly</option>
                  <option value="Daily">Daily (×26)</option>
                </select>
              </label>
              {[
                { label: 'Basic', key: 'basicRate' },
                { label: 'DA', key: 'daRate' },
                { label: 'HRA', key: 'hraRate' },
                { label: 'Conveyance', key: 'conveyanceRate' },
                { label: 'Other Allow.', key: 'otherAllowanceRate' },
              ].map((f) => (
                <label key={f.key} className="block">
                  <span className="mb-1 block text-xs font-medium text-slate-600">{f.label} (₹)</span>
                  <input
                    type="number"
                    min={0}
                    value={form[f.key as keyof Employee] as number}
                    onChange={(e) =>
                      setForm({ ...form, [f.key]: Number(e.target.value) || 0 })
                    }
                    className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-900 focus:outline-none"
                  />
                </label>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-5">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">PF Applicability</span>
                <select
                  value={form.statutory.pfMode}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      statutory: { ...form.statutory, pfMode: e.target.value as StatutoryMode },
                    })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                >
                  <option value="capped">Capped (₹{state.company.pfWageCeiling})</option>
                  <option value="actual">Actual Basic + DA</option>
                  <option value="exempt">Exempt / Not Applicable</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">ESIC Applicability</span>
                <select
                  value={form.statutory.esicMode}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      statutory: { ...form.statutory, esicMode: e.target.value as StatutoryMode },
                    })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                >
                  <option value="capped">Capped (₹{state.company.esicWageCeiling} limit)</option>
                  <option value="actual">Actual Gross (Force On)</option>
                  <option value="exempt">Exempt / Not Applicable</option>
                </select>
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Bonus Provision (%)</span>
                <input
                  type="number"
                  step="0.01"
                  value={form.statutory.bonusPercent}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      statutory: {
                        ...form.statutory,
                        bonusPercent: Number(e.target.value) || 0,
                      },
                    })
                  }
                  className="w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums focus:border-blue-900 focus:outline-none"
                />
              </label>

              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">OT Multiplier</span>
                <select
                  value={form.statutory.overtimeMultiplier}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      statutory: {
                        ...form.statutory,
                        overtimeMultiplier: Number(e.target.value) === 1 ? 1 : 2,
                      },
                    })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                >
                  <option value={2}>2× (Double — Factories Act)</option>
                  <option value={1}>1× (Single Hourly)</option>
                </select>
              </label>

              <div className="flex flex-col justify-end gap-2 pb-1">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.statutory.lwfEnabled}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        statutory: { ...form.statutory, lwfEnabled: e.target.checked },
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-900"
                  />
                  Haryana LWF Applicable
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.statutory.gratuityEnabled}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        statutory: { ...form.statutory, gratuityEnabled: e.target.checked },
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-900"
                  />
                  Gratuity Provision (4.81%)
                </label>
              </div>
            </div>
          </section>

          {/* KYC & Joining Document Checklist */}
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <h2 className="mb-4 border-b border-slate-100 pb-2 font-display text-sm font-semibold text-slate-900">
              3. Onboarding Document Checklist
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {DOC_KEYS.map((key) => {
                const rec = form.documents[key];
                return (
                  <div
                    key={key}
                    className="flex flex-col justify-between rounded-md border border-slate-200 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-slate-800">
                        {getDocumentChecklistLabel(key)}
                      </span>
                      {rec.status === 'verified' ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      ) : (
                        <Clock className="h-4 w-4 shrink-0 text-amber-500" />
                      )}
                    </div>
                    <div className="mt-2.5 flex gap-1.5">
                      {(['verified', 'pending', 'na'] as DocumentStatus[]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              documents: {
                                ...form.documents,
                                [key]: {
                                  ...rec,
                                  status: st,
                                  updatedAt: new Date().toISOString().slice(0, 10),
                                },
                              },
                            })
                          }
                          className={`flex-1 rounded py-1 text-[11px] font-semibold capitalize transition-colors ${
                            rec.status === st
                              ? st === 'verified'
                                ? 'bg-emerald-700 text-white'
                                : st === 'pending'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-slate-600 text-white'
                              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                          }`}
                        >
                          {st === 'na' ? 'N/A' : st}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </form>
      ) : (
        /* Joining Documents Pack Studio */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="no-print lg:col-span-4 space-y-4">
            <div className="rounded-lg border border-slate-200 bg-white p-4">
              <label className="block mb-3">
                <span className="mb-1 block text-xs font-semibold text-slate-600">
                  Select Employee
                </span>
                <select
                  value={docEmpId}
                  onChange={(e) => setDocEmpId(e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-medium focus:border-blue-900 focus:outline-none"
                >
                  {state.employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.empCode} — {e.name}
                    </option>
                  ))}
                </select>
              </label>

              <div className="divide-y divide-slate-100 border-t border-slate-100 pt-2">
                {JOINING_DOCS.map((d) => (
                  <button
                    key={d.id}
                    onClick={() => setSelectedDocId(d.id)}
                    className={`flex w-full items-center justify-between px-3 py-2.5 text-left transition-colors rounded-md ${
                      selectedDocId === d.id
                        ? 'bg-blue-900 text-white'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-semibold">{d.label}</div>
                      <div
                        className={`text-[11px] ${
                          selectedDocId === d.id ? 'text-blue-200' : 'text-slate-500'
                        }`}
                      >
                        {d.subtitle}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-8">
            {docEmployee && activeDoc && (
              <div className="space-y-4">
                <div className="no-print flex flex-wrap items-center justify-end gap-2">
                  <button
                    onClick={() => {
                      exportCompletePersonalFilePdf(docEmployee, state.company, docClient);
                      notify(`Downloaded 11-page Complete Personal File PDF for ${docEmployee.name}.`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                  >
                    <FolderDown className="h-4 w-4" /> Complete Personal File (PDF)
                  </button>
                  <button
                    onClick={() => {
                      exportOnboardingDocPdf(
                        activeDoc.title,
                        docEmployee,
                        state.company,
                        docClient,
                        activeDoc.paragraphs,
                        activeDoc.kv
                      );
                      notify(`Downloaded ${activeDoc.title} PDF for ${docEmployee.name}.`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
                  >
                    <FileDown className="h-4 w-4" /> Download PDF
                  </button>
                  <button
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Printer className="h-4 w-4" /> Print A4
                  </button>
                </div>

                {/* Printable A4 Sheet */}
                <div className="a4-preview-portrait print-page-portrait mx-auto p-6 sm:p-8">
                  <div className="border-b-2 border-blue-900 pb-4 flex items-start justify-between gap-4">
                    <div>
                      <div className="font-display text-lg font-bold text-slate-900">
                        {state.company.name}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {state.company.address}, {state.company.city}, {state.company.state} - {state.company.pincode}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-1">
                        GSTIN: {state.company.gstin} · PF: {state.company.pfCode} · ESIC: {state.company.esicCode} · CLRA: {state.company.clraLicenseNo}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-display text-xs font-bold uppercase tracking-wider text-blue-900">
                        {activeDoc.title}
                      </div>
                      <div className="font-mono text-xs text-slate-500 mt-1">
                        Ref: {docEmployee.empCode}
                      </div>
                    </div>
                  </div>

                  {selectedDocId === 'idcard' ? (
                    <div className="my-10 mx-auto max-w-md rounded-lg border-2 border-slate-900 overflow-hidden">
                      <div className="bg-blue-900 px-5 py-3 text-white text-center">
                        <div className="font-display text-sm font-bold">{state.company.name}</div>
                        <div className="text-[11px] text-blue-100">Employee Identity Card &amp; Gate Pass</div>
                      </div>
                      <div className="p-6 text-center">
                        <div className="mx-auto mb-3 flex h-24 w-20 items-center justify-center rounded border border-dashed border-slate-400 bg-slate-50 text-[11px] font-medium text-slate-400">
                          Paste Photo
                        </div>
                        <div className="font-display text-lg font-bold text-slate-900">
                          {docEmployee.name}
                        </div>
                        <div className="text-sm font-medium text-blue-900">
                          {docEmployee.designation}
                        </div>
                        <div className="mt-4 grid grid-cols-2 gap-y-2 border-t border-slate-200 pt-4 text-left text-xs">
                          <span className="text-slate-500">Emp Code:</span>
                          <span className="font-mono font-semibold text-slate-900">{docEmployee.empCode}</span>
                          <span className="text-slate-500">Department:</span>
                          <span className="font-medium text-slate-900">{docEmployee.department}</span>
                          <span className="text-slate-500">Site:</span>
                          <span className="font-medium text-slate-900">{docClient?.name || 'All Sites'}</span>
                          <span className="text-slate-500">UAN:</span>
                          <span className="font-mono text-slate-900">{docEmployee.uan || '—'}</span>
                          <span className="text-slate-500">ESIC IP:</span>
                          <span className="font-mono text-slate-900">{docEmployee.esicIp || '—'}</span>
                          <span className="text-slate-500">DOJ:</span>
                          <span className="font-mono text-slate-900">{formatDateIN(docEmployee.doj)}</span>
                          <span className="text-slate-500">Emergency:</span>
                          <span className="font-mono text-slate-900">{docEmployee.emergencyContact || docEmployee.mobile}</span>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <table className="mt-6 w-full border-collapse border border-slate-300 text-xs">
                        <tbody>
                          {activeDoc.kv.map(([label, value]) => (
                            <tr key={label} className="border-b border-slate-200">
                              <td className="w-56 bg-slate-50 px-3 py-2 font-semibold text-slate-700 border-r border-slate-200">
                                {label}
                              </td>
                              <td className="px-3 py-2 text-slate-900 font-medium">{value}</td>
                            </tr>
                          ))}
                          <tr>
                            <td className="bg-slate-50 px-3 py-2 font-semibold text-slate-700 border-r border-slate-200">
                              Aadhaar / PAN / UAN / ESIC
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-900">
                              {maskAadhaar(docEmployee.aadhaar)} · {docEmployee.pan || '—'} · {docEmployee.uan || '—'} · {docEmployee.esicIp || '—'}
                            </td>
                          </tr>
                        </tbody>
                      </table>

                      <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-800">
                        {activeDoc.paragraphs.map((p, idx) => (
                          <p key={idx}>{p}</p>
                        ))}
                      </div>
                    </>
                  )}

                  <div className="mt-16 flex items-end justify-between border-t border-slate-200 pt-6 text-xs text-slate-600">
                    <div>
                      <div className="h-10" />
                      <div className="border-t border-slate-400 pt-1 font-semibold text-slate-800">
                        Employee Signature / Thumb Impression
                      </div>
                      <div>{docEmployee.name}</div>
                    </div>
                    <div className="text-right">
                      <div className="h-10" />
                      <div className="border-t border-slate-400 pt-1 font-semibold text-slate-800">
                        For {state.company.name}
                      </div>
                      <div>{state.company.signatoryName} · {state.company.signatoryDesignation}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
