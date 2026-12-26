import { useState, useEffect, useRef } from 'react';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import { useSchoolYearStore } from '../store/schoolYearStore';
import {
  Plus,
  GraduationCap,
  HeartPulse,
  Wrench,
  Trash2,
  Edit2,
  X,
  Calendar,
  ChevronDown,
  Download,
  Loader2
} from 'lucide-react';
import { transactionsApi, revenueRecipientsApi } from '../lib/api';
import type { RevenueRecipient } from '../lib/api';
import PDFExportModal from '../components/PDFExportModal';
import RevenueDisbursementPDFModal from '../components/RevenueDisbursementPDFModal';
import { DeleteModal } from '../components/DeleteModal';
import { useAuthStore } from '../store/authStore';

export default function Revenue() {
  const schoolYear = useSchoolYearStore(state => state.schoolYear);
  const isViewMode = useAuthStore(state => state.isViewMode);

  const [canteenIncome, setCanteenIncome] = useState(0);
  const [recipients, setRecipients] = useState<RevenueRecipient[]>([]);
  const [loadingRecipients, setLoadingRecipients] = useState(true);

  const [showAddModal, setShowAddModal] = useState(false);
  const [newRecipientName, setNewRecipientName] = useState('');
  const [newRecipientPercentage, setNewRecipientPercentage] = useState('');
  const [modalError, setModalError] = useState('');

  // Edit modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editModalId, setEditModalId] = useState<number | null>(null);
  const [editModalName, setEditModalName] = useState('');
  const [editModalPercentage, setEditModalPercentage] = useState('');
  const [editModalError, setEditModalError] = useState('');

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteItemId, setDeleteItemId] = useState<number | null>(null);
  const [deleteItemName, setDeleteItemName] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const [showPDFModal, setShowPDFModal] = useState(false);
  const [showDisbursementPDFModal, setShowDisbursementPDFModal] = useState(false);

  const [filterMonth, setFilterMonth] = useState('');
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const monthPickerRef = useRef<HTMLDivElement>(null);

  const totalPercentage = recipients.reduce((sum, r) => sum + Number(r.percentage), 0);

  const icons = ['GraduationCap', 'HeartPulse', 'Wrench', 'Building', 'Shield', 'Lightbulb', 'Users', 'FileText'];
  const colors = ['[#4ADE80]', '[#a855f7]', '[#eab308]', '[#3b82f6]', '[#ef4444]', '[#06b6d4]', '[#f97316]', '[#8b5cf6]'];

  // Load recipients from the database
  function loadRecipients() {
    setLoadingRecipients(true);
    revenueRecipientsApi.list({ schoolYear })
      .then(res => setRecipients(res.results))
      .catch(console.error)
      .finally(() => setLoadingRecipients(false));
  }

  useEffect(() => {
    loadRecipients();
  }, [schoolYear]);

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
    transactionsApi.collectionSummary(undefined, filterMonth, schoolYear)
      .then(stats => {
        setCanteenIncome(stats.total_canteen);
      })
      .catch(console.error);
  }, [schoolYear, filterMonth]);

  const addRecipient = async () => {
    if (!newRecipientName.trim()) return;
    setModalError('');

    const newRecipient = {
      name: newRecipientName,
      percentage: parseInt(newRecipientPercentage) || 0,
      icon: icons[recipients.length % icons.length],
      color: colors[recipients.length % colors.length],
      order: recipients.length,
      school_year: schoolYear,
    };

    try {
      await revenueRecipientsApi.create(newRecipient);
      setNewRecipientName('');
      setNewRecipientPercentage('');
      setShowAddModal(false);
      loadRecipients();
    } catch (e: any) {
      console.error('Failed to add recipient:', e);
      setModalError(e.message || 'Failed to add recipient. Please try again.');
    }
  };

  const openAddModal = () => {
    setNewRecipientName('');
    setNewRecipientPercentage('');
    setShowAddModal(true);
  };

  const openDeleteModal = (id: number, name: string) => {
    setDeleteItemId(id);
    setDeleteItemName(name);
    setDeleteModalOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteItemId) return;
    setIsDeleting(true);
    try {
      await revenueRecipientsApi.delete(deleteItemId);
      setDeleteModalOpen(false);
      setDeleteItemId(null);
      setDeleteItemName('');
      loadRecipients();
    } catch (e: any) {
      console.error('Failed to delete recipient:', e);
    } finally {
      setIsDeleting(false);
    }
  };

  const openEditModal = (recipient: RevenueRecipient) => {
    setEditModalId(recipient.id);
    setEditModalName(recipient.name);
    setEditModalPercentage(String(recipient.percentage));
    setEditModalError('');
    setShowEditModal(true);
  };

  const saveEditModal = async () => {
    if (!editModalName.trim() || editModalId === null) return;
    setEditModalError('');
    try {
      await revenueRecipientsApi.update(editModalId, {
        name: editModalName,
        percentage: parseInt(editModalPercentage) || 0,
      });
      setShowEditModal(false);
      setEditModalId(null);
      loadRecipients();
    } catch (e: any) {
      console.error('Failed to update recipient:', e);
      setEditModalError(e.message || 'Failed to update recipient. Please try again.');
    }
  };

  const updatePercentage = async (id: number, value: number) => {
    // Optimistically update UI, then persist
    setRecipients(prev => prev.map(r => r.id === id ? { ...r, percentage: Math.max(0, value) } : r));
    try {
      await revenueRecipientsApi.update(id, { percentage: Math.max(0, value) });
    } catch (e: any) {
      console.error('Failed to update percentage:', e);
      loadRecipients(); // revert on error
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex font-sans">
      <Sidebar activePage="revenue" />

      <div className="flex-1 flex flex-col overflow-y-auto max-h-screen">
        <Header />

        <main className="p-4 sm:p-6 lg:p-8 space-y-6">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:justify-between sm:items-start gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight leading-tight">Revenue sharing</h1>
              <p className="text-sm text-gray-600 mt-1">How canteen income is shared between funds. The percentages should add up to 100%.</p>
            </div>
            {!isViewMode && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button 
                  onClick={() => setShowPDFModal(true)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-white border border-gray-200 text-gray-700 text-xs font-semibold rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export PDF</span>
                </button>
                <button
                  onClick={() => setShowDisbursementPDFModal(true)}
                  className="flex items-center space-x-1.5 px-3 py-1.5 bg-[#006B4D] border border-[#006B4D] text-white text-xs font-semibold rounded-lg hover:bg-[#00523b] transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Utilization PDF</span>
                </button>
              </div>
            )}
          </div>

          {/* Master Content Dashboard Matrix */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-gray-100 grid grid-cols-1 lg:grid-cols-5">
            
            {/* Left Hand Side Block: Rule Management Form Engine */}
            <div className="p-6 lg:col-span-3 flex flex-col justify-between space-y-8">
              <div className="space-y-6">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-bold text-gray-900">Funds</h3>
                  {!isViewMode && (
                    <button
                      onClick={openAddModal}
                      className="flex items-center space-x-1.5 px-3 py-1 bg-[#006B4D] hover:bg-[#00523b] text-white text-xs font-bold rounded-lg transition-colors"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add Recipient</span>
                    </button>
                  )}
                </div>

                {/* Setup Rules Container Rows */}
                <div className={`space-y-3.5 max-h-[480px] overflow-y-auto pr-1 ${loadingRecipients && recipients.length > 0 ? 'opacity-50 pointer-events-none transition-opacity' : ''}`}>
                  {loadingRecipients && recipients.length === 0 ? (
                    <div className="flex justify-center py-12">
                      <Loader2 className="h-6 w-6 animate-spin text-gray-500" />
                    </div>
                  ) : recipients.length === 0 ? (
                    <div className="text-center py-12 text-gray-500 text-xs">
                      No recipients added yet.{!isViewMode && ' Click "Add Recipient" to get started.'}
                    </div>
                  ) : (
                    recipients.map((recipient) => {
                      const IconComponent = recipient.icon === 'GraduationCap' ? GraduationCap :
                        recipient.icon === 'HeartPulse' ? HeartPulse :
                          recipient.icon === 'Wrench' ? Wrench : GraduationCap;

                      return (
                        <div key={recipient.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-gray-50/50 border border-gray-200 rounded-xl">
                          <div className="flex items-center space-x-3 w-full sm:w-auto flex-1">
                            <div className="p-2 rounded-lg text-gray-800" style={{ backgroundColor: `${recipient.color.replace(/[[\]]/g, '')}40` }}>
                              <IconComponent className="h-5 w-5" />
                            </div>
                            <div className="flex-1">
                              <p className="text-sm font-semibold text-gray-900">{recipient.name}</p>
                            </div>
                          </div>
                          
                          <div className="flex items-center justify-between sm:justify-end space-x-3 w-full sm:w-auto">
                            <div className="flex items-center space-x-2">
                              <span className="text-sm text-gray-600">Share</span>
                              <div className="relative w-24">
                                <input
                                  type="number"
                                  aria-label={`Percentage for ${recipient.name}`}
                                  value={recipient.percentage}
                                  onChange={(e) => !isViewMode && updatePercentage(recipient.id, parseInt(e.target.value) || 0)}
                                  readOnly={isViewMode}
                                  className={`w-full text-right pr-6 pl-2 py-1.5 bg-gray-100 border border-gray-200 rounded-md font-semibold text-sm tabular-nums focus:outline-none focus:ring-1 focus:ring-[#006B4D] text-gray-700 ${isViewMode ? 'cursor-default' : ''}`}
                                />
                                <span className="absolute right-2.5 inset-y-0 flex items-center text-xs font-bold text-gray-500">%</span>
                              </div>
                            </div>
                            {!isViewMode && (
                              <div className="flex items-center space-x-1">
                                <button
                                  onClick={() => openEditModal(recipient)}
                                  className="p-1.5 rounded-md transition-colors text-gray-500 hover:text-gray-600 hover:bg-gray-100"
                                  title="Edit recipient"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  onClick={() => openDeleteModal(recipient.id, recipient.name)}
                                  className="p-1.5 text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* Rules Footer Totals Monitor */}
              <div className="flex justify-between items-center pt-4 border-t border-gray-200">
                <div>
                  <span className="text-sm text-gray-600">Status</span>
                  <p className={`text-sm font-semibold mt-0.5 ${totalPercentage === 100 ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {totalPercentage === 100 ? '✓ Adds up to 100%' : 'Needs to add up to 100%'}
                  </p>
                </div>
                <div>
                  <span className="text-sm text-gray-600 text-right block">Total</span>
                  <p className={`text-xl font-extrabold mt-0.5 tracking-tight text-right ${totalPercentage === 100 ? 'text-emerald-600' : 'text-gray-800'}`}>
                    {totalPercentage}%
                  </p>
                </div>
              </div>
            </div>

            {/* Right Hand Side Block: Live Distribution Preview Panel (Expanded View) */}
            <div className="p-6 lg:col-span-2 bg-gray-50/30 flex flex-col justify-between space-y-6">
              <div className="space-y-4 flex-1 flex flex-col">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <h3 className="text-sm font-bold text-gray-900">Amount for each fund</h3>
                  
                  {/* Filter controls context */}
                  <div className="flex items-center space-x-2 self-end sm:self-auto">
                    <div className="relative" ref={monthPickerRef}>
                      <button
                        onClick={() => setShowMonthPicker(v => !v)}
                        className={`flex items-center space-x-1.5 px-2.5 py-1 text-xs font-bold rounded-lg border transition-colors ${filterMonth
                            ? 'bg-[#006B4D] text-white border-[#006B4D]'
                            : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50'
                          }`}
                      >
                        <Calendar className="h-3 w-3" />
                        <span>{filterMonth
                          ? new Date(filterMonth + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short' })
                          : 'All Months'}
                        </span>
                        <ChevronDown className="h-2.5 w-2.5" />
                      </button>
                      {showMonthPicker && (
                        <div className="fixed inset-x-4 top-1/3 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-xl z-30 p-4 sm:w-60">
                          <div className="flex justify-between items-center mb-2">
                            <span className="text-xs font-bold text-gray-700">Filter Collections</span>
                            {filterMonth && (
                              <button
                                onClick={() => {
                                  setFilterMonth('');
                                  setShowMonthPicker(false);
                                }}
                                className="text-xs text-red-500 hover:text-red-700 font-bold"
                              >Clear</button>
                            )}
                          </div>
                          <input
                            type="month"
                            value={filterMonth}
                            onChange={e => setFilterMonth(e.target.value)}
                            className="w-full px-2.5 py-1.5 border border-gray-200 rounded-lg text-xs text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D]"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Expanded Table Workspace with larger height limit and rows */}
                <div className="overflow-x-auto border border-gray-200 rounded-xl bg-white flex-1 overflow-y-auto max-h-[420px]">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 font-bold text-gray-500 uppercase text-xs tracking-wider sticky top-0 z-10">
                        <th className="px-4 py-3">Fund</th>
                        <th className="px-2 py-3 text-right">Share</th>
                        <th className="px-4 py-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className={`divide-y divide-gray-100 ${loadingRecipients && recipients.length > 0 ? 'opacity-50 pointer-events-none transition-opacity' : ''}`}>
                      {loadingRecipients && recipients.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-5 py-16 text-center">
                            <Loader2 className="h-5 w-5 animate-spin mx-auto text-gray-500" />
                          </td>
                        </tr>
                      ) : recipients.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="px-5 py-16 text-center text-gray-500 text-xs">
                            Amounts appear here once funds are added.
                          </td>
                        </tr>
                      ) : (
                        recipients.map((recipient) => (
                          <tr key={recipient.id} className="hover:bg-gray-50/70 transition-colors">
                            <td className="px-4 py-3 font-medium text-gray-800">{recipient.name}</td>
                            <td className="px-2 py-3 text-right tabular-nums text-gray-600">{recipient.percentage}%</td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums whitespace-nowrap text-gray-900">
                              ₱{((canteenIncome * recipient.percentage) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Dynamic Bottom Income Banner context */}
              <div className="flex justify-between items-center bg-white p-4 border border-gray-200 rounded-xl shadow-sm">
                <span className="text-xs text-gray-500 font-bold uppercase tracking-wider">Total Canteen Income</span>
                <span className="text-base font-black text-emerald-600">
                  ₱{canteenIncome.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>

          </div>
        </main>
      </div>

      {/* ── Add Recipient Modal ── */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-gray-900">Add Recipient</h2>
              <button onClick={() => setShowAddModal(false)} className="text-gray-500 hover:text-gray-600 transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {modalError && (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-100 font-medium">
                  {modalError}
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">Recipient Name</label>
                <input
                  type="text"
                  value={newRecipientName}
                  onChange={(e) => setNewRecipientName(e.target.value)}
                  placeholder="Enter recipient name..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D] placeholder:text-gray-400"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">Percentage</label>
                <input
                  type="number"
                  value={newRecipientPercentage}
                  onChange={(e) => setNewRecipientPercentage(e.target.value)}
                  placeholder="Enter percentage..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D] placeholder:text-gray-400"
                />
                {newRecipientPercentage && !isNaN(parseInt(newRecipientPercentage)) && (
                  <p className="text-xs text-[#006B4D] mt-1 font-semibold">
                    Allocated Amount: ₱{((canteenIncome * parseInt(newRecipientPercentage)) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                )}
              </div>
            </div>

            <div className="flex space-x-2 pt-2">
              <button
                onClick={() => setShowAddModal(false)}
                className="flex-1 px-3 py-2 border border-gray-200 text-gray-700 text-xs font-semibold rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={addRecipient}
                disabled={!newRecipientName.trim()}
                className="flex-1 px-3 py-2 bg-[#006B4D] hover:bg-[#00523b] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
              >
                Add Recipient
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Recipient Modal ── */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 space-y-5">
            <div className="flex justify-between items-center">
              <h2 className="text-sm font-bold text-gray-900">Edit Recipient</h2>
              <button onClick={() => setShowEditModal(false)} className="text-gray-500 hover:text-gray-600 transition-colors">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {editModalError && (
                <div className="p-3 bg-red-50 text-red-700 text-xs rounded-lg border border-red-100 font-medium">
                  {editModalError}
                </div>
              )}
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">Recipient Name</label>
                <input
                  type="text"
                  value={editModalName}
                  onChange={(e) => setEditModalName(e.target.value)}
                  placeholder="Enter recipient name..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D] placeholder:text-gray-400"
                  autoFocus
                />
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1">Percentage</label>
                <input
                  type="number"
                  value={editModalPercentage}
                  onChange={(e) => setEditModalPercentage(e.target.value)}
                  placeholder="Enter percentage..."
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#006B4D] placeholder:text-gray-400"
                />
                {editModalPercentage && !isNaN(parseInt(editModalPercentage)) && (
                  <p className="text-xs text-[#006B4D] mt-1 font-semibold">
                    Allocated Amount: ₱{((canteenIncome * parseInt(editModalPercentage)) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </p>
                )}
              </div>
            </div>

            <div className="flex space-x-2 pt-2">
              <button
                onClick={() => setShowEditModal(false)}
                className="flex-1 px-3 py-2 border border-gray-200 text-gray-700 text-xs font-semibold rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={saveEditModal}
                disabled={!editModalName.trim()}
                className="flex-1 px-3 py-2 bg-[#006B4D] hover:bg-[#00523b] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      <PDFExportModal
        isOpen={showPDFModal}
        onClose={() => setShowPDFModal(false)}
        recipients={recipients}
      />

      <RevenueDisbursementPDFModal
        isOpen={showDisbursementPDFModal}
        onClose={() => setShowDisbursementPDFModal(false)}
        recipients={recipients}
      />

      <DeleteModal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteConfirm}
        title="Delete Recipient"
        message="Are you sure you want to delete this revenue recipient:"
        itemName={deleteItemName}
        isDeleting={isDeleting}
      />
    </div>
  );
}