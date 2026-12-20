import React from 'react';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import { usePayroll } from '../../context/PayrollContext';
import { computeInvoiceTotals } from '../../utils/payrollEngine';
import {
  formatDateIN,
  formatINR,
  getMonthLabel,
  numberToIndianWords,
} from '../../utils/formatters';
import { exportInvoiceExcel } from '../../utils/excelExport';
import { exportInvoicePdf } from '../../utils/pdfExport';
import { PageHeader } from '../ui/PageHeader';

export const InvoiceView: React.FC = () => {
  const { state, payrollRows, activeClient, updateInvoiceSettings, notify } =
    usePayroll();
  const invSettings = state.invoiceSettings;
  const inv = computeInvoiceTotals(payrollRows, invSettings);
  const client = activeClient || state.clients[0];
  const monthLabel = getMonthLabel(state.selectedMonth);

  const lineItems: { sr: number; desc: string; sac: string; qty: string; amt: number }[] = [
    {
      sr: 1,
      desc: `Gross Wages & Salaries for Deployed Manpower (${monthLabel})`,
      sac: client?.sacCode || '998513',
      qty: `${inv.headcount} emp / ${inv.paidDays} days`,
      amt: inv.grossWages,
    },
  ];
  let sr = 2;
  if (invSettings.includeReimbursablePf) {
    lineItems.push({
      sr: sr++,
      desc: 'Employer PF Contribution (EPF A/c 01, EPS A/c 10, Admin & EDLI)',
      sac: client?.sacCode || '998513',
      qty: 'Actuals',
      amt: inv.reimbPf,
    });
  }
  if (invSettings.includeReimbursableEsic) {
    lineItems.push({
      sr: sr++,
      desc: 'Employer ESIC Contribution @ 3.25%',
      sac: client?.sacCode || '998513',
      qty: 'Actuals',
      amt: inv.reimbEsic,
    });
  }
  if (invSettings.includeReimbursableLwf) {
    lineItems.push({
      sr: sr++,
      desc: `Employer Haryana LWF Contribution (HLWB ${state.company.lwfCapYear} Cap)`,
      sac: client?.sacCode || '998513',
      qty: 'Actuals',
      amt: inv.reimbLwf,
    });
  }
  if (invSettings.includeBonusProvision) {
    lineItems.push({
      sr: sr++,
      desc: 'Statutory Bonus Provision (Payment of Bonus Act)',
      sac: client?.sacCode || '998513',
      qty: '8.33%',
      amt: inv.reimbBonus,
    });
  }
  if (invSettings.includeGratuityProvision) {
    lineItems.push({
      sr: sr++,
      desc: 'Gratuity Provision (15/26/12 ≈ 4.81%)',
      sac: client?.sacCode || '998513',
      qty: '4.81%',
      amt: inv.reimbGratuity,
    });
  }
  lineItems.push({
    sr: sr++,
    desc: `Contractor Service Charge @ ${invSettings.serviceChargePercent}%`,
    sac: client?.sacCode || '998513',
    qty: `${invSettings.serviceChargePercent}%`,
    amt: inv.serviceChargeAmount,
  });

  return (
    <div>
      <PageHeader
        title="GST Tax Invoice — Manpower Billing"
        meta={`Invoice ${invSettings.invoiceNo} · ${monthLabel} · SAC ${client?.sacCode || '998513'} · Grand Total ${formatINR(inv.grandTotal)}`}
        actions={
          <>
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Printer className="h-4 w-4 text-slate-500" /> Print A4
            </button>
            <button
              onClick={() => {
                exportInvoicePdf(payrollRows, state.company, client, invSettings, state.selectedMonth);
                notify('Downloaded GST Tax Invoice PDF.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <FileDown className="h-4 w-4 text-slate-500" /> PDF
            </button>
            <button
              onClick={() => {
                exportInvoiceExcel(payrollRows, state.company, client, invSettings, state.selectedMonth);
                notify('Downloaded GST Tax Invoice Excel.');
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <FileSpreadsheet className="h-4 w-4" /> Excel
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Controls Panel */}
        <div className="no-print xl:col-span-4 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2">
              Invoice Configuration
            </h2>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Invoice Number</span>
              <input
                value={invSettings.invoiceNo}
                onChange={(e) => updateInvoiceSettings({ invoiceNo: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-sm focus:border-blue-900 focus:outline-none"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Invoice Date</span>
                <input
                  type="date"
                  value={invSettings.invoiceDate}
                  onChange={(e) => updateInvoiceSettings({ invoiceDate: e.target.value })}
                  className="w-full rounded-md border border-slate-300 px-2 py-1.5 font-mono text-xs focus:border-blue-900 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-slate-600">Service Charge %</span>
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  value={invSettings.serviceChargePercent}
                  onChange={(e) =>
                    updateInvoiceSettings({ serviceChargePercent: Number(e.target.value) || 0 })
                  }
                  className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 font-mono text-sm tabular-nums focus:border-blue-900 focus:outline-none"
                />
              </label>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-slate-600">Place of Supply</span>
              <input
                value={invSettings.placeOfSupply}
                onChange={(e) => updateInvoiceSettings({ placeOfSupply: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-blue-900 focus:outline-none"
              />
            </label>
            <div>
              <span className="mb-1 block text-xs font-medium text-slate-600">GST Tax Type</span>
              <div className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
                <button
                  onClick={() => updateInvoiceSettings({ gstType: 'CGST_SGST' })}
                  className={`flex-1 rounded py-1.5 text-xs font-semibold ${
                    invSettings.gstType === 'CGST_SGST'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  CGST 9% + SGST 9%
                </button>
                <button
                  onClick={() => updateInvoiceSettings({ gstType: 'IGST' })}
                  className={`flex-1 rounded py-1.5 text-xs font-semibold ${
                    invSettings.gstType === 'IGST'
                      ? 'bg-blue-900 text-white'
                      : 'text-slate-600'
                  }`}
                >
                  IGST 18%
                </button>
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 space-y-2">
              <div className="text-xs font-semibold text-slate-700">Reimbursable Heads</div>
              {[
                { key: 'includeReimbursablePf', label: 'Employer PF Contribution' },
                { key: 'includeReimbursableEsic', label: 'Employer ESIC (3.25%)' },
                { key: 'includeReimbursableLwf', label: 'Employer Haryana LWF' },
                { key: 'includeBonusProvision', label: 'Statutory Bonus Provision' },
                { key: 'includeGratuityProvision', label: 'Gratuity Provision (4.81%)' },
                { key: 'includeServiceChargeOnStatutory', label: 'Apply Service % on Statutory too' },
              ].map((t) => (
                <label
                  key={t.key}
                  className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(invSettings[t.key as keyof typeof invSettings])}
                    onChange={(e) =>
                      updateInvoiceSettings({ [t.key]: e.target.checked })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-900"
                  />
                  {t.label}
                </label>
              ))}
            </div>

            <label className="block pt-2">
              <span className="mb-1 block text-xs font-medium text-slate-600">Invoice Terms / Notes</span>
              <textarea
                rows={3}
                value={invSettings.notes}
                onChange={(e) => updateInvoiceSettings({ notes: e.target.value })}
                className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs focus:border-blue-900 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Live A4 Invoice Preview */}
        <div className="xl:col-span-8">
          <div className="a4-preview-portrait print-page-portrait mx-auto p-6 sm:p-8 text-xs">
            <div className="flex items-start justify-between border-b-2 border-blue-900 pb-4">
              <div>
                <div className="font-display text-xl font-bold text-slate-900">
                  {state.company.name}
                </div>
                <div className="text-slate-600 mt-0.5">
                  {state.company.address}, {state.company.city}, {state.company.state} - {state.company.pincode}
                </div>
                <div className="font-mono text-[11px] text-slate-500 mt-1">
                  GSTIN: {state.company.gstin} · PAN: {state.company.pan} · CLRA: {state.company.clraLicenseNo}
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-display text-base font-extrabold tracking-wide text-blue-900">
                  TAX INVOICE
                </div>
                <div className="font-mono text-xs text-slate-700 mt-1">
                  No: <strong>{invSettings.invoiceNo}</strong>
                </div>
                <div className="font-mono text-[11px] text-slate-500">
                  Date: {formatDateIN(invSettings.invoiceDate)}
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 rounded border border-slate-300 p-3">
              <div>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  Bill To (Principal Employer)
                </div>
                <div className="mt-1 font-semibold text-slate-900">
                  {client?.principalEmployer || 'Client'}
                </div>
                <div className="text-slate-600">
                  {client?.address}, {client?.city}, {client?.state}
                </div>
                <div className="font-mono text-[11px] text-slate-700 mt-1">
                  GSTIN: {client?.gstin || '—'} · State Code: {client?.stateCode || '06'}
                </div>
              </div>
              <div className="border-l border-slate-200 pl-4 space-y-1 text-[11px]">
                <div>Billing Month: <strong>{monthLabel}</strong></div>
                <div>Work Order: <span className="font-mono">{client?.workOrderNo || '—'}</span></div>
                <div>Contract Period: {client?.contractPeriod || '—'}</div>
                <div>Place of Supply: {invSettings.placeOfSupply}</div>
                <div>SAC Code: <span className="font-mono">{client?.sacCode || '998513'}</span></div>
              </div>
            </div>

            <table className="mt-5 w-full border-collapse border border-slate-300">
              <thead>
                <tr className="bg-blue-900 text-white text-[11px]">
                  <th className="border border-blue-900 px-2.5 py-2 text-center w-10">Sr</th>
                  <th className="border border-blue-900 px-3 py-2 text-left">Description of Services</th>
                  <th className="border border-blue-900 px-2.5 py-2 text-center w-20">SAC</th>
                  <th className="border border-blue-900 px-2.5 py-2 text-center w-28">Basis / Qty</th>
                  <th className="border border-blue-900 px-3 py-2 text-right w-28">Amount (INR)</th>
                </tr>
              </thead>
              <tbody>
                {lineItems.map((item) => (
                  <tr key={item.sr} className="border-b border-slate-200">
                    <td className="border-r border-slate-200 px-2.5 py-2.5 text-center font-mono">{item.sr}</td>
                    <td className="border-r border-slate-200 px-3 py-2.5 font-medium text-slate-900">{item.desc}</td>
                    <td className="border-r border-slate-200 px-2.5 py-2.5 text-center font-mono text-slate-600">{item.sac}</td>
                    <td className="border-r border-slate-200 px-2.5 py-2.5 text-center text-slate-600">{item.qty}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums font-semibold">{formatINR(item.amt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
              <div className="flex-1 space-y-2 text-[11px]">
                <div>
                  <span className="text-slate-500">Amount Chargeable (in words):</span>
                  <div className="font-semibold text-slate-900 mt-0.5">
                    {numberToIndianWords(inv.grandTotal)}
                  </div>
                </div>
                <div className="rounded border border-slate-200 bg-slate-50 p-2.5 font-mono text-[10.5px]">
                  <div className="font-sans font-semibold text-slate-700 mb-0.5">Bank Details for NEFT / RTGS</div>
                  <div>{state.company.bankName} · Branch: {state.company.bankBranch}</div>
                  <div>A/C: {state.company.bankAccount} · IFSC: {state.company.ifsc}</div>
                </div>
              </div>

              <table className="w-full sm:w-72 border-collapse border border-slate-300 text-xs font-mono tabular-nums">
                <tbody>
                  <tr className="border-b border-slate-200">
                    <td className="px-3 py-1.5 font-sans text-slate-700">Taxable Value</td>
                    <td className="px-3 py-1.5 text-right font-semibold">{formatINR(inv.taxableValue)}</td>
                  </tr>
                  {invSettings.gstType === 'CGST_SGST' ? (
                    <>
                      <tr className="border-b border-slate-200">
                        <td className="px-3 py-1.5 font-sans text-slate-700">CGST @ {invSettings.gstRate / 2}%</td>
                        <td className="px-3 py-1.5 text-right">{formatINR(inv.cgst)}</td>
                      </tr>
                      <tr className="border-b border-slate-200">
                        <td className="px-3 py-1.5 font-sans text-slate-700">SGST @ {invSettings.gstRate / 2}%</td>
                        <td className="px-3 py-1.5 text-right">{formatINR(inv.sgst)}</td>
                      </tr>
                    </>
                  ) : (
                    <tr className="border-b border-slate-200">
                      <td className="px-3 py-1.5 font-sans text-slate-700">IGST @ {invSettings.gstRate}%</td>
                      <td className="px-3 py-1.5 text-right">{formatINR(inv.igst)}</td>
                    </tr>
                  )}
                  <tr className="bg-blue-50 text-blue-950 font-bold">
                    <td className="px-3 py-2 font-sans">GRAND TOTAL</td>
                    <td className="px-3 py-2 text-right text-sm">{formatINR(inv.grandTotal)}</td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="mt-8 flex items-end justify-between border-t border-slate-200 pt-4 text-[11px]">
              <div className="max-w-sm text-slate-600">
                <div className="font-semibold text-slate-800">Declaration &amp; Terms</div>
                <p className="mt-0.5">{invSettings.notes}</p>
              </div>
              <div className="text-right shrink-0">
                <div className="font-semibold text-slate-900">For {state.company.name}</div>
                <div className="h-12" />
                <div className="border-t border-slate-400 pt-1 text-slate-700">
                  {state.company.signatoryName} · {state.company.signatoryDesignation}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
