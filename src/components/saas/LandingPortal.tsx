import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Download,
  FileCheck2,
  KeyRound,
  Lock,
  Mail,
  Presentation,
  ShieldCheck,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { apiFetch, setAuthToken } from '../../utils/api';
import { signInWithGoogle } from '../../lib/firebase';
import { CLIENT_TYPES, type AuthUser, type ClientAccount, type ClientType, type PlanDef } from '../../types/saas';
import { downloadTextFile, PYTHON_BACKEND_FILES } from '../../utils/pythonBackendExport';
import { exportWorkflowPresentationPdf } from '../../utils/workflowDeckPdf';

interface DemoAccount {
  role: string;
  email: string;
}

interface LandingPortalProps {
  onAuthenticated: (user: AuthUser, client: ClientAccount | null) => void;
}

const formatInr = (val: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);

export const LandingPortal: React.FC<LandingPortalProps> = ({ onAuthenticated }) => {
  const [plans, setPlans] = useState<PlanDef[]>([]);
  const [smtpConfigured, setSmtpConfigured] = useState(false);
  const [demoAccounts, setDemoAccounts] = useState<DemoAccount[]>([]);

  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);

  // Login OTP State
  const [loginEmail, setLoginEmail] = useState('');
  const [otpStep, setOtpStep] = useState<'email' | 'verify'>('email');
  const [otpCode, setOtpCode] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);
  const [otpMessage, setOtpMessage] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);

  // Register State
  const [companyName, setCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [clientType, setClientType] = useState<ClientType>('Manpower Contractor');
  const [city, setCity] = useState('Gurugram');
  const [stateName, setStateName] = useState('Haryana');
  const [address, setAddress] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [panNumber, setPanNumber] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [udyamNumber, setUdyamNumber] = useState('');
  const [selectedPlanId, setSelectedPlanId] = useState<PlanDef['id']>('growth');
  const [gstFile, setGstFile] = useState<File | null>(null);
  const [panFile, setPanFile] = useState<File | null>(null);
  const [aadhaarFile, setAadhaarFile] = useState<File | null>(null);
  const [udyamFile, setUdyamFile] = useState<File | null>(null);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState<string | null>(null);
  const [regLoading, setRegLoading] = useState(false);

  useEffect(() => {
    apiFetch<{ plans: PlanDef[]; smtpConfigured: boolean; demoAccounts: DemoAccount[] }>('/api/public/plans')
      .then((res) => {
        setPlans(res.plans || []);
        setSmtpConfigured(Boolean(res.smtpConfigured));
        setDemoAccounts(res.demoAccounts || []);
      })
      .catch(() => {
        setPlans([
          {
            id: 'starter',
            name: 'Starter',
            priceMonthly: 1499,
            billingCycle: 'Monthly',
            maxEmployees: 50,
            highlights: ['Up to 50 employees', 'PF, ESIC & LWF challans', 'PDF & Excel exports'],
          },
          {
            id: 'growth',
            name: 'Growth',
            priceMonthly: 2999,
            billingCycle: 'Monthly',
            maxEmployees: 250,
            highlights: ['Up to 250 employees', 'All 18 Haryana & Central forms', 'Multi-site GST invoices'],
          },
          {
            id: 'enterprise',
            name: 'Enterprise',
            priceMonthly: 5999,
            billingCycle: 'Monthly',
            maxEmployees: 1000,
            highlights: ['Up to 1,000 employees', 'Dedicated Ops Support executive', 'Priority compliance audits'],
          },
        ]);
      });
  }, []);

  const openLogin = (prefillEmail?: string) => {
    setAuthModal('login');
    setOtpStep('email');
    setOtpCode('');
    setPreviewOtp(null);
    setOtpMessage(null);
    setLoginError(null);
    if (prefillEmail) setLoginEmail(prefillEmail);
  };

  const openRegister = (planId?: PlanDef['id']) => {
    setAuthModal('register');
    setRegError(null);
    setRegSuccess(null);
    if (planId) setSelectedPlanId(planId);
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setOtpMessage(null);
    setPreviewOtp(null);
    setLoginLoading(true);
    try {
      const res = await apiFetch<{
        ok: boolean;
        delivery: 'email' | 'preview';
        previewOtp?: string;
        message: string;
      }>('/api/auth/request-otp', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail.trim() }),
      });
      setOtpMessage(res.message);
      if (res.delivery === 'preview' && res.previewOtp) {
        setPreviewOtp(res.previewOtp);
      }
      setOtpStep('verify');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Failed to send OTP.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginLoading(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        client: ClientAccount | null;
      }>('/api/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: loginEmail.trim(), otp: otpCode.trim() }),
      });
      setAuthToken(res.token);
      setAuthModal(null);
      onAuthenticated(res.user, res.client);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Invalid OTP.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoginError(null);
    setLoginLoading(true);
    try {
      const cred = await signInWithGoogle();
      const idToken = await cred.user.getIdToken();
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        client: ClientAccount | null;
      }>('/api/auth/google', {
        method: 'POST',
        body: JSON.stringify({ idToken }),
      });
      setAuthToken(res.token);
      setAuthModal(null);
      onAuthenticated(res.user, res.client);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(null);

    if (!gstFile || !panFile || !aadhaarFile || !udyamFile) {
      setRegError('Please upload all 4 KYC documents: GST, PAN, Aadhaar, and Udyam (PDF/JPG/PNG, max 5MB each).');
      return;
    }

    setRegLoading(true);
    try {
      const formData = new FormData();
      formData.append('companyName', companyName.trim());
      formData.append('contactName', contactName.trim());
      formData.append('email', regEmail.trim());
      formData.append('mobile', mobile.trim());
      formData.append('clientType', clientType);
      formData.append('city', city.trim());
      formData.append('state', stateName.trim());
      formData.append('address', address.trim());
      formData.append('gstNumber', gstNumber.trim().toUpperCase());
      formData.append('panNumber', panNumber.trim().toUpperCase());
      formData.append('aadhaarNumber', aadhaarNumber.trim());
      formData.append('udyamNumber', udyamNumber.trim().toUpperCase());
      formData.append('planId', selectedPlanId);
      formData.append('gstFile', gstFile);
      formData.append('panFile', panFile);
      formData.append('aadhaarFile', aadhaarFile);
      formData.append('udyamFile', udyamFile);

      const res = await apiFetch<{ ok: boolean; message: string }>('/api/public/register', {
        method: 'POST',
        body: formData,
      });

      setRegSuccess(res.message);
      setLoginEmail(regEmail.trim());
      setCompanyName('');
      setContactName('');
      setMobile('');
      setAddress('');
      setGstNumber('');
      setPanNumber('');
      setAadhaarNumber('');
      setUdyamNumber('');
      setGstFile(null);
      setPanFile(null);
      setAadhaarFile(null);
      setUdyamFile(null);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setRegLoading(false);
    }
  };

  const downloadBundle = () => {
    const combined = PYTHON_BACKEND_FILES.map(
      (f) => `# ==========================================================\n# FILE: ${f.filename}\n# ==========================================================\n${f.content}\n`
    ).join('\n');
    downloadTextFile('paysetu_python_mysql_backend.txt', combined);
  };

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Top 3-Zone Header */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-900 text-xs font-bold tracking-tight text-white">
              PS
            </div>
            <div className="leading-tight">
              <div className="text-sm font-bold tracking-tight text-slate-900">PaySetu Compliance</div>
              <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">
                Payroll & Statutory Suite
              </div>
            </div>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#features" className="whitespace-nowrap hover:text-blue-900">Features</a>
            <a href="#clients" className="whitespace-nowrap hover:text-blue-900">Client Types</a>
            <a href="#plans" className="whitespace-nowrap hover:text-blue-900">Plans</a>
            <a href="#portals" className="whitespace-nowrap hover:text-blue-900">Portals</a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => openLogin()}
              className="whitespace-nowrap rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => openRegister()}
              className="whitespace-nowrap rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 sm:text-sm"
            >
              Register Client
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="border-b border-slate-200 bg-slate-50">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-12 lg:px-8 lg:py-20">
          <div className="lg:col-span-7">
            <div className="mb-4 text-xs font-semibold uppercase tracking-widest text-blue-900">
              Haryana & Central Government Compliance Platform
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl sm:leading-[1.1]">
              Multi-client payroll, PF/ESIC/LWF challans & GST billing in one secure platform.
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Onboard manpower contractors, factories, warehouses, and corporate clients with full KYC verification
              (GST, PAN, Aadhaar & Udyam). Protected by Email OTP sign-in and three dedicated role-based portals.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => openRegister()}
                className="inline-flex items-center gap-2 rounded-md bg-blue-900 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Register with KYC
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => openLogin()}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <KeyRound className="h-4 w-4 text-blue-900" />
                Sign In with Email OTP
              </button>
              <button
                type="button"
                onClick={() => exportWorkflowPresentationPdf()}
                className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Presentation className="h-4 w-4 text-blue-900" />
                Client & Sup. PPT (PDF)
              </button>
            </div>
            <div className="mt-8 grid max-w-xl grid-cols-3 gap-6 border-t border-slate-200 pt-6">
              <div>
                <div className="font-mono text-xl font-bold tabular-nums text-slate-900">1–4 / A4</div>
                <div className="text-xs text-slate-500">Salary Slips layout</div>
              </div>
              <div>
                <div className="font-mono text-xl font-bold tabular-nums text-slate-900">59 Forms</div>
                <div className="text-xs text-slate-500">HR, UP, RJ & Central</div>
              </div>
              <div>
                <div className="font-mono text-xl font-bold tabular-nums text-slate-900">4 Portals</div>
                <div className="text-xs text-slate-500">Admin, Client, Sup. & Ops</div>
              </div>
            </div>
          </div>

          {/* Right Quick Portal Access Card */}
          <div className="lg:col-span-5">
            <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">Portal Access</h2>
                  <p className="text-xs text-slate-500">Every sign-in requires a verified 6-digit Email OTP</p>
                </div>
                <Lock className="h-5 w-5 text-blue-900" />
              </div>

              <div className="mt-4 divide-y divide-slate-100">
                <div className="flex items-center justify-between py-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Super Admin Portal</div>
                    <div className="text-xs text-slate-500">Manage clients, KYC, subscriptions & Ops mapping</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLogin(demoAccounts.find((a) => a.role === 'Super Admin')?.email)}
                    className="whitespace-nowrap rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Enter
                  </button>
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Client Portal</div>
                    <div className="text-xs text-slate-500">Payroll engine, challans, slips, invoices & KYC</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLogin(demoAccounts.find((a) => a.role.startsWith('Client'))?.email)}
                    className="whitespace-nowrap rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Enter
                  </button>
                </div>
                <div className="flex items-center justify-between py-3">
                  <div>
                    <div className="text-sm font-semibold text-slate-900">Ops Support Portal</div>
                    <div className="text-xs text-slate-500">View only Super Admin mapped client accounts</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openLogin(demoAccounts.find((a) => a.role.startsWith('Ops'))?.email)}
                    className="whitespace-nowrap rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Enter
                  </button>
                </div>
              </div>

              <div className="mt-4 rounded-md bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                New client? Upload your <span className="font-semibold">GST, PAN, Aadhaar & Udyam</span> certificates during registration for fast activation.
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="border-b border-slate-200 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Complete Indian payroll & compliance toolkit
            </h2>
            <p className="mt-2 text-sm text-slate-600 sm:text-base">
              Built for Haryana manpower contractors and industrial establishments with ready PDF and Excel exports.
            </p>
          </div>

          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: FileCheck2,
                title: 'Onboarding & Joining Docs',
                desc: 'Offer, Appointment, EPF Form 11/2, ESIC Form 1, Gratuity Form F, CLRA XIV/XV & ID cards.',
              },
              {
                icon: Users,
                title: 'Flexible Slips & Wages Sheet',
                desc: 'Print 1, 2, 3, or 4 salary slips per A4 page and 8-row Form XVII landscape wages sheets.',
              },
              {
                icon: ShieldCheck,
                title: 'PF, ESIC & Haryana LWF',
                desc: 'Auto-calculated EPFO ECR (.txt), ESIC CSV, and Haryana LWF 2025/2026 capped challans.',
              },
              {
                icon: Building2,
                title: 'Summaries & GST Invoices',
                desc: 'Department-wise and rate-wise billing summaries with downloadable PDF & Excel GST tax invoices.',
              },
            ].map((item) => (
              <div key={item.title} className="rounded-lg border border-slate-200 bg-white p-5">
                <item.icon className="h-5 w-5 text-blue-900" />
                <h3 className="mt-3 text-sm font-semibold text-slate-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Supported Client Types */}
      <section id="clients" className="border-b border-slate-200 bg-slate-50 py-14">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            Multi-type client onboarding
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Select your organization category during registration — tailor-made KYC and subscription quotas apply.
          </p>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {CLIENT_TYPES.map((type) => (
              <div
                key={type}
                className="flex items-center justify-between rounded-md border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-800"
              >
                <span>{type}</span>
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Subscription Plans */}
      <section id="plans" className="border-b border-slate-200 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Subscription plans
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Register with your KYC documents and choose a plan. Super Admin activates or extends your subscription directly.
            </p>
          </div>

          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            {plans.map((plan) => {
              const featured = plan.id === 'growth';
              return (
                <div
                  key={plan.id}
                  className={`flex flex-col rounded-lg border bg-white p-6 ${
                    featured ? 'border-blue-900 ring-1 ring-blue-900' : 'border-slate-200'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                    {featured && (
                      <span className="text-xs font-semibold uppercase tracking-wide text-blue-900">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <div className="mt-4 flex items-baseline gap-1">
                    <span className="font-mono text-3xl font-bold tabular-nums text-slate-900">
                      {formatInr(plan.priceMonthly)}
                    </span>
                    <span className="text-xs text-slate-500">/ {plan.billingCycle.toLowerCase()}</span>
                  </div>
                  <div className="mt-1 text-xs font-medium text-slate-500">
                    Up to {plan.maxEmployees.toLocaleString('en-IN')} active employees
                  </div>

                  <ul className="mt-6 flex-1 space-y-2.5 border-t border-slate-100 pt-5 text-sm text-slate-700">
                    {plan.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    type="button"
                    onClick={() => openRegister(plan.id)}
                    className={`mt-6 w-full rounded-md px-4 py-2.5 text-sm font-semibold ${
                      featured
                        ? 'bg-blue-900 text-white hover:bg-blue-800'
                        : 'border border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                    }`}
                  >
                    Select {plan.name}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Three Portals Overview */}
      <section id="portals" className="bg-slate-50 py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Three strictly isolated role-based portals
          </h2>
          <div className="mt-8 grid gap-6 md:grid-cols-3">
            {[
              {
                title: '1. Super Admin Portal',
                points: [
                  'View and filter every registered client across all types',
                  'Verify or reject GST, PAN, Aadhaar & Udyam documents',
                  'Activate, extend, upgrade, or suspend subscriptions',
                  'Add Ops Support members & map specific clients',
                ],
              },
              {
                title: '2. Client Portal',
                points: [
                  'Track KYC review & subscription expiry status',
                  'Re-upload rejected KYC documents securely',
                  'Request plan activation or employee limit upgrades',
                  'Full access to PaySetu Payroll & Compliance workspace',
                ],
              },
              {
                title: '3. Ops Support Portal',
                points: [
                  'Sees only clients explicitly mapped by Super Admin',
                  'Server-enforced access control on client data & files',
                  'Inspect mapped client KYC certificates & billing plans',
                  'Post compliance & follow-up notes to client timelines',
                ],
              },
            ].map((portal) => (
              <div key={portal.title} className="rounded-lg border border-slate-200 bg-white p-6">
                <h3 className="text-base font-bold text-slate-900">{portal.title}</h3>
                <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
                  {portal.points.map((pt) => (
                    <li key={pt} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-900" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="text-xs text-slate-500">
            © {new Date().getFullYear()} PaySetu Compliance. Indian Payroll & Statutory Compliance Platform.
          </div>
          <button
            type="button"
            onClick={downloadBundle}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Download Python + MySQL Starter Pack
          </button>
        </div>
      </footer>

      {/* LOGIN MODAL (Email OTP + Google SSO) */}
      {authModal === 'login' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Portal Login"
        >
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Sign in with Email OTP</h2>
                <p className="text-xs text-slate-500">
                  {smtpConfigured ? 'One-time code delivered to your email inbox' : 'Preview OTP mode active'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModal(null)}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close login dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5">
              {otpStep === 'email' ? (
                <form onSubmit={handleRequestOtp} className="space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      Registered Email Address
                    </label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="email"
                        required
                        value={loginEmail}
                        onChange={(e) => setLoginEmail(e.target.value)}
                        placeholder="you@company.in"
                        className="w-full rounded-md border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-blue-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  {loginError && (
                    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {loginError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="w-full rounded-md bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                  >
                    {loginLoading ? 'Sending OTP...' : 'Send 6-Digit Email OTP'}
                  </button>

                  <div className="relative py-1 text-center text-xs text-slate-400">
                    <span className="bg-white px-2">or</span>
                    <div className="absolute inset-x-0 top-1/2 -z-10 border-t border-slate-200" />
                  </div>

                  <button
                    type="button"
                    disabled={loginLoading}
                    onClick={handleGoogleSignIn}
                    className="w-full rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                  >
                    Continue with Google
                  </button>

                  {demoAccounts.length > 0 && (
                    <div className="border-t border-slate-200 pt-4">
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Quick Demo Accounts
                      </div>
                      <div className="space-y-1.5">
                        {demoAccounts.map((acc) => (
                          <button
                            key={acc.email}
                            type="button"
                            onClick={() => setLoginEmail(acc.email)}
                            className="flex w-full items-center justify-between rounded border border-slate-200 px-2.5 py-1.5 text-left text-xs hover:bg-slate-50"
                          >
                            <span className="font-medium text-slate-800">{acc.role}</span>
                            <span className="font-mono text-[11px] text-slate-500">{acc.email}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </form>
              ) : (
                <form onSubmit={handleVerifyOtp} className="space-y-4">
                  <div className="rounded-md bg-slate-50 px-3 py-2.5 text-xs text-slate-700">
                    {otpMessage || `Enter the 6-digit OTP sent to ${loginEmail}`}
                  </div>

                  {previewOtp && (
                    <div className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-center">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-blue-900">
                        Preview OTP Code
                      </div>
                      <div className="mt-1 font-mono text-2xl font-bold tracking-[0.3em] text-blue-950">
                        {previewOtp}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                      6-Digit OTP
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="••••••"
                      className="w-full rounded-md border border-slate-300 px-3 py-2.5 text-center font-mono text-lg font-bold tracking-[0.35em] focus:border-blue-900 focus:outline-none"
                    />
                  </div>

                  {loginError && (
                    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {loginError}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setOtpStep('email');
                        setOtpCode('');
                        setLoginError(null);
                      }}
                      className="flex-1 rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Change Email
                    </button>
                    <button
                      type="submit"
                      disabled={loginLoading || otpCode.length !== 6}
                      className="flex-1 rounded-md bg-blue-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                    >
                      {loginLoading ? 'Verifying...' : 'Verify & Login'}
                    </button>
                  </div>
                </form>
              )}

              <div className="mt-4 text-center text-xs text-slate-500">
                New client?{' '}
                <button
                  type="button"
                  onClick={() => openRegister()}
                  className="font-semibold text-blue-900 hover:underline"
                >
                  Register with GST, PAN, Aadhaar & Udyam
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CLIENT REGISTRATION MODAL (Basic Details + 4 KYC Uploads) */}
      {authModal === 'register' && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Client Registration"
        >
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Client Registration & KYC Upload</h2>
                <p className="text-xs text-slate-500">
                  Upload GST, PAN, Aadhaar & Udyam documents (PDF, JPG or PNG — max 5 MB each)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAuthModal(null)}
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close registration dialog"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-5">
              {regSuccess ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-6 text-center">
                  <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                  <h3 className="mt-3 text-base font-bold text-emerald-950">Registration Submitted</h3>
                  <p className="mt-1.5 text-sm text-emerald-800">{regSuccess}</p>
                  <button
                    type="button"
                    onClick={() => openLogin(loginEmail)}
                    className="mt-5 rounded-md bg-blue-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
                  >
                    Proceed to Email OTP Login
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRegister} className="space-y-5">
                  {/* Basic Details */}
                  <div>
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                      1. Organization & Contact Details
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Company / Firm Name *</label>
                        <input
                          required
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="e.g. Haryana Manpower Services"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Authorized Person *</label>
                        <input
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="Full name"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Official Email (for OTP Login) *</label>
                        <input
                          type="email"
                          required
                          value={regEmail}
                          onChange={(e) => setRegEmail(e.target.value)}
                          placeholder="hr@company.in"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Mobile Number *</label>
                        <input
                          required
                          value={mobile}
                          onChange={(e) => setMobile(e.target.value)}
                          placeholder="10-digit mobile"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Client Type *</label>
                        <select
                          value={clientType}
                          onChange={(e) => setClientType(e.target.value as ClientType)}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                        >
                          {CLIENT_TYPES.map((ct) => (
                            <option key={ct} value={ct}>{ct}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">Subscription Plan *</label>
                        <select
                          value={selectedPlanId}
                          onChange={(e) => setSelectedPlanId(e.target.value as PlanDef['id'])}
                          className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                        >
                          {plans.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} — {formatInr(p.priceMonthly)}/mo ({p.maxEmployees} emp)
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">City</label>
                        <input
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-700">State</label>
                        <input
                          value={stateName}
                          onChange={(e) => setStateName(e.target.value)}
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium text-slate-700">Registered Office Address</label>
                        <input
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          placeholder="Plot / Sector / Landmark"
                          className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Statutory Numbers & KYC File Uploads */}
                  <div className="border-t border-slate-200 pt-4">
                    <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                      2. Statutory Numbers & Mandatory KYC Documents
                    </h3>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        {
                          label: 'GST Number',
                          fileLabel: 'GST Certificate *',
                          value: gstNumber,
                          setValue: setGstNumber,
                          placeholder: '06ABCDE1234F1Z5',
                          file: gstFile,
                          setFile: setGstFile,
                        },
                        {
                          label: 'PAN Number',
                          fileLabel: 'PAN Card *',
                          value: panNumber,
                          setValue: setPanNumber,
                          placeholder: 'ABCDE1234F',
                          file: panFile,
                          setFile: setPanFile,
                        },
                        {
                          label: 'Aadhaar Number',
                          fileLabel: 'Aadhaar Card *',
                          value: aadhaarNumber,
                          setValue: setAadhaarNumber,
                          placeholder: 'XXXX XXXX XXXX',
                          file: aadhaarFile,
                          setFile: setAadhaarFile,
                        },
                        {
                          label: 'Udyam Registration Number',
                          fileLabel: 'Udyam Certificate *',
                          value: udyamNumber,
                          setValue: setUdyamNumber,
                          placeholder: 'UDYAM-HR-00-0000000',
                          file: udyamFile,
                          setFile: setUdyamFile,
                        },
                      ].map((doc) => (
                        <div key={doc.label} className="rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                          <label className="block text-xs font-semibold text-slate-700">{doc.label}</label>
                          <input
                            value={doc.value}
                            onChange={(e) => doc.setValue(e.target.value)}
                            placeholder={doc.placeholder}
                            className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                          />
                          <label className="flex cursor-pointer items-center justify-between gap-2 rounded-md border border-dashed border-slate-300 bg-white px-2.5 py-2 text-xs hover:border-blue-900">
                            <span className="flex items-center gap-1.5 truncate text-slate-600">
                              <Upload className="h-3.5 w-3.5 shrink-0 text-blue-900" />
                              <span className="truncate">{doc.file ? doc.file.name : doc.fileLabel}</span>
                            </span>
                            <span className="shrink-0 font-semibold text-blue-900">
                              {doc.file ? 'Change' : 'Upload'}
                            </span>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                              className="sr-only"
                              onChange={(e) => doc.setFile(e.target.files?.[0] || null)}
                            />
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>

                  {regError && (
                    <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {regError}
                    </div>
                  )}

                  <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4">
                    <button
                      type="button"
                      onClick={() => setAuthModal(null)}
                      className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={regLoading}
                      className="rounded-md bg-blue-900 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                    >
                      {regLoading ? 'Uploading & Registering...' : 'Submit Registration & KYC'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
