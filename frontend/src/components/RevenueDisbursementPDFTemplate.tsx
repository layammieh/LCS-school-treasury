import React from 'react';
import depedLogo from '../assets/deped_logo.png';
import lumbiaLogo from '../assets/lumbia_logo.png';

interface Recipient {
  id: string | number;
  name: string;
  percentage: number;
}

/** A single expense/disbursement row entered by the user */
export interface DisbursementRow {
  id: string;
  label: string;
  /** amount per recipient column, keyed by recipient id (string) */
  amounts: Record<string, number>;
}

interface RevenueDisbursementPDFTemplateProps {
  recipients: Recipient[];
  months: string[];
  /** total canteen income per month key ("YYYY-MM") */
  monthlyData: Record<string, number>;
  /** Balance Previous Year row — one value per recipient id */
  balancePrevYear: Record<string, number>;
  disbursementRows: DisbursementRow[];
  schoolYear: string;
  asOfLabel: string; // e.g. "JULY 2023"
  schoolName: string;
  schoolAddress: string;
  schoolContact: string;
  schoolId: string;
  certifiedBy: string;
  certifiedTitle: string;
  auditedBy: string;
  auditedTitle: string;
  approvedBy: string;
  approvedTitle: string;
}

const PAGE_WIDTH = 794;
const PAGE_PADDING = 28;

export default function RevenueDisbursementPDFTemplate({
  recipients,
  months,
  monthlyData,
  balancePrevYear,
  disbursementRows,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  schoolYear: _schoolYear,
  asOfLabel,
  schoolName,
  schoolAddress,
  schoolContact,
  schoolId,
  certifiedBy,
  certifiedTitle,
  auditedBy,
  auditedTitle,
  approvedBy,
  approvedTitle,
}: RevenueDisbursementPDFTemplateProps) {
  const fmt = (n: number) =>
    n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  // ── Totals ────────────────────────────────────────────────────────────────
  /** Total net income across all selected months */
  const totalNetIncome = months.reduce((s, m) => s + (monthlyData[m] ?? 0), 0);

  /** Allocated amount per recipient from net income */
  const allocatedPerRecipient = (recipientId: string | number): number => {
    return (totalNetIncome * (recipients.find(r => String(r.id) === String(recipientId))?.percentage ?? 0)) / 100;
  };

  /** Total disbursed per recipient across all disbursement rows */
  const totalDisbursedPerRecipient = (recipientId: string | number): number =>
    disbursementRows.reduce((s, row) => s + (row.amounts[String(recipientId)] ?? 0), 0);

  /** Fund balance per recipient = balancePrevYear + allocated − disbursed */
  const fundBalance = (recipientId: string | number): number => {
    const prevBalance = balancePrevYear[String(recipientId)] ?? 0;
    return prevBalance + allocatedPerRecipient(recipientId) - totalDisbursedPerRecipient(recipientId);
  };

  const totalAllocated = recipients.reduce((s, r) => s + allocatedPerRecipient(r.id), 0);
  const totalDisbursedAll = recipients.reduce((s, r) => s + totalDisbursedPerRecipient(r.id), 0);
  const totalFundBalance = recipients.reduce((s, r) => s + fundBalance(r.id), 0);

  // ── Styles ────────────────────────────────────────────────────────────────
  const pageStyle: React.CSSProperties = {
    width: `${PAGE_WIDTH}px`,
    minHeight: '1123px',
    padding: `${PAGE_PADDING}px`,
    boxSizing: 'border-box',
    fontFamily: '"Arial", "Helvetica Neue", "sans-serif"',
    color: '#000000',
    backgroundColor: '#ffffff',
    fontSize: '9px',
    lineHeight: '1.4',
  };

  const cell: React.CSSProperties = {
    border: '1px solid #000000',
    padding: '3px 5px',
    color: '#000000',
    backgroundColor: '#ffffff',
    verticalAlign: 'middle',
  };

  const headerCell: React.CSSProperties = {
    ...cell,
    fontWeight: 'bold',
    textAlign: 'center',
    backgroundColor: '#ffffff',
    wordBreak: 'break-word',
    whiteSpace: 'normal',
  };

  const numCell: React.CSSProperties = {
    ...cell,
    textAlign: 'right',
  };

  const boldNumCell: React.CSSProperties = {
    ...numCell,
    fontWeight: 'bold',
  };

  const totalRowCell: React.CSSProperties = {
    ...cell,
    fontWeight: 'bold',
    backgroundColor: '#f0f0f0',
    textAlign: 'right',
  };

  const totalRowLabelCell: React.CSSProperties = {
    ...cell,
    fontWeight: 'bold',
    backgroundColor: '#f0f0f0',
  };

  const balanceRowCell: React.CSSProperties = {
    ...cell,
    fontWeight: 'bold',
    backgroundColor: '#fff799',
    textAlign: 'right',
  };

  const balanceRowLabelCell: React.CSSProperties = {
    ...cell,
    fontWeight: 'bold',
    backgroundColor: '#fff799',
  };

  const colCount = recipients.length;
  // col widths: Month | Net Income | [recipients] | TOTAL
  const labelColW = 14;
  const netIncomeColW = 12;
  const recipientColW = Math.floor(62 / Math.max(colCount, 1));
  const totalColW = 100 - labelColW - netIncomeColW - colCount * recipientColW;

  return (
    <div style={pageStyle}>
      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '8px' }}>
        <img
          src={depedLogo}
          alt="DepEd Logo"
          style={{ width: '56px', height: '56px', objectFit: 'contain', flexShrink: 0 }}
        />
        <div style={{ flex: 1, fontSize: '9px', lineHeight: '1.5' }}>
          <div>Department of Education</div>
          <div style={{ fontWeight: 'bold' }}>Name of School: {schoolName.toUpperCase()}</div>
          <div style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>
            STATEMENT OF RECEIPTS AND UTILIZATIONS/DISBURSEMENTS OF NET INCOME FROM CANTEEN
          </div>
          <div>As of {asOfLabel}</div>
        </div>
      </div>

      {/* ── Main Table ── */}
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          fontSize: '8px',
          marginBottom: '6px',
        }}
      >
        <colgroup>
          <col style={{ width: `${labelColW}%` }} />
          <col style={{ width: `${netIncomeColW}%` }} />
          {recipients.map(r => (
            <col key={r.id} style={{ width: `${recipientColW}%` }} />
          ))}
          <col style={{ width: `${totalColW}%` }} />
        </colgroup>

        {/* ── THEAD ── */}
        <thead>
          <tr>
            <th rowSpan={2} style={{ ...headerCell, verticalAlign: 'middle' }}>
              Month
            </th>
            <th rowSpan={2} style={{ ...headerCell, verticalAlign: 'middle' }}>
              Total Net Income from Canteen
            </th>
            {recipients.map(r => (
              <th key={r.id} style={{ ...headerCell, textTransform: 'uppercase' }}>
                {r.name}
              </th>
            ))}
            <th rowSpan={2} style={{ ...headerCell, verticalAlign: 'middle' }}>
              TOTAL
            </th>
          </tr>
          <tr>
            {recipients.map(r => (
              <th key={`pct-${r.id}`} style={{ ...headerCell }}>
                {r.percentage}%
              </th>
            ))}
          </tr>
        </thead>

        {/* ── TBODY — Receipts ── */}
        <tbody>
          {/* Balance Previous Year row */}
          <tr>
            <td style={{ ...cell, fontSize: '7px' }}>Balance Previous Year/MONTH</td>
            <td style={numCell}></td>
            {recipients.map(r => (
              <td key={`prev-${r.id}`} style={numCell}>
                {(balancePrevYear[String(r.id)] ?? 0) !== 0
                  ? fmt(balancePrevYear[String(r.id)] ?? 0)
                  : ''}
              </td>
            ))}
            <td style={boldNumCell}>
              {fmt(recipients.reduce((s, r) => s + (balancePrevYear[String(r.id)] ?? 0), 0))}
            </td>
          </tr>

          {/* Total Net Income from canteen */}
          <tr>
            <td style={{ ...cell, fontWeight: 'bold', fontSize: '7px' }}>Total Net Income from canteen</td>
            <td style={{ ...numCell, fontWeight: 'bold' }}>{fmt(totalNetIncome)}</td>
            {recipients.map(r => (
              <td key={`tni-${r.id}`} style={{ ...numCell, fontWeight: 'bold' }}>
                {fmt(allocatedPerRecipient(r.id))}
              </td>
            ))}
            <td style={{ ...numCell, fontWeight: 'bold' }}>{fmt(totalNetIncome)}</td>
          </tr>

          {/* Monthly income rows */}
          {months.map(m => {
            const monthDate = new Date(m + '-01T00:00:00');
            const monthName = monthDate.toLocaleDateString('en-US', { month: 'long' }).toUpperCase();
            const total = monthlyData[m] ?? 0;
            return (
              <tr key={m}>
                <td style={{ ...cell, fontWeight: 'bold' }}>{monthName}</td>
                <td style={numCell}>{fmt(total)}</td>
                {recipients.map(r => (
                  <td key={`${m}-${r.id}`} style={numCell}>
                    {fmt((total * r.percentage) / 100)}
                  </td>
                ))}
                <td style={boldNumCell}>{fmt(total)}</td>
              </tr>
            );
          })}

          {/* Empty filler rows */}
          {[...Array(Math.max(0, 5 - months.length))].map((_, i) => (
            <tr key={`empty-${i}`}>
              <td style={cell}>&nbsp;</td>
              <td style={numCell}></td>
              {recipients.map(r => <td key={`e-${i}-${r.id}`} style={numCell}></td>)}
              <td style={numCell}></td>
            </tr>
          ))}

          {/* TOTAL row */}
          <tr>
            <td style={totalRowLabelCell}>TOTAL</td>
            <td style={totalRowCell}>{fmt(totalNetIncome)}</td>
            {recipients.map(r => (
              <td key={`tot-${r.id}`} style={totalRowCell}>
                {fmt(allocatedPerRecipient(r.id))}
              </td>
            ))}
            <td style={totalRowCell}>{fmt(totalAllocated)}</td>
          </tr>
        </tbody>
      </table>

      {/* ── Utilizations / Disbursements Section ── */}
      <div style={{ fontWeight: 'bold', fontSize: '9px', marginBottom: '3px', marginTop: '6px' }}>
        UTILIZATIONS/DISBURSEMENTS:
      </div>
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          tableLayout: 'fixed',
          fontSize: '8px',
          marginBottom: '6px',
        }}
      >
        <colgroup>
          <col style={{ width: `${labelColW}%` }} />
          <col style={{ width: `${netIncomeColW}%` }} />
          {recipients.map(r => (
            <col key={r.id} style={{ width: `${recipientColW}%` }} />
          ))}
          <col style={{ width: `${totalColW}%` }} />
        </colgroup>
        <tbody>
          {/* Disbursement rows */}
          {disbursementRows.map(row => {
            const rowTotal = recipients.reduce((s, r) => s + (row.amounts[String(r.id)] ?? 0), 0);
            return (
              <tr key={row.id}>
                <td style={{ ...cell, fontWeight: 'bold' }}>{row.label}</td>
                <td style={numCell}></td>
                {recipients.map(r => (
                  <td key={`disb-${row.id}-${r.id}`} style={numCell}>
                    {(row.amounts[String(r.id)] ?? 0) !== 0 ? fmt(row.amounts[String(r.id)] ?? 0) : '0'}
                  </td>
                ))}
                <td style={boldNumCell}>{fmt(rowTotal)}</td>
              </tr>
            );
          })}

          {/* Empty filler rows for disbursements */}
          {[...Array(Math.max(0, 3 - disbursementRows.length))].map((_, i) => (
            <tr key={`dempty-${i}`}>
              <td style={cell}>&nbsp;</td>
              <td style={numCell}></td>
              {recipients.map(r => <td key={`de-${i}-${r.id}`} style={numCell}></td>)}
              <td style={numCell}></td>
            </tr>
          ))}

          {/* Total Disbursement row */}
          <tr>
            <td style={{ ...totalRowLabelCell, fontSize: '7.5px' }}>Total Disbursement for the year</td>
            <td style={totalRowCell}>0</td>
            {recipients.map(r => (
              <td key={`tdisb-${r.id}`} style={totalRowCell}>
                {fmt(totalDisbursedPerRecipient(r.id))}
              </td>
            ))}
            <td style={totalRowCell}>{fmt(totalDisbursedAll)}</td>
          </tr>

          {/* FUND BALANCE row */}
          <tr>
            <td style={{ ...balanceRowLabelCell, fontSize: '7.5px', textTransform: 'uppercase' }}>
              FUND BALANCE (Cash in Bank)
            </td>
            <td style={{ ...balanceRowCell, backgroundColor: '#fff799' }}></td>
            {recipients.map(r => (
              <td key={`fb-${r.id}`} style={balanceRowCell}>
                ₱{fmt(fundBalance(r.id))}
              </td>
            ))}
            <td style={{ ...balanceRowCell, fontSize: '9px' }}>₱{fmt(totalFundBalance)}</td>
          </tr>
        </tbody>
      </table>

      {/* ── Signatures ── */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: '20px',
          fontSize: '9px',
        }}
      >
        <div>
          <div style={{ marginBottom: '2px' }}>Certified:</div>
          <div style={{ marginTop: '24px', fontWeight: 'bold', textDecoration: 'underline', textTransform: 'uppercase' }}>
            {certifiedBy}
          </div>
          <div>{certifiedTitle}</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ marginBottom: '2px' }}>Audited by:</div>
          <div style={{ marginTop: '24px', fontWeight: 'bold', textDecoration: 'underline', textTransform: 'uppercase' }}>
            {auditedBy}
          </div>
          <div>{auditedTitle}</div>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ marginBottom: '2px' }}>APPROVED:</div>
          <div style={{ marginTop: '24px', fontWeight: 'bold', textDecoration: 'underline', textTransform: 'uppercase' }}>
            {approvedBy}
          </div>
          <div>{approvedTitle}</div>
        </div>
      </div>

      {/* ── Footer ── */}
      <div
        style={{
          marginTop: '24px',
          borderTop: '1px solid #000',
          paddingTop: '6px',
          fontSize: '8px',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
        }}
      >
        <img
          src={lumbiaLogo}
          alt="Lumbia Central School Logo"
          style={{ width: '40px', height: '40px', objectFit: 'contain', flexShrink: 0 }}
        />
        <div>
          <div style={{ fontWeight: 'bold', textTransform: 'uppercase' }}>{schoolName}</div>
          <div>{schoolAddress}</div>
          <div>{schoolContact}</div>
          <div>SCHOOL ID: {schoolId}</div>
        </div>
      </div>
    </div>
  );
}
