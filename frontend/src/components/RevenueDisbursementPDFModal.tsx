import { useState, useRef } from 'react';
import { X, Plus, Download, Trash2, ChevronDown, ChevronUp } from 'lucide-react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { transactionsApi } from '../lib/api';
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

export default function RevenueDisbursementPDFModal({
  isOpen,
  onClose,
  recipients,
}: RevenueDisbursementPDFModalProps) {
  // ── Months ────────────────────────────────────────────────────────────────
  const [months, setMonths] = useState<string[]>([]);
  const [newMonth, setNewMonth] = useState('');
  const [monthlyData, setMonthlyData] = useState<Record<string, number>>({});

  // ── Balance Previous Year ─────────────────────────────────────────────────
  const [balancePrevYear, setBalancePrevYear] = useState<Record<string, string>>({});

  // ── Disbursement rows ─────────────────────────────────────────────────────
  const [disbursementRows, setDisbursementRows] = useState<DisbursementRow[]>([]);
  const [newDisbLabel, setNewDisbLabel] = useState('');

  // ── Signatories ───────────────────────────────────────────────────────────
  const [certifiedBy, setCertifiedBy] = useState('LORNA D. OGAO - OGAO');
  const [certifiedTitle, setCertifiedTitle] = useState('Disbursing Officer/School Treasurer');
  const [auditedBy, setAuditedBy] = useState('TESSIE B. LUMANTAO');
  const [auditedTitle, setAuditedTitle] = useState('School Audit Committee');
  const [approvedBy, setApprovedBy] = useState('DANTE GI SISTO');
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

  // ── Helpers ───────────────────────────────────────────────────────────────
  const addMonth = () => {
    if (newMonth && !months.includes(newMonth)) {
      setMonths(prev => [...prev, newMonth].sort());
      setNewMonth('');
    }
  };

  const removeMonth = (m: string) => setMonths(months.filter(x => x !== m));

  const addDisbursementRow = () => {
    if (!newDisbLabel.trim()) return;
    const newRow: DisbursementRow = {
      id: Date.now().toString(),
      label: newDisbLabel.trim(),
      amounts: {},
    };
    setDisbursementRows(prev => [...prev, newRow]);
    setNewDisbLabel('');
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

  // Convert balancePrevYear string inputs → numbers for the template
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
      // 1. Fetch monthly income data
      const data: Record<string, number> = {};
      for (const m of months) {
        const res = await transactionsApi.collectionSummary(undefined, m);
        data[m] = res.total_collected ?? res.total_canteen ?? 0;
      }
      setMonthlyData(data);

      // 2. Wait for React to render hidden template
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

          if (canvas.width === 0 || canvas.height === 0) {
            throw new Error('Canvas is empty — the template could not be rendered.');
          }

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

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[92vh]">

        {/* ── Modal Header ── */}
        <div className="flex justify-between items-center p-6 border-b border-gray-100 shrink-0">
          <div>
            <h2 className="text-lg font-bold text-gray-900">Export Utilization PDF</h2>
            <p className="text-xs text-gray-500 mt-1">
              Generate a Statement of Receipts and Utilizations/Disbursements of Net Income.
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
                className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D]"
              />
              <button
                onClick={addMonth}
                className="px-4 py-2 bg-[#006B4D] text-white rounded-lg hover:bg-[#00523b] font-semibold text-sm transition-colors flex items-center"
              >
                <Plus className="h-4 w-4 mr-1" /> Add
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {months.length === 0 ? (
                <p className="text-xs text-gray-400 italic">No months added yet.</p>
              ) : (
                months.map(m => (
                  <div key={m} className="bg-gray-100 border border-gray-200 rounded-md px-3 py-1.5 flex items-center text-xs font-bold text-gray-700">
                    {new Date(m + '-01T00:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    <button onClick={() => removeMonth(m)} className="ml-2 text-gray-400 hover:text-red-500">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </section>

          <hr className="border-gray-100" />

          {/* ── BALANCE PREVIOUS YEAR ── */}
          <section className="space-y-3">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Balance Previous Year / Month
              <span className="text-gray-400 font-normal normal-case ml-1">(enter ₱ amount per fund column)</span>
            </h3>
            {recipients.length === 0 ? (
              <p className="text-xs text-gray-400 italic">No fund recipients configured.</p>
            ) : (
              <div className="grid gap-3" style={{ gridTemplateColumns: `repeat(${Math.min(recipients.length, 3)}, 1fr)` }}>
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
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">
              Utilizations / Disbursements
              <span className="text-gray-400 font-normal normal-case ml-1">(enter ₱ amount per fund column)</span>
            </h3>

            {/* Add new row */}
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
                onClick={addDisbursementRow}
                disabled={!newDisbLabel.trim()}
                className="px-4 py-2 bg-[#006B4D] text-white rounded-lg hover:bg-[#00523b] font-semibold text-sm transition-colors flex items-center disabled:opacity-40"
              >
                <Plus className="h-4 w-4 mr-1" /> Add Expense
              </button>
            </div>

            {/* Expense rows */}
            {disbursementRows.length === 0 ? (
              <p className="text-xs text-gray-400 italic">No expenses added yet. Click "Add Expense" to begin.</p>
            ) : (
              <div className="space-y-4">
                {disbursementRows.map(row => (
                  <div key={row.id} className="border border-gray-200 rounded-xl p-4 space-y-3 bg-gray-50/50">
                    <div className="flex justify-between items-center">
                      <span className="text-xs font-bold text-gray-800">{row.label}</span>
                      <button
                        onClick={() => removeDisbursementRow(row.id)}
                        className="text-gray-400 hover:text-red-500 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div
                      className="grid gap-3"
                      style={{ gridTemplateColumns: `repeat(${Math.min(recipients.length, 3)}, 1fr)` }}
                    >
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
                              value={row.amounts[String(r.id)] ?? ''}
                              onChange={e =>
                                updateDisbursementAmount(row.id, String(r.id), e.target.value)
                              }
                              className="w-full pl-6 pr-3 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D]"
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Row total preview */}
                    <div className="flex justify-end">
                      <span className="text-[10px] text-gray-500 font-semibold">
                        Row Total: ₱
                        {recipients
                          .reduce((s, r) => s + (row.amounts[String(r.id)] ?? 0), 0)
                          .toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                ))}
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
        <div className="p-6 border-t border-gray-100 flex justify-end space-x-3 shrink-0 bg-gray-50 rounded-b-2xl">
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
