import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { FundPanel } from '../components/FundPanel';
import { MonthlyChart } from '../components/MonthlyChart';
import { useSchoolYearStore } from '../store/schoolYearStore';
import {
  Calendar,
  ChevronDown
} from 'lucide-react';
import { dashboardApi } from '../lib/api';
import type { DashboardStats } from '../lib/api';

function formatCurrency(n: any) {
  const num = Number(n);
  if (isNaN(num)) return '₱0.00';
  return num.toLocaleString('en-PH', { style: 'currency', currency: 'PHP' });
}

export default function Dashboard() {
  const schoolYear = useSchoolYearStore(state => state.schoolYear);
  const navigate = useNavigate();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [retryCount, setRetryCount] = useState(0);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const monthPickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (monthPickerRef.current && !monthPickerRef.current.contains(e.target as Node)) {
        setShowMonthPicker(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    setLoading(true);
    setError('');
    Promise.all([
      dashboardApi.getStats(schoolYear, filterMonth)
    ])
      .then(([statsRes]) => {
        setStats(statsRes);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [schoolYear, filterMonth, retryCount]);

  const income = Number(stats?.total_collections || 0);
  const expenses = Number(stats?.total_expenses || 0);
  const cashReturn = Number(stats?.canteen_cash_return || 0);
  const onBank = Number(stats?.canteen_cash_on_bank || 0);
  const coconutIncome = Number(stats?.total_coconut_collections || 0);
  const coconutExpenses = Number(stats?.total_coconut_expenses || 0);
  const coconutReturn = Number(stats?.coconut_cash_return || 0);
  const coconutOnBank = Number(stats?.coconut_cash_on_bank || 0);

  const openTab = (tab: string) => () => navigate('/collections', { state: { tab } });
  // Without figures to show, placeholders are more honest than zeros
  const noFigures = loading || !stats;
  const chartYear = schoolYear.split('-')[0];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans">
      <Sidebar activePage="dashboard" />

      <div className="flex-1 flex flex-col overflow-y-auto max-h-screen">
        <Header />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 space-y-6">

          {/* Dashboard Head */}
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight leading-tight">Dashboard</h1>
              <p className="text-sm text-gray-600 mt-1">Lumbia Central School's canteen and coconut funds.</p>
            </div>
            <div className="relative" ref={monthPickerRef}>
              <button
                onClick={() => setShowMonthPicker(v => !v)}
                className={`flex items-center space-x-2 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors ${filterMonth ? 'bg-[#006B4D] text-white border-[#006B4D]' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                  }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>{filterMonth
                  ? new Date(filterMonth + '-01T00:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
                  : 'All Months'}
                </span>
                <ChevronDown className="h-3 w-3" />
              </button>
              {showMonthPicker && (
                <div className="fixed inset-x-4 top-1/3 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-30 p-4 sm:w-64">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-xs font-bold text-gray-700">Select Month</span>
                    {filterMonth && (
                      <button
                        onClick={() => { setFilterMonth(''); setShowMonthPicker(false); }}
                        className="text-xs text-red-500 hover:text-red-700 font-semibold"
                      >Clear</button>
                    )}
                  </div>
                  <input
                    type="month"
                    value={filterMonth}
                    onChange={e => {
                      setFilterMonth(e.target.value);
                      setShowMonthPicker(false);
                    }}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D]"
                  />
                </div>
              )}
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-4 py-3 rounded-lg flex items-center justify-between gap-3" role="alert">
              <span>Failed to load dashboard: {error}</span>
              <button
                type="button"
                onClick={() => setRetryCount(count => count + 1)}
                className="shrink-0 bg-red-700 hover:bg-red-800 text-white px-3 py-1.5 rounded-md cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
            <FundPanel
              name="Canteen"
              headerClass="bg-[#006B4D] hover:bg-[#00523b]"
              loading={noFigures}
              format={formatCurrency}
              onHand={{ label: 'Cash on hand', value: income - expenses + cashReturn - onBank, onOpen: openTab('cash-on-bank') }}
              figures={[
                { label: 'Total income', value: income, onOpen: openTab('income') },
                { label: 'Total expenses', value: expenses, onOpen: openTab('expenses') },
                { label: 'Cash return', value: cashReturn, onOpen: openTab('cash-return') },
                { label: 'Total balance', value: income - expenses + cashReturn },
                { label: 'Cash on bank', value: onBank, onOpen: openTab('cash-on-bank') },
              ]}
            />
            <FundPanel
              name="Coconut"
              headerClass="bg-[#9a3412] hover:bg-[#7c2d12]"
              loading={noFigures}
              format={formatCurrency}
              onHand={{ label: 'Cash on hand', value: coconutIncome - coconutExpenses + coconutReturn - coconutOnBank, onOpen: openTab('cash-on-bank') }}
              figures={[
                { label: 'Total income', value: coconutIncome, onOpen: openTab('income') },
                { label: 'Total expenses', value: coconutExpenses, onOpen: openTab('expenses') },
                { label: 'Total balance', value: coconutIncome - coconutExpenses },
                { label: 'Cash return', value: coconutReturn, onOpen: openTab('cash-return') },
                { label: 'Cash on bank', value: coconutOnBank, onOpen: openTab('cash-on-bank') },
              ]}
            />
          </div>

          <section className="bg-white p-4 sm:p-6 rounded-xl border border-gray-200 shadow-sm">
            <h2 className="text-base font-bold text-gray-900">Income and expenses by month</h2>
            <p className="text-sm text-gray-600 mt-1 mb-5">January to December {chartYear}, canteen and coconut combined</p>
            {stats
              ? <MonthlyChart data={stats.monthly_chart} format={formatCurrency} />
              : <div className={`h-56 rounded-lg bg-gray-100 ${loading ? 'animate-pulse' : ''}`} />}
          </section>
        </main>
      </div>
    </div>
  );
}
