import { useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import Pagination from '../components/Pagination';
import FilterBar from '../components/FilterBar';
import Modal from '../components/Modal';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import { toInt } from '../utils/numeric';
import { useI18n } from '../i18n/I18nContext';
import { formatDate, formatDateTime, formatDateOnly } from '../utils/format';
import { HiOutlinePlus, HiOutlineArchive, HiOutlineEye, HiOutlinePrinter, HiOutlineDownload, HiOutlineRefresh, HiOutlineX } from 'react-icons/hi';
import { jsPDF } from 'jspdf';
import { autoTable } from 'jspdf-autotable';

const SORT_OPTIONS = [
  { value: 'created_at', label: 'Date' },
  { value: 'due_date', label: 'Due Date' },
  { value: 'item_name', label: 'Item Name' },
  { value: 'quantity', label: 'Quantity' },
  { value: 'allocated_quantity', label: 'Allocated' },
  { value: 'status', label: 'Status' },
  { value: 'requester_name', label: 'Requester' }
];

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'partially_allocated', label: 'Partially Allocated' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'allocated', label: 'Allocated' },
  { value: 'cancelled', label: 'Cancelled' }
];

const todayStr = () => new Date().toISOString().slice(0, 10);

const RETURN_STATUS_META = {
  returned: { label: 'Returned', className: 'badge-success' },
  outstanding: { label: 'Outstanding', className: 'badge-warning' },
  due_today: { label: 'Due today', className: 'badge-warning' },
  overdue: { label: 'Overdue', className: 'badge-danger' },
  not_allocated: { label: 'Not issued', className: 'badge-info' },
  not_applicable: { label: '—', className: '' }
};

const STATUS_META = {
  pending: 'badge-warning',
  approved: 'badge-info',
  partially_allocated: 'badge-info',
  rejected: 'badge-danger',
  allocated: 'badge-success',
  cancelled: 'badge-info'
};

export default function Requests() {
  const { t } = useI18n();
  const { user, getUserDepartments, hasRole } = useAuth();
  const userDeptIds = getUserDepartments();
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [selectedDeptId, setSelectedDeptId] = useState('');
  const [filters, setFilters] = useState({});
  const [pageSize, setPageSize] = useState(20);
  const [showModal, setShowModal] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [receiptRecord, setReceiptRecord] = useState(null);
  const [showAllocateModal, setShowAllocateModal] = useState(false);
  const [allocateTarget, setAllocateTarget] = useState(null);
  const [allocateForm, setAllocateForm] = useState({ quantity: '', notes: '', due_date: '' });
  const [showReturnModal, setShowReturnModal] = useState(false);
  const [returnTarget, setReturnTarget] = useState(null);
  const [returnForm, setReturnForm] = useState({ quantity: '', condition: 'good', notes: '', return_date: todayStr() });
  const [form, setForm] = useState({ item_id: '', quantity: '', justification: '', due_date: '' });

  const fetchRecords = useCallback(async (pageNum) => {
    try {
      const params = { page: pageNum || 1, limit: pageSize, ...filters };
      const { data } = await api.get('/requests', { params });
      setRecords(data.records);
      setPagination(data.pagination);
    } catch { toast.error(t('Failed to load requests.')); }
  }, [filters, pageSize, t]);

  const fetchItems = async (deptId) => {
    try {
      const { data } = await api.get('/items', { params: { limit: 1000, department_id: deptId } });
      setItems(data.items);
    } catch {}
  };

  useEffect(() => { fetchRecords(1); fetchDepartments(); }, [filters, pageSize]);

  useEffect(() => {
    if (selectedDeptId) {
      fetchItems(selectedDeptId);
    } else {
      setItems([]);
    }
  }, [selectedDeptId]);

  const handleFilterChange = (newFilters) => {
    setFilters(newFilters);
  };

  const fetchDepartments = async () => {
    try {
      const { data } = await api.get('/departments');
      if (['super_admin', 'admin'].includes(user?.role)) {
        setDepartments(data);
      } else {
        setDepartments(data.filter(d => userDeptIds.includes(d.id)));
      }
    } catch {}
  };

  const selectedItem = items.find((i) => Number(i.id) === Number(form.item_id));
  const isReturnable = selectedItem?.item_type === 'non-consumable';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isReturnable && !form.due_date) {
      toast.error(t('Please choose an expected return date for this item.'));
      return;
    }
    try {
      const payload = {
        item_id: form.item_id,
        quantity: toInt(form.quantity),
        justification: form.justification
      };
      if (isReturnable) payload.due_date = form.due_date;
      await api.post('/requests', payload);
      toast.success(t('Request submitted'));
      setShowModal(false);
      setForm({ item_id: '', quantity: '', justification: '', due_date: '' });
      fetchRecords();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to submit request'));
    }
  };

  const remainingOf = (r) => Number(r.remaining_quantity ?? (Number(r.quantity) - Number(r.allocated_quantity || 0)));

  const openAllocate = (request) => {
    setAllocateTarget(request);
    setAllocateForm({
      quantity: String(remainingOf(request)),
      notes: '',
      due_date: request.due_date ? String(request.due_date).slice(0, 10) : ''
    });
    setShowAllocateModal(true);
  };

  const handleAllocate = async (e) => {
    e.preventDefault();
    if (!allocateTarget) return;
    if (allocateTarget.item_type === 'non-consumable' && !allocateForm.due_date) {
      toast.error(t('A due date is required for returnable items.'));
      return;
    }
    try {
      const allocatedQuantity = toInt(allocateForm.quantity);
      const payload = {
        status: 'allocated',
        allocated_quantity: allocatedQuantity,
        notes: allocateForm.notes || undefined
      };
      if (allocateForm.due_date) payload.due_date = allocateForm.due_date;
      const { data } = await api.put(`/requests/${allocateTarget.id}/review`, payload);
      toast.success(
        data.status === 'allocated'
          ? t('Allocated {{quantity}} of {{item}}', { quantity: allocatedQuantity, item: allocateTarget.item_name })
          : t('Partially allocated {{quantity}} — {{remaining}} still to issue', { quantity: allocatedQuantity, remaining: data.remaining_quantity })
      );
      setShowAllocateModal(false);
      setAllocateTarget(null);
      fetchRecords();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to allocate request'));
    }
  };

  const openReturn = (request) => {
    setReturnTarget(request);      setReturnForm({
      quantity: String(Number(request.outstanding_quantity) || 1),
      condition: 'good',
      notes: '',
      return_date: todayStr()
    });
    setShowReturnModal(true);
  };

  const handleReturn = async (e) => {
    e.preventDefault();
    if (!returnTarget) return;
    try {
      const { data } = await api.post(`/requests/${returnTarget.id}/returns`, {
        returned_quantity: toInt(returnForm.quantity),
        condition: returnForm.condition,
        notes: returnForm.notes || undefined,
        return_date: returnForm.return_date
      });
      toast.success(
        data.fully_returned
          ? t('Return recorded — everything is back')
          : t('Return recorded — {{count}} still outstanding', { count: data.outstanding_quantity })
      );
      setShowReturnModal(false);
      setReturnTarget(null);
      fetchRecords();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to record return'));
    }
  };

  const handleReview = async (id, status) => {
    try {
      await api.put(`/requests/${id}/review`, { status });
      toast.success(status === 'approved' ? t('Request approved') : t('Request rejected'));
      fetchRecords();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to review request'));
    }
  };

  const handleCancel = async (request) => {
    if (!window.confirm(t('Cancel request #{{id}} for {{item}}?', { id: request.id, item: request.item_name }))) return;
    try {
      await api.put(`/requests/${request.id}/cancel`);
      toast.success(t('Request cancelled'));
      fetchRecords();
    } catch (error) {
      toast.error(error.response?.data?.message || t('Failed to cancel request'));
    }
  };

  const statusLabel = (status) => {
    const humanized = String(status || '').replace(/_/g, ' ');
    return t(humanized.charAt(0).toUpperCase() + humanized.slice(1));
  };

  const statusBadge = (status) => (
    <span className={STATUS_META[status] || 'badge-info'}>{statusLabel(status)}</span>
  );

  const returnBadge = (status) => {
    const meta = RETURN_STATUS_META[status];
    if (!meta || !meta.className) return <span style={{ color: 'var(--text-disabled)' }}>—</span>;
    return <span className={meta.className}>{t(meta.label)}</span>;
  };

  const canReview = hasRole('super_admin', 'admin', 'stock_manager');

  const canAllocate = (r) =>
    canReview &&
    ['pending', 'approved', 'partially_allocated'].includes(r.status) &&
    remainingOf(r) > 0;

  const canReturn = (r) =>
    canReview &&
    r.item_type === 'non-consumable' &&
    ['allocated', 'partially_allocated'].includes(r.status) &&
    Number(r.outstanding_quantity) > 0;

  const canCancel = (r) =>
    ['pending', 'approved'].includes(r.status) &&
    (Number(r.requester_id) === Number(user?.id) || canReview);

  const columnCount = canReview ? 12 : 11;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>{t('Stock Requests')}</h1>
          <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>{t('Submit, allocate and track returns for inventory requests')}</p>
        </div>
        <button onClick={() => setShowModal(true)} className="btn-primary flex items-center gap-2">
          <HiOutlinePlus className="w-4 h-4" /> {t('New Request')}
        </button>
      </div>

      <FilterBar
        onFilterChange={handleFilterChange}
        searchPlaceholder={t('Search by item, requester...')}
        showStatus={true}
        statusOptions={STATUS_OPTIONS}
        statusLabel={t('Status')}
        showDepartment={false}
        showSort={true}
        sortOptions={SORT_OPTIONS}
        defaultSort="created_at"
        showPageSize={true}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
      />

      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead style={{ backgroundColor: 'var(--bg-secondary)' }}>
              <tr>
                <th className="table-header">{t('Date')}</th>
                <th className="table-header">{t('Requester')}</th>
                <th className="table-header">{t('Item')}</th>
                <th className="table-header">{t('Requested')}</th>
                <th className="table-header">{t('Allocated')}</th>
                <th className="table-header">{t('Returned')}</th>
                <th className="table-header">{t('Outstanding')}</th>
                <th className="table-header">{t('Due date')}</th>
                <th className="table-header">{t('Status')}</th>
                <th className="table-header">{t('Return')}</th>
                <th className="table-header">{t('Details')}</th>
                {canReview && <th className="table-header">{t('Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y" style={{ borderColor: 'var(--border-color)' }}>
              {records.map((r) => {
                const dueDate = r.due_date ? String(r.due_date).slice(0, 10) : null;
                const overdue = r.return_status === 'overdue';
                return (
                  <tr key={r.id} className="table-row">
                    <td className="table-cell">{formatDate(r.created_at)}</td>
                    <td className="table-cell">{r.requester_name}</td>
                    <td className="table-cell font-medium">
                      {r.item_name}
                      {r.item_type === 'non-consumable' && (
                        <span className="ml-2 text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded" style={{ backgroundColor: 'rgba(40,123,255,0.12)', color: 'var(--primary)' }}>
                          {t('Returnable')}
                        </span>
                      )}
                    </td>
                    <td className="table-cell">{r.quantity}</td>
                    <td className="table-cell">{r.allocated_quantity || '-'}</td>
                    <td className="table-cell">{r.returned_quantity || '-'}</td>
                    <td className="table-cell">{Number(r.outstanding_quantity) > 0 ? r.outstanding_quantity : '-'}</td>
                    <td className="table-cell" style={{ color: overdue ? 'var(--accent-red)' : undefined, fontWeight: overdue ? 600 : undefined }}>
                      {dueDate ? formatDateOnly(dueDate) : '-'}
                    </td>
                    <td className="table-cell">{statusBadge(r.status)}</td>
                    <td className="table-cell">{returnBadge(r.return_status)}</td>
                    <td className="table-cell">
                      <div className="flex gap-2">
                        <button onClick={() => { setSelectedRecord(r); setShowDetail(true); }} className="text-gray-600 hover:text-blue-600" title={t('View details')}>
                          <HiOutlineEye className="w-4 h-4" />
                        </button>
                        <button onClick={() => { setReceiptRecord(r); setShowReceipt(true); }} className="text-green-600 hover:text-green-800" title={t('View receipt')}>
                          <HiOutlinePrinter className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                    {canReview && (
                      <td className="table-cell">
                        <div className="flex gap-1 flex-wrap">
                          {r.status === 'pending' && (
                            <>
                              <button onClick={() => handleReview(r.id, 'approved')} className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded hover:bg-green-200">
                                {t('Approve')}
                              </button>
                              <button onClick={() => handleReview(r.id, 'rejected')} className="text-xs bg-red-100 text-red-700 px-2 py-1 rounded hover:bg-red-200">
                                {t('Reject')}
                              </button>
                            </>
                          )}
                          {canAllocate(r) && (
                            <button onClick={() => openAllocate(r)} className="text-xs bg-blue-100 text-blue-700 px-2 py-1 rounded hover:bg-blue-200 flex items-center gap-1">
                              <HiOutlineArchive className="w-3 h-3" /> {t('Allocate')}
                            </button>
                          )}
                          {canReturn(r) && (
                            <button onClick={() => openReturn(r)} className="text-xs bg-amber-100 text-amber-700 px-2 py-1 rounded hover:bg-amber-200 flex items-center gap-1">
                              <HiOutlineRefresh className="w-3 h-3" /> {t('Return')}
                            </button>
                          )}
                          {canCancel(r) && (
                            <button onClick={() => handleCancel(r)} className="text-xs bg-gray-100 text-gray-700 px-2 py-1 rounded hover:bg-gray-200 flex items-center gap-1">
                              <HiOutlineX className="w-3 h-3" /> {t('Cancel')}
                            </button>
                          )}
                          {!r.status || ['rejected', 'cancelled'].includes(r.status) || (r.status === 'allocated' && !canReturn(r)) ? (
                            <span className="text-xs text-gray-400">{t('No actions')}</span>
                          ) : null}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
              {!records.length && <tr><td colSpan={columnCount} className="text-center py-8" style={{ color: 'var(--text-muted)' }}>{t('No requests found')}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="p-4 flex items-center justify-between">
          <span className="text-sm" style={{ color: 'var(--text-muted)' }}>
            {t('Showing {{from}}-{{to}} of {{total}} records', {
              from: records.length ? ((pagination.page - 1) * pageSize) + 1 : 0,
              to: Math.min(pagination.page * pageSize, pagination.total),
              total: pagination.total,
            })}
          </span>
          <Pagination page={pagination.page} pages={pagination.pages} onPageChange={(p) => {
            setPagination(prev => ({ ...prev, page: p }));
            fetchRecords(p);
          }} />
        </div>
      </div>

      {/* New Request Modal */}
      <Modal isOpen={showModal} onClose={() => setShowModal(false)} title={t('New Stock Request')}>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="form-label">{t('Department')} *</label>
            <select className="form-input" value={selectedDeptId} onChange={(e) => { setSelectedDeptId(e.target.value); setForm({ ...form, item_id: '', due_date: '' }); }} required>
              <option value="">{t('Select Department')}</option>
              {departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label">{t('Item')} *</label>
            <select className="form-input" value={form.item_id} onChange={(e) => {
              const item = items.find((i) => Number(i.id) === Number(e.target.value));
              setForm({ ...form, item_id: e.target.value, due_date: item?.item_type === 'non-consumable' ? form.due_date : '' });
            }} required disabled={!selectedDeptId}>
              <option value="">{selectedDeptId ? t('Select Item') : t('Select a department first')}</option>
              {items.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.sku}){item.item_type === 'non-consumable' ? ` — ${t('returnable')}` : ''}
                  {item.quantity !== undefined ? ` - ${t('Available')}: ${item.quantity}` : ''}
                </option>
              ))}
            </select>
            {isReturnable && (
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                {t('This is a returnable item — choose when it will be returned.')}
              </p>
            )}
          </div>
          <div>
            <label className="form-label">{t('Quantity')} *</label>
            <input type="number" className="form-input" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} min="1" placeholder="e.g. 5" required />
            {selectedItem?.quantity !== undefined && (
              <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>{t('Available')}: {selectedItem.quantity}</p>
            )}
          </div>
          {isReturnable && (
            <div>
              <label className="form-label">{t('Expected return date')} *</label>
              <input
                type="date"
                className="form-input"
                value={form.due_date}
                min={todayStr()}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                required
              />
            </div>
          )}
          <div>
            <label className="form-label">{t('Justification')}</label>
            <textarea className="form-input" rows="3" value={form.justification} onChange={(e) => setForm({ ...form, justification: e.target.value })} placeholder={t('Why do you need this item?')} />
          </div>
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={() => setShowModal(false)} className="btn-secondary">{t('Cancel')}</button>
            <button type="submit" className="btn-primary">{t('Submit Request')}</button>
          </div>
        </form>
      </Modal>

      {/* Receipt Preview Modal */}
      <Modal isOpen={showReceipt} onClose={() => { setShowReceipt(false); setReceiptRecord(null); }} title={t('Receipt Preview')} size="md">
        {receiptRecord && (
          <div className="space-y-4">
            <div style={{ background: '#fff', color: '#000', border: '2px dashed #d1d5db', borderRadius: '0.75rem', padding: '1.5rem' }}>
              <div className="text-center mb-4">
                <h2 style={{ fontSize: '1.125rem', fontWeight: 700, color: '#000', margin: 0 }}>{t('VEYRO INVENTORY HUB')}</h2>
                <p style={{ fontSize: '0.875rem', color: '#4b5563', margin: '0.25rem 0 0 0' }}>{t('Stock Request Receipt')}</p>
              </div>
              <div style={{ borderTop: '1px solid #d1d5db', borderBottom: '1px solid #d1d5db', padding: '0.75rem 0' }}>
                {[
                  [t('Receipt #:'), `REQ-${String(receiptRecord.id).padStart(6, '0')}`],
                  [t('Date') + ':', formatDate(receiptRecord.created_at)],
                  [t('Requester') + ':', receiptRecord.requester_name],
                  [t('Item') + ':', receiptRecord.item_name],
                  [t('SKU') + ':', receiptRecord.item_sku],
                  [t('Quantity') + ':', receiptRecord.quantity],
                  [t('Allocated') + ':', receiptRecord.allocated_quantity || 0],
                  [t('Returned') + ':', receiptRecord.returned_quantity || 0],
                  [t('Outstanding') + ':', receiptRecord.outstanding_quantity || 0],
                  [t('Due date') + ':', receiptRecord.due_date ? formatDateOnly(receiptRecord.due_date) : t('N/A')],
                  [t('Status') + ':', statusLabel(receiptRecord.status)],
                  [t('Justification') + ':', receiptRecord.justification || t('N/A')],
                  [t('Reviewed by') + ':', receiptRecord.reviewer_name || t('Not yet reviewed')],
                ].map(([label, value]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '0.125rem 0', fontSize: '0.875rem' }}>
                    <span style={{ color: '#6b7280' }}>{label}</span>
                    <span style={{ fontWeight: 500, color: '#000', maxWidth: '220px', textAlign: 'right' }}>{value}</span>
                  </div>
                ))}
              </div>
              <p style={{ textAlign: 'center', fontSize: '0.75rem', color: '#9ca3af', margin: '1rem 0 0 0' }}>{t('Generated on')}: {formatDateTime(new Date())}</p>
            </div>
            <div className="flex justify-center">
              <button
                onClick={async () => {
                  try {
                    const { data: r } = await api.get(`/requests/${receiptRecord.id}/receipt`);
                    const doc = new jsPDF('portrait', 'mm', 'a4');
                    const pw = doc.internal.pageSize.getWidth();

                    doc.setFont('helvetica', 'bold');
                    doc.setFontSize(18);
                    doc.text('VEYRO INVENTORY HUB', pw / 2, 20, { align: 'center' });
                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(14);
                    doc.text(t('Stock Request Receipt'), pw / 2, 28, { align: 'center' });

                    const lbl = (field, val) => [field, val];
                    const body = [
                      lbl(t('Receipt #:'), `REQ-${String(r.id).padStart(6, '0')}`),
                      lbl(t('Date') + ':', formatDate(r.created_at)),
                      lbl(t('Requester') + ':', r.requester_name),
                      lbl(t('Item') + ':', r.item_name),
                      lbl(t('SKU') + ':', r.item_sku),
                      lbl(t('Quantity') + ':', String(r.quantity)),
                      lbl(t('Allocated') + ':', String(r.allocated_quantity || 0)),
                      lbl(t('Returned') + ':', String(r.returned_quantity || 0)),
                      lbl(t('Outstanding') + ':', String(r.outstanding_quantity || 0)),
                      lbl(t('Due date') + ':', r.due_date ? formatDateOnly(r.due_date) : t('N/A')),
                      lbl(t('Justification') + ':', r.justification || t('N/A')),
                      lbl(t('Status') + ':', statusLabel(r.status).toUpperCase()),
                      lbl(t('Reviewed by') + ':', r.reviewer_name || t('Not yet reviewed')),
                    ];
                    if (r.reviewed_at) {
                      body.push(lbl(t('Reviewed at') + ':', formatDateTime(r.reviewed_at)));
                    }

                    autoTable(doc, {
                      startY: 36,
                      body,
                      theme: 'grid',
                      styles: { fontSize: 9, cellPadding: 2.5, overflow: 'linebreak' },
                      columnStyles: { 0: { cellWidth: 40, fontStyle: 'bold' }, 1: { cellWidth: 125 } },
                      margin: { left: 10, right: 10 },
                      tableWidth: 'auto',
                    });

                    const pageH = doc.internal.pageSize.getHeight();
                    const dateStr = new Date().toLocaleString();

                    doc.setFont('helvetica', 'normal');
                    doc.setFontSize(10);
                    doc.setTextColor(60);
                    doc.text(`${t('Checked By')}: ________________________`, 10, pageH - 42);
                    doc.text(`${t('Approved By')}: ______________________`, 10, pageH - 30);
                    doc.setFontSize(8);
                    doc.setTextColor(120);
                    doc.text(t('(Signature)'), 10, pageH - 37);
                    doc.text(t('(Signature)'), 10, pageH - 25);

                    doc.setFontSize(8);
                    doc.setTextColor(150);
                    doc.text(`${t('Generated on')}: ${dateStr}`, pw / 2, pageH - 14, { align: 'center' });

                    doc.save(`request-receipt-${r.id}.pdf`);
                    toast.success(t('Receipt downloaded'));
                  } catch (err) {
                    toast.error(err.response?.data?.message || t('Failed to download receipt'));
                  }
                }}
                className="btn-primary flex items-center gap-2"
              >
                <HiOutlineDownload className="w-4 h-4" /> {t('Download PDF')}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Detail Modal */}
      <Modal isOpen={showDetail} onClose={() => { setShowDetail(false); setSelectedRecord(null); }} title={t('Request Details')} size="md">
        {selectedRecord && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Date')}</label>
                <p className="font-medium">{formatDateTime(selectedRecord.created_at)}</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Item')}</label>
                <p className="font-medium">{selectedRecord.item_name}</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('SKU')}</label>
                <p className="font-medium font-mono text-sm">{selectedRecord.item_sku}</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Requester')}</label>
                <p className="font-medium">{selectedRecord.requester_name}</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Requested')}</label>
                <p className="font-semibold text-lg">{selectedRecord.quantity}</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Allocated')}</label>
                <p className="font-semibold text-lg">{selectedRecord.allocated_quantity || 0}</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Returned')}</label>
                <p className="font-semibold text-lg">{selectedRecord.returned_quantity || 0}</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Outstanding')}</label>
                <p className="font-semibold text-lg text-amber-600">{selectedRecord.outstanding_quantity || 0}</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Due date')}</label>
                <p className="font-medium">{selectedRecord.due_date ? formatDateOnly(selectedRecord.due_date) : t('N/A')}</p>
              </div>
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Status')}</label>
                <div className="flex gap-2 flex-wrap">{statusBadge(selectedRecord.status)}{returnBadge(selectedRecord.return_status)}</div>
              </div>
            </div>
            {selectedRecord.justification && (
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Justification')}</label>
                <p className="text-gray-700 bg-gray-50 rounded-lg p-3">{selectedRecord.justification}</p>
              </div>
            )}
            <div className="border-t pt-4 grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Reviewed by')}</label>
                <p className="font-medium">{selectedRecord.reviewer_name || t('Not yet reviewed')}</p>
              </div>
              {selectedRecord.reviewed_at && (
                <div>
                  <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Reviewed at')}</label>
                  <p className="font-medium">{formatDateTime(selectedRecord.reviewed_at)}</p>
                </div>
              )}
              {selectedRecord.allocated_at && (
                <div>
                  <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Allocated at')}</label>
                  <p className="font-medium">{formatDateTime(selectedRecord.allocated_at)}</p>
                </div>
              )}
              {selectedRecord.returned_at && (
                <div>
                  <label className="text-xs text-gray-500 uppercase tracking-wide">{t('Returned on')}</label>
                  <p className="font-medium">{formatDateTime(selectedRecord.returned_at)}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Allocate Modal */}
      <Modal isOpen={showAllocateModal} onClose={() => { setShowAllocateModal(false); setAllocateTarget(null); }} title={t('Allocate Stock')}>
        {allocateTarget && (
          <form onSubmit={handleAllocate} className="space-y-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
              <span className="font-medium">{allocateTarget.item_name}</span> — {t('Requested by')}{' '}
              <span className="font-medium">{allocateTarget.requester_name}</span>
              <br />
              {t('Total requested')}: <span className="font-semibold">{allocateTarget.quantity}</span>
              {' · '}{t('Already allocated')}: <span className="font-semibold">{allocateTarget.allocated_quantity || 0}</span>
              {' · '}{t('Remaining')}: <span className="font-semibold">{remainingOf(allocateTarget)}</span>
            </div>

            <div>
              <label className="form-label">{t('Quantity to allocate')} *</label>
              <input
                type="number"
                className="form-input"
                value={allocateForm.quantity}
                onChange={(e) => setAllocateForm({ ...allocateForm, quantity: e.target.value })}
                min="1"
                max={remainingOf(allocateTarget)}
                required
              />
              <p className="text-xs text-gray-500 mt-1">{t('You can allocate less than the remaining amount.')} {t('Max')}: {remainingOf(allocateTarget)}</p>
            </div>

            {allocateTarget.item_type === 'non-consumable' && (
              <div>
                <label className="form-label">{t('Expected return date')} *</label>
                <input
                  type="date"
                  className="form-input"
                  value={allocateForm.due_date}
                  min={todayStr()}
                  onChange={(e) => setAllocateForm({ ...allocateForm, due_date: e.target.value })}
                  required
                />
              </div>
            )}

            <div>
              <label className="form-label">{t('Reason / Notes')}</label>
              <textarea
                className="form-input"
                rows="3"
                value={allocateForm.notes}
                onChange={(e) => setAllocateForm({ ...allocateForm, notes: e.target.value })}
                placeholder={t('e.g. Partial allocation — only 80 in stock')}
              />
            </div>

            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => { setShowAllocateModal(false); setAllocateTarget(null); }} className="btn-secondary">{t('Cancel')}</button>
              <button type="submit" className="btn-primary flex items-center gap-2">
                <HiOutlineArchive className="w-4 h-4" /> {t('Allocate')} {allocateForm.quantity}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Return Modal */}
      <Modal isOpen={showReturnModal} onClose={() => { setShowReturnModal(false); setReturnTarget(null); }} title={t('Record Return')}>
        {returnTarget && (
          <form onSubmit={handleReturn} className="space-y-4">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
              <span className="font-medium">{returnTarget.item_name}</span> — {t('Requested by')}{' '}
              <span className="font-medium">{returnTarget.requester_name}</span>
              <br />
              {t('Allocated')}: <span className="font-semibold">{returnTarget.allocated_quantity}</span>
              {' · '}{t('Returned')}: <span className="font-semibold">{returnTarget.returned_quantity || 0}</span>
              {' · '}{t('Outstanding')}: <span className="font-semibold">{returnTarget.outstanding_quantity}</span>
              {returnTarget.due_date && (
                <>
                  <br />{t('Due date')}: <span className="font-semibold">{formatDateOnly(returnTarget.due_date)}</span>
                </>
              )}
            </div>

            <div>
              <label className="form-label">{t('Quantity returned')} *</label>
              <input
                type="number"
                className="form-input"
                value={returnForm.quantity}
                onChange={(e) => setReturnForm({ ...returnForm, quantity: e.target.value })}
                min="1"
                max={Number(returnTarget.outstanding_quantity)}
                required
              />
            </div>

            <div>
              <label className="form-label">{t('Condition')} *</label>
              <select
                className="form-input"
                value={returnForm.condition}
                onChange={(e) => setReturnForm({ ...returnForm, condition: e.target.value })}
              >
                <option value="good">{t('Good — restore to available stock')}</option>
                <option value="damaged">{t('Damaged — not restored')}</option>
                <option value="lost">{t('Lost — not restored')}</option>
              </select>
            </div>

            <div>
              <label className="form-label">{t('Return date')} *</label>
              <input
                type="date"
                className="form-input"
                value={returnForm.return_date}
                max={todayStr()}
                onChange={(e) => setReturnForm({ ...returnForm, return_date: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="form-label">{t('Notes')}</label>
              <textarea
                className="form-input"
                rows="2"
                value={returnForm.notes}
                onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
                placeholder={t('Condition details, who returned it, etc.')}
              />
            </div>

            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => { setShowReturnModal(false); setReturnTarget(null); }} className="btn-secondary">{t('Cancel')}</button>
              <button type="submit" className="btn-primary flex items-center gap-2">
                <HiOutlineRefresh className="w-4 h-4" /> {t('Record Return')}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
