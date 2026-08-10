import { useState, useRef, useEffect } from 'react';
import { X, Plus, Download, Trash2, ChevronDown, ChevronUp, TrendingDown, AlertCircle, CheckCircle2 } from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { transactionsApi, expensesApi } from '../lib/api';
import RevenueDisbursementPDFTemplate from './RevenueDisbursementPDFTemplate';
import type { DisbursementRow } from './RevenueDisbursementPDFTemplate';

interface Recipient {
  id: string | number;
  name: string;
  percentage: number;
}

interface RevenueDisbursementPDFModalProps {
  isOpen: boolean;
  onClose: () => void;
  recipients: Recipient[];
}

const fmt = (n: number) =>
  n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function RevenueDisbursementPDFModal({
  isOpen,
  onClose,
  recipients,
}: RevenueDisbursementPDFModalProps) {
  // ── Months ────────────────────────────────────────────────────────────────
  const [months, setMonths] = useState<string[]>([]);
  const [newMonth, setNewMonth] = useState('');
  const [monthlyData, setMonthlyData] = useState<Record<string, number>>({});
  // Total expenses from the Expenses tab, keyed by month ("YYYY-MM")
  const [monthlyExpenses, setMonthlyExpenses] = useState<Record<string, number>>({});
  const [fetchingMonths, setFetchingMonths] = useState<Set<string>>(new Set());

  // ── Balance Previous Year ─────────────────────────────────────────────────
  const [balancePrevYear, setBalancePrevYear] = useState<Record<string, string>>({});

  // ── Disbursement rows ─────────────────────────────────────────────────────
  const [disbursementRows, setDisbursementRows] = useState<DisbursementRow[]>([]);
  const [newDisbLabel, setNewDisbLabel] = useState('');

  // ── Signatories ───────────────────────────────────────────────────────────
  const [certifiedBy, setCertifiedBy] = useState('AMELITA C. LAYAM');
  const [certifiedTitle, setCertifiedTitle] = useState('Disbursing Officer/School Treasurer');
  const [auditedBy, setAuditedBy] = useState('LUCILDA GAPE');
  const [auditedTitle, setAuditedTitle] = useState('School Audit Committee');
  const [approvedBy, setApprovedBy] = useState('DANTE G. SISTO');
  const [approvedTitle, setApprovedTitle] = useState('School Principal II');

  // ── Document settings ─────────────────────────────────────────────────────
  const [schoolYear, setSchoolYear] = useState('2025-2026');
  const [asOfLabel, setAsOfLabel] = useState('JULY 2025');
  const [schoolName, setSchoolName] = useState('LUMBIA CENTRAL SCHOOL');
  const [schoolAddress, setSchoolAddress] = useState('F. Delima St., Lumbia, Cagayan de Oro City');
  const [schoolContact, setSchoolContact] = useState('Lumbia.cs@gmail.com | 09175275969');
  const [schoolId, setSchoolId] = useState('127977');

  // ── UI state ──────────────────────────────────────────────────────────────
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showSignatories, setShowSignatories] = useState(false);

  const pdfRef = useRef<HTMLDivElement>(null);

  // ── Auto-fetch income whenever months list changes ─────────────────────────
  useEffect(() => {
    if (months.length === 0) return;

    // Only fetch months we don't have data for yet
    const missing = months.filter(m => !(m in monthlyData));
    if (missing.length === 0) return;

    setFetchingMonths(prev => new Set([...prev, ...missing]));

    // Fetch income AND expenses for each missing month in parallel
    Promise.all(
      missing.map(async m => {
        try {
          const [incomeRes, expenseRes] = await Promise.all([
            transactionsApi.collectionSummary(undefined, m),
            expensesApi.summary({ month: m }),
          ]);
          return {
            month: m,
            income: incomeRes.total_collected ?? incomeRes.total_canteen ?? 0,
            expenses: expenseRes.total_expenses ?? 0,
          };
        } catch {
          return { month: m, income: 0, expenses: 0 };
        }
      })
    ).then(results => {
      setMonthlyData(prev => {
        const next = { ...prev };
        results.forEach(({ month, income }) => { next[month] = income; });
        return next;
      });
      setMonthlyExpenses(prev => {
        const next = { ...prev };
        results.forEach(({ month, expenses }) => { next[month] = expenses; });
        return next;
      });
      setFetchingMonths(prev => {
        const next = new Set(prev);
        missing.forEach(m => next.delete(m));
        return next;
      });
    });
  }, [months]);

  // Clean up monthlyData + monthlyExpenses when a month is removed
  useEffect(() => {
    setMonthlyData(prev => {
      const cleaned: Record<string, number> = {};
      months.forEach(m => { if (m in prev) cleaned[m] = prev[m]; });
      return cleaned;
    });
    setMonthlyExpenses(prev => {
      const cleaned: Record<string, number> = {};
      months.forEach(m => { if (m in prev) cleaned[m] = prev[m]; });
      return cleaned;
    });
  }, [months]);

  // ── Derived totals ────────────────────────────────────────────────────────
  const totalNetIncome = months.reduce((s, m) => s + (monthlyData[m] ?? 0), 0);

  /** Allocated amount per recipient from total net income */
  const getAllocated = (recipientId: string | number): number => {
    const r = recipients.find(r => String(r.id) === String(recipientId));
    return (totalNetIncome * (r?.percentage ?? 0)) / 100;
  };

  /** Balance previous year for a recipient (as number) */
  const getPrevBalance = (recipientId: string | number): number =>
    parseFloat(balancePrevYear[String(recipientId)] || '0') || 0;

  /** Total disbursed per recipient */
  const getTotalDisbursed = (recipientId: string | number): number =>
    disbursementRows.reduce((s, row) => s + (row.amounts[String(recipientId)] ?? 0), 0);

  /** Remaining balance = prevBalance + allocated − disbursed */
  const getRemaining = (recipientId: string | number): number =>
    getPrevBalance(recipientId) + getAllocated(recipientId) - getTotalDisbursed(recipientId);

  const totalDisbursedAll = recipients.reduce((s, r) => s + getTotalDisbursed(r.id), 0);
  const totalRemaining = recipients.reduce((s, r) => s + getRemaining(r.id), 0);

  /** Total expenses fetched from the Expenses tab (all selected months) */
  const totalExpensesFromAPI = months.reduce((s, m) => s + (monthlyExpenses[m] ?? 0), 0);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const addMonth = () => {
    if (newMonth && !months.includes(newMonth)) {
      setMonths(prev => [...prev, newMonth].sort());
      setNewMonth('');
    }
  };

  const removeMonth = (m: string) => setMonths(months.filter(x => x !== m));

  const addDisbursementRow = (preLabel?: string) => {
    const label = preLabel ?? newDisbLabel;
    if (!label.trim()) return;
    const newRow: DisbursementRow = {
      id: Date.now().toString(),
      label: label.trim(),
      amounts: {},
    };
    setDisbursementRows(prev => [...prev, newRow]);
    if (!preLabel) setNewDisbLabel('');
  };

  /**
   * Auto-fill: add one row per month using the actual expenses fetched from
   * the Expenses tab. Distributes the month's total expenses proportionally
   * across fund columns by their configured percentage.
   */
  const autoFillFromExpenses = () => {
    const totalPct = recipients.reduce((s, r) => s + r.percentage, 0) || 1;
    const newRows: DisbursementRow[] = months
      .filter(m => (monthlyExpenses[m] ?? 0) > 0)
      .map(m => {
        const monthLabel = new Date(m + '-01T00:00:00')
          .toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
          .toUpperCase();
        const monthTotal = monthlyExpenses[m] ?? 0;
        const amounts: Record<string, number> = {};
        recipients.forEach(r => {
          amounts[String(r.id)] = parseFloat(((monthTotal * r.percentage) / totalPct).toFixed(2));
        });
        return { id: Date.now().toString() + m, label: monthLabel, amounts };
      });
    if (newRows.length === 0) {
      alert('No expense data found for the selected months.');
      return;
    }
    setDisbursementRows(prev => [...prev, ...newRows]);
  };

  const removeDisbursementRow = (id: string) =>
    setDisbursementRows(prev => prev.filter(r => r.id !== id));

  const updateDisbursementAmount = (rowId: string, recipientId: string, value: string) => {
    setDisbursementRows(prev =>
      prev.map(row =>
        row.id === rowId
          ? { ...row, amounts: { ...row.amounts, [recipientId]: parseFloat(value) || 0 } }
          : row
      )
    );
  };

  const updateBalancePrevYear = (recipientId: string, value: string) => {
    setBalancePrevYear(prev => ({ ...prev, [recipientId]: value }));
  };

  // balancePrevYear as numbers for the template
  const balancePrevYearNums: Record<string, number> = {};
  for (const [k, v] of Object.entries(balancePrevYear)) {
    balancePrevYearNums[k] = parseFloat(v) || 0;
  }

  // ── PDF generation ────────────────────────────────────────────────────────
  const handleGenerate = async () => {
    if (months.length === 0) {
      alert('Please add at least one month.');
      return;
    }
    setIsGenerating(true);
    try {
      // Re-fetch to ensure fresh data at generation time
      const data: Record<string, number> = {};
      for (const m of months) {
        const res = await transactionsApi.collectionSummary(undefined, m);
        data[m] = res.total_collected ?? res.total_canteen ?? 0;
      }
      setMonthlyData(data);

      setTimeout(async () => {
        try {
          if (!pdfRef.current) throw new Error('Print template ref not found');

          const canvas = await html2canvas(pdfRef.current, {
            scale: 2,
            useCORS: true,
            logging: false,
            onclone: (_doc) => {
              _doc.querySelectorAll('link[rel="stylesheet"]').forEach(l => l.parentNode?.removeChild(l));
              _doc.querySelectorAll('style').forEach(s => {
                if (s.textContent && s.textContent.includes('oklch')) {
                  s.parentNode?.removeChild(s);
                }
              });
            },
          });

          if (canvas.width === 0 || canvas.height === 0)
            throw new Error('Canvas is empty — the template could not be rendered.');

          const imgData = canvas.toDataURL('image/jpeg', 0.95);
          const pdf = new jsPDF('p', 'mm', 'a4');
          const pdfPageWidth = pdf.internal.pageSize.getWidth();
          const pdfPageHeight = pdf.internal.pageSize.getHeight();
          const imgHeightMm = (canvas.height / canvas.width) * pdfPageWidth;

          if (imgHeightMm <= pdfPageHeight) {
            pdf.addImage(imgData, 'JPEG', 0, 0, pdfPageWidth, imgHeightMm);
          } else {
            const pageHeightPx = (pdfPageHeight / pdfPageWidth) * canvas.width;
            let yOffset = 0;
            while (yOffset < canvas.height) {
              const sliceH = Math.min(pageHeightPx, canvas.height - yOffset);
              const sliceCanvas = document.createElement('canvas');
              sliceCanvas.width = canvas.width;
              sliceCanvas.height = sliceH;
              const ctx = sliceCanvas.getContext('2d');
              if (ctx) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
                ctx.drawImage(canvas, 0, -yOffset);
              }
              if (yOffset > 0) pdf.addPage();
              const sliceHeightMm = (sliceH / canvas.width) * pdfPageWidth;
              pdf.addImage(sliceCanvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, pdfPageWidth, sliceHeightMm);
              yOffset += pageHeightPx;
            }
          }

          pdf.save(`Utilization_Report_${schoolYear}.pdf`);
        } catch (err) {
          console.error('PDF generation failed:', err);
          alert('Failed to generate PDF: ' + (err instanceof Error ? err.message : String(err)));
        } finally {
          setIsGenerating(false);
          onClose();
        }
      }, 600);
    } catch (err) {
      console.error('Failed to fetch monthly data:', err);
      alert('Failed to fetch data: ' + (err instanceof Error ? err.message : String(err)));
      setIsGenerating(false);
    }
  };

  if (!isOpen) return null;

  const gridCols = Math.min(recipients.length, 3);

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[92vh]">

        {/* ── Modal Header ── */}
        <div className="flex justify-between items-center p-6 border-b border-gray-100 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Export Utilization PDF</h2>
            <p className="text-xs text-gray-500 mt-1">
              Statement of Receipts and Utilizations/Disbursements of Net Income from Canteen
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* ── Scrollable Body ── */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">

          {/* ── MONTHS ── */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Included Months</h3>
            <div className="flex space-x-2">
              <input
                type="month"
                value={newMonth}
                onChange={e => setNewMonth(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addMonth()}
                className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D]"
              />
              <button
                onClick={addMonth}
                disabled={!newMonth}
                className="px-4 py-2 bg-[#006B4D] text-white rounded-lg hover:bg-[#00523b] font-semibold text-sm transition-colors flex items-center disabled:opacity-40"
              >
                <Plus className="h-4 w-4 mr-1" /> Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {months.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No months added yet.</p>
              ) : (
                months.map(m => (
                  <div key={m} className="bg-gray-100 border border-gray-200 rounded-lg px-3 py-2 flex flex-col text-xs font-bold text-gray-700">
                    <div className="flex items-center gap-2">
                      <span>{new Date(m + '-01T00:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</span>
                      {fetchingMonths.has(m) && (
                        <span className="text-[10px] text-gray-400 animate-pulse">loading…</span>
                      )}
                      <button onClick={() => removeMonth(m)} className="ml-auto text-gray-400 hover:text-red-500">
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {!fetchingMonths.has(m) && m in monthlyData && (
                      <div className="flex gap-3 mt-1">
                        <span className="text-[10px] text-emerald-600">Income: ₱{fmt(monthlyData[m])}</span>
                        <span className="text-[10px] text-red-500">Expenses: ₱{fmt(monthlyExpenses[m] ?? 0)}</span>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {/* Month-by-month summary table */}
            {months.length > 0 && months.some(m => !fetchingMonths.has(m) && m in monthlyData) && (
              <div className="overflow-x-auto rounded-xl border border-gray-200 mt-1">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="px-4 py-2.5 text-left text-[10px] font-bold text-gray-500 uppercase tracking-wider">Month</th>
                      <th className="px-4 py-2.5 text-right text-[10px] font-bold text-gray-500 uppercase tracking-wider">Net Income</th>
                      <th className="px-4 py-2.5 text-right text-[10px] font-bold text-gray-500 uppercase tracking-wider">Expenses (from tab)</th>
                      <th className="px-4 py-2.5 text-right text-[10px] font-bold text-gray-500 uppercase tracking-wider">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {months.map(m => {
                      const inc = monthlyData[m] ?? 0;
                      const exp = monthlyExpenses[m] ?? 0;
                      const bal = inc - exp;
                      return (
                        <tr key={m} className="hover:bg-gray-50">
                          <td className="px-4 py-2.5 font-semibold text-gray-700">
                            {new Date(m + '-01T00:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                          </td>
                          <td className="px-4 py-2.5 text-right font-bold text-gray-800">₱{fmt(inc)}</td>
                          <td className="px-4 py-2.5 text-right font-bold text-red-600">₱{fmt(exp)}</td>
                          <td className={`px-4 py-2.5 text-right font-extrabold ${bal >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                            ₱{fmt(bal)}
                          </td>
                        </tr>
                      );
                    })}
                    {/* Totals row */}
                    <tr className="bg-gray-50 border-t border-gray-200">
                      <td className="px-4 py-2.5 font-bold text-gray-700 text-[11px]">TOTAL</td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-gray-800">₱{fmt(totalNetIncome)}</td>
                      <td className="px-4 py-2.5 text-right font-extrabold text-red-600">₱{fmt(totalExpensesFromAPI)}</td>
                      <td className={`px-4 py-2.5 text-right font-extrabold ${totalNetIncome - totalExpensesFromAPI >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                        ₱{fmt(totalNetIncome - totalExpensesFromAPI)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* ── LIVE BALANCE SUMMARY DASHBOARD ── */}
          {months.length > 0 && recipients.length > 0 && (
            <>
              <hr className="border-gray-100" />
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider flex items-center gap-1.5">
                    <TrendingDown className="h-3.5 w-3.5 text-[#006B4D]" />
                    Live Fund Balance Tracker
                  </h3>
                  {/* Total summary row */}
                  <div className="flex items-center gap-4 text-[10px] font-bold">
                    <span className="text-gray-500">Income: <span className="text-gray-800">₱{fmt(totalNetIncome)}</span></span>
                    <span className="text-orange-500">From Expenses Tab: <span>₱{fmt(totalExpensesFromAPI)}</span></span>
                    <span className="text-red-500">Entered: <span>₱{fmt(totalDisbursedAll)}</span></span>
                    <span className={totalRemaining >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                      Balance: <span>₱{fmt(totalRemaining)}</span>
                    </span>
                  </div>
                </div>

                {/* Per-column balance cards */}
                <div
                  className="grid gap-3"
                  style={{ gridTemplateColumns: `repeat(${gridCols}, 1fr)` }}
                >
                  {recipients.map(r => {
                    const allocated = getAllocated(r.id);
                    const prevBal = getPrevBalance(r.id);
                    const disbursed = getTotalDisbursed(r.id);
                    const remaining = getRemaining(r.id);
                    const totalAvailable = prevBal + allocated;
                    const pctUsed = totalAvailable > 0 ? Math.min((disbursed / totalAvailable) * 100, 100) : 0;
                    const isOver = remaining < 0;
                    const isZero = remaining === 0 && disbursed > 0;

                    return (
                      <div
                        key={r.id}
                        className={`rounded-xl border p-3 space-y-2 transition-all ${
                          isOver
                            ? 'border-red-300 bg-red-50'
                            : isZero
                            ? 'border-emerald-300 bg-emerald-50'
                            : 'border-gray-200 bg-gray-50/60'
                        }`}
                      >
                        {/* Header */}
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">{r.name}</p>
                            <p className="text-[10px] font-bold text-gray-600">{r.percentage}%</p>
                          </div>
                          {isOver ? (
                            <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
                          ) : isZero ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                          ) : null}
                        </div>

                        {/* Progress bar */}
                        <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              isOver ? 'bg-red-500' : pctUsed > 80 ? 'bg-amber-400' : 'bg-[#006B4D]'
                            }`}
                            style={{ width: `${pctUsed}%` }}
                          />
                        </div>

                        {/* Numbers */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[9px]">
                            <span className="text-gray-500">Allocated</span>
                            <span className="font-bold text-gray-700">₱{fmt(allocated)}</span>
                          </div>
                          {prevBal !== 0 && (
                            <div className="flex justify-between text-[9px]">
                              <span className="text-gray-500">+ Prev. Balance</span>
                              <span className="font-bold text-blue-600">₱{fmt(prevBal)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-[9px]">
                            <span className="text-gray-500">− Total Expenses</span>
                            <span className="font-bold text-red-500">₱{fmt(disbursed)}</span>
                          </div>
                          <div className={`flex justify-between text-[10px] pt-1 border-t ${isOver ? 'border-red-200' : 'border-gray-200'}`}>
                            <span className="font-bold text-gray-600">Remaining</span>
                            <span className={`font-extrabold ${isOver ? 'text-red-600' : isZero ? 'text-emerald-600' : 'text-gray-900'}`}>
                              ₱{fmt(remaining)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          <hr className="border-gray-100" />

          {/* ── BALANCE PREVIOUS YEAR ── */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Balance Previous Year / Month
              <span className="text-gray-400 font-normal normal-case ml-1">(₱ amount per fund column)</span>
            </h3>
            {recipients.length === 0 ? (
              <p className="text-xs text-gray-400 italic">No fund recipients configured.</p>
            ) : (
              <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${gridCols}, 1fr)` }}>
                {recipients.map(r => (
                  <div key={r.id}>
                    <label className="text-[10px] font-bold text-gray-500 uppercase tracking-wider block mb-1">
                      {r.name} ({r.percentage}%)
                    </label>
                    <div className="relative">
                      <span className="absolute left-2.5 top-2 text-xs text-gray-400 font-bold">₱</span>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="0.00"
                        value={balancePrevYear[String(r.id)] ?? ''}
                        onChange={e => updateBalancePrevYear(String(r.id), e.target.value)}
                        className="w-full pl-6 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D]"
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <hr className="border-gray-100" />

          {/* ── DISBURSEMENT ROWS ── */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
                Utilizations / Disbursements
                <span className="text-gray-400 font-normal normal-case ml-1">(₱ amount per fund column)</span>
              </h3>
              {/* Auto-fill button — only show when we have expense data */}
              {totalExpensesFromAPI > 0 && (
                <button
                  onClick={autoFillFromExpenses}
                  className="flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold bg-orange-50 text-orange-700 border border-orange-200 rounded-lg hover:bg-orange-100 transition-colors"
                  title="Automatically create disbursement rows from actual expenses in the Expenses tab"
                >
                  <Plus className="h-3 w-3" />
                  Auto-fill from Expenses Tab (₱{fmt(totalExpensesFromAPI)})
                </button>
              )}
            </div>

            {/* Add new expense row manually */}
            <div className="flex space-x-2">
              <input
                type="text"
                placeholder="Expense label (e.g. JULY, Supplies…)"
                value={newDisbLabel}
                onChange={e => setNewDisbLabel(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addDisbursementRow()}
                className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D] placeholder:text-gray-400"
              />
              <button
                onClick={() => addDisbursementRow()}
                disabled={!newDisbLabel.trim()}
                className="px-4 py-2 bg-[#006B4D] text-white rounded-lg hover:bg-[#00523b] font-semibold text-sm transition-colors flex items-center disabled:opacity-40"
              >
                <Plus className="h-4 w-4 mr-1" /> Add Expense
              </button>
            </div>

            {disbursementRows.length === 0 ? (
              <p className="text-xs text-gray-400 italic">No expenses added yet. Click "Add Expense" to begin.</p>
            ) : (
              <div className="space-y-4">
                {disbursementRows.map((row, rowIdx) => {
                  const rowTotal = recipients.reduce((s, r) => s + (row.amounts[String(r.id)] ?? 0), 0);
                  return (
                    <div key={row.id} className="border border-gray-200 rounded-xl bg-white shadow-sm overflow-hidden">
                      {/* Row header */}
                      <div className="flex justify-between items-center px-4 py-2.5 bg-gray-50 border-b border-gray-100">
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-gray-400 bg-gray-200 rounded-full w-5 h-5 flex items-center justify-center">
                            {rowIdx + 1}
                          </span>
                          <span className="text-xs font-bold text-gray-800 uppercase">{row.label}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[10px] font-bold text-gray-500">
                            Row Total: <span className="text-gray-800">₱{fmt(rowTotal)}</span>
                          </span>
                          <button
                            onClick={() => removeDisbursementRow(row.id)}
                            className="text-gray-400 hover:text-red-500 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Per-column amount inputs */}
                      <div
                        className="p-4 grid gap-3"
                        style={{ gridTemplateColumns: `repeat(${gridCols}, 1fr)` }}
                      >
                        {recipients.map(r => {
                          const colRemaining = getRemaining(r.id);
                          const thisAmount = row.amounts[String(r.id)] ?? 0;
                          const isOver = colRemaining < 0;

                          return (
                            <div key={r.id}>
                              <div className="flex justify-between items-center mb-1">
                                <label className="text-[9px] font-bold text-gray-500 uppercase tracking-wider">
                                  {r.name} ({r.percentage}%)
                                </label>
                                {/* Mini remaining badge */}
                                {months.length > 0 && (
                                  <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-full ${
                                    isOver
                                      ? 'bg-red-100 text-red-600'
                                      : colRemaining === 0 && getTotalDisbursed(r.id) > 0
                                      ? 'bg-emerald-100 text-emerald-600'
                                      : 'bg-gray-100 text-gray-500'
                                  }`}>
                                    ₱{fmt(colRemaining)} left
                                  </span>
                                )}
                              </div>
                              <div className="relative">
                                <span className="absolute left-2.5 top-2 text-xs text-gray-400 font-bold">₱</span>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.01"
                                  placeholder="0.00"
                                  value={thisAmount === 0 ? '' : thisAmount}
                                  onChange={e =>
                                    updateDisbursementAmount(row.id, String(r.id), e.target.value)
                                  }
                                  className={`w-full pl-6 pr-3 py-1.5 border rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 ${
                                    isOver
                                      ? 'border-red-300 focus:ring-red-400 bg-red-50'
                                      : 'border-gray-200 focus:ring-[#006B4D]'
                                  }`}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}

                {/* ── Total Expenses Summary Bar ── */}
                <div className="bg-gray-900 rounded-xl p-4">
                  <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-3">Total Expenses Summary</p>
                  <div
                    className="grid gap-3"
                    style={{ gridTemplateColumns: `repeat(${gridCols}, 1fr)` }}
                  >
                    {recipients.map(r => {
                      const disbursed = getTotalDisbursed(r.id);
                      const remaining = getRemaining(r.id);
                      const isOver = remaining < 0;
                      return (
                        <div key={r.id} className="space-y-1">
                          <p className="text-[9px] font-bold text-gray-400 uppercase">{r.name}</p>
                          <p className="text-sm font-extrabold text-white">₱{fmt(disbursed)}</p>
                          <p className={`text-[9px] font-bold ${isOver ? 'text-red-400' : 'text-emerald-400'}`}>
                            {isOver ? '▲ Over by' : '▼ Remaining'}: ₱{fmt(Math.abs(remaining))}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                  <div className="mt-3 pt-3 border-t border-gray-700 flex justify-between items-center">
                    <span className="text-[10px] font-bold text-gray-400 uppercase">Grand Total Expenses</span>
                    <span className="text-base font-extrabold text-white">₱{fmt(totalDisbursedAll)}</span>
                  </div>
                </div>
              </div>
            )}
          </section>

          <hr className="border-gray-100" />

          {/* ── DOCUMENT SETTINGS (collapsible) ── */}
          <section className="space-y-3">
            <button
              onClick={() => setShowSettings(v => !v)}
              className="flex items-center justify-between w-full text-left"
            >
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Document Settings</h3>
              {showSettings ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
            </button>

            {showSettings && (
              <div className="space-y-4 pt-1">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">School Year</label>
                    <input type="text" value={schoolYear} onChange={e => setSchoolYear(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">As of (label on PDF)</label>
                    <input type="text" value={asOfLabel} onChange={e => setAsOfLabel(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" placeholder="e.g. JULY 2025" />
                  </div>
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">School Name</label>
                  <input type="text" value={schoolName} onChange={e => setSchoolName(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm font-bold" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">School Address</label>
                  <input type="text" value={schoolAddress} onChange={e => setSchoolAddress(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Contact Details</label>
                    <input type="text" value={schoolContact} onChange={e => setSchoolContact(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">School ID</label>
                    <input type="text" value={schoolId} onChange={e => setSchoolId(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* ── SIGNATORIES (collapsible) ── */}
          <section className="space-y-3">
            <button
              onClick={() => setShowSignatories(v => !v)}
              className="flex items-center justify-between w-full text-left"
            >
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Signatories</h3>
              {showSignatories ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
            </button>

            {showSignatories && (
              <div className="grid grid-cols-2 gap-4 pt-1">
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Certified By (Name)</label>
                  <input type="text" value={certifiedBy} onChange={e => setCertifiedBy(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Certified By (Title)</label>
                  <input type="text" value={certifiedTitle} onChange={e => setCertifiedTitle(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Audited By (Name)</label>
                  <input type="text" value={auditedBy} onChange={e => setAuditedBy(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Audited By (Title)</label>
                  <input type="text" value={auditedTitle} onChange={e => setAuditedTitle(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Approved By (Name)</label>
                  <input type="text" value={approvedBy} onChange={e => setApprovedBy(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                </div>
                <div>
                  <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">Approved By (Title)</label>
                  <input type="text" value={approvedTitle} onChange={e => setApprovedTitle(e.target.value)} className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm" />
                </div>
              </div>
            )}
          </section>
        </div>

        {/* ── Modal Footer ── */}
        <div className="p-6 border-t border-gray-100 flex justify-between items-center shrink-0 bg-gray-50 rounded-b-2xl">
          {/* Quick totals in footer */}
          {months.length > 0 && (
            <div className="flex items-center gap-4 text-xs font-bold">
              <span className="text-gray-500">
                Income: <span className="text-gray-800">₱{fmt(totalNetIncome)}</span>
              </span>
              <span className="text-red-500">
                Expenses: <span>₱{fmt(totalDisbursedAll)}</span>
              </span>
              <span className={totalRemaining >= 0 ? 'text-emerald-600' : 'text-red-600'}>
                Balance: <span>₱{fmt(totalRemaining)}</span>
              </span>
            </div>
          )}
          {months.length === 0 && <div />}

          <div className="flex space-x-3">
            <button
              onClick={onClose}
              className="px-5 py-2.5 border border-gray-200 text-gray-700 font-semibold rounded-lg hover:bg-white transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleGenerate}
              disabled={isGenerating || months.length === 0}
              className="px-5 py-2.5 bg-[#006B4D] hover:bg-[#00523b] text-white font-semibold rounded-lg transition-colors flex items-center disabled:opacity-50"
            >
              {isGenerating ? (
                'Generating PDF…'
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" />
                  Download PDF
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ── Hidden print template ── */}
      <div
        style={{
          position: 'fixed',
          top: '100vh',
          left: 0,
          width: '794px',
          backgroundColor: '#ffffff',
          color: '#000000',
          zIndex: -1,
          pointerEvents: 'none',
        }}
      >
        <div ref={pdfRef} style={{ width: '794px', backgroundColor: '#ffffff', color: '#000000' }}>
          <RevenueDisbursementPDFTemplate
            recipients={recipients}
            months={months}
            monthlyData={monthlyData}
            balancePrevYear={balancePrevYearNums}
            disbursementRows={disbursementRows}
            schoolYear={schoolYear}
            asOfLabel={asOfLabel}
            schoolName={schoolName}
            schoolAddress={schoolAddress}
            schoolContact={schoolContact}
            schoolId={schoolId}
            certifiedBy={certifiedBy}
            certifiedTitle={certifiedTitle}
            auditedBy={auditedBy}
            auditedTitle={auditedTitle}
            approvedBy={approvedBy}
            approvedTitle={approvedTitle}
          />
        </div>
      </div>
    </div>
  );
}
