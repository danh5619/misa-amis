import React, { useState } from 'react';
import {
  BellRing,
  X,
  Zap,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Lightbulb,
  RotateCcw,
  ArrowRight,
  Edit3,
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { URGENT_CATEGORY_LABELS, URGENT_TASKS } from '../data/urgentTasks';
import { formatVND } from '../utils/format';
import type { UrgentTaskDefinition, Voucher } from '../types/accounting';

interface UrgentTaskCenterProps {
  drawerOpen: boolean;
  onCloseDrawer: () => void;
  onHandleTask: (task: UrgentTaskDefinition) => void;
  onOpenExistingVoucher: (voucher: Voucher, task: UrgentTaskDefinition) => void;
}

export const UrgentTaskCenter: React.FC<UrgentTaskCenterProps> = ({
  drawerOpen,
  onCloseDrawer,
  onHandleTask,
  onOpenExistingVoucher,
}) => {
  const {
    company,
    vouchers,
    urgentTaskStates,
    activePopupTaskId,
    triggerNextUrgentTask,
    dismissUrgentPopup,
    dismissUrgentTask,
    resetUrgentTasks,
    setUrgentSimConfig,
  } = useAccounting();

  const [filterTab, setFilterTab] = useState<'PENDING' | 'COMPLETED' | 'ALL'>('PENDING');
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});

  const simEnabled = company?.urgentSimEnabled ?? true;
  const intervalSec = company?.urgentIntervalSec ?? 90;

  const taskMap = new Map(URGENT_TASKS.map((t) => [t.id, t]));
  const voucherMap = new Map(vouchers.map((v) => [v.id, v]));

  const popupDef = activePopupTaskId ? taskMap.get(activePopupTaskId) ?? null : null;
  const popupState = activePopupTaskId
    ? urgentTaskStates.find((s) => s.taskId === activePopupTaskId)
    : null;

  const pendingStates = urgentTaskStates.filter((s) => s.status === 'PENDING');
  const completedStates = urgentTaskStates.filter((s) => s.status === 'COMPLETED');

  const visibleStates =
    filterTab === 'PENDING'
      ? pendingStates
      : filterTab === 'COMPLETED'
        ? completedStates
        : urgentTaskStates;

  const priorityBadge = (p: UrgentTaskDefinition['priority']) => {
    if (p === 'KHAN_CAP')
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10.5px] font-bold text-rose-700">
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-rose-600" />
          KHẨN CẤP
        </span>
      );
    if (p === 'GAP')
      return (
        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10.5px] font-bold text-amber-800">
          VIỆC GẤP
        </span>
      );
    return (
      <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10.5px] font-semibold text-blue-700">
        PHÁT SINH
      </span>
    );
  };

  return (
    <>
      {/* Live Floating Urgent Task Popup (while working normally) */}
      {popupDef && popupState?.status === 'PENDING' && !drawerOpen && (
        <div className="no-print fixed right-4 bottom-20 z-40 w-[370px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border-2 border-amber-400 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-white">
            <div className="flex items-center gap-2 text-[12.5px] font-bold">
              <BellRing className="h-4 w-4 animate-bounce" />
              <span>VIỆC PHÁT SINH ĐỘT XUẤT • {popupDef.code}</span>
            </div>
            <button
              onClick={dismissUrgentPopup}
              className="rounded p-0.5 text-white/80 hover:bg-white/20 hover:text-white"
              title="Thu gọn vào Hộp thư Việc gấp"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-2.5 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="text-[12px] font-semibold text-gray-800">
                {popupDef.sender}{' '}
                <span className="font-normal text-gray-500">({popupDef.senderRole})</span>
              </div>
              {priorityBadge(popupDef.priority)}
            </div>

            <div className="text-[13.5px] font-bold text-gray-900">{popupDef.title}</div>

            <p className="rounded-lg bg-amber-50/70 p-2.5 text-[12.5px] leading-relaxed text-gray-800">
              “{popupDef.message}”
            </p>

            <div className="flex items-center justify-between text-[12px]">
              <span
                className={`rounded px-2 py-0.5 text-[11px] font-semibold ${URGENT_CATEGORY_LABELS[popupDef.category].color}`}
              >
                {URGENT_CATEGORY_LABELS[popupDef.category].label}
              </span>
              <span className="font-bold text-gray-900 num">
                Số tiền: {formatVND(popupDef.amount)} ₫
              </span>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                onClick={() => {
                  dismissUrgentPopup();
                  onHandleTask(popupDef);
                }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-[#2ca01c] px-3 py-2 text-[12.5px] font-bold text-white shadow-xs hover:bg-[#248a16]"
              >
                Xử lý & Hạch toán ngay <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                onClick={dismissUrgentPopup}
                className="rounded-md border border-gray-300 bg-white px-2.5 py-2 text-[12px] font-medium text-gray-700 hover:bg-gray-50"
              >
                Để sau
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Slide-Over Urgent Task Inbox Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-gray-200 bg-[#f8f9fb] px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-amber-100 p-2 text-amber-700">
                  <BellRing className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-[15px] font-bold text-gray-900">
                    Hộp thư Việc phát sinh đột xuất
                  </h2>
                  <p className="text-[11.5px] text-gray-500">
                    Mô phỏng tình huống thực tế doanh nghiệp • Hoàn thành: {completedStates.length}/
                    {URGENT_TASKS.length}
                  </p>
                </div>
              </div>
              <button
                onClick={onCloseDrawer}
                className="rounded-md p-1 text-gray-400 hover:bg-gray-200 hover:text-gray-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Simulator Control Bar */}
            <div className="space-y-2.5 border-b border-gray-200 bg-amber-50/50 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-gray-800">
                  <input
                    type="checkbox"
                    checked={simEnabled}
                    onChange={(e) => void setUrgentSimConfig(e.target.checked, intervalSec)}
                    className="h-4 w-4 accent-[#2ca01c]"
                  />
                  Tự động báo việc gấp khi đang hạch toán
                </label>
                <select
                  disabled={!simEnabled}
                  value={intervalSec}
                  onChange={(e) => void setUrgentSimConfig(simEnabled, Number(e.target.value))}
                  className="rounded border border-gray-300 bg-white px-2 py-1 text-[12px] disabled:opacity-50"
                >
                  <option value={45}>Mỗi 45 giây (Nhanh)</option>
                  <option value={90}>Mỗi 90 giây (Vừa)</option>
                  <option value={180}>Mỗi 3 phút (Thoải mái)</option>
                  <option value={300}>Mỗi 5 phút</option>
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => void triggerNextUrgentTask(true)}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-[12.5px] font-bold text-white hover:bg-amber-600"
                >
                  <Zap className="h-4 w-4" /> Phát sinh 1 việc gấp ngay!
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Làm mới toàn bộ 16 tình huống việc phát sinh gấp?')) {
                      void resetUrgentTasks();
                    }
                  }}
                  className="flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[12px] font-medium text-gray-700 hover:bg-gray-50"
                  title="Làm mới lại 16 tình huống"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Làm mới
                </button>
              </div>
            </div>

            {/* Filter Tabs */}
            <div className="flex border-b border-gray-200 px-4">
              {[
                { id: 'PENDING', label: `Chờ xử lý (${pendingStates.length})` },
                { id: 'COMPLETED', label: `Hoàn thành (${completedStates.length})` },
                { id: 'ALL', label: `Tất cả (${urgentTaskStates.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => setFilterTab(t.id as 'PENDING' | 'COMPLETED' | 'ALL')}
                  className={`border-b-2 px-3 py-2 text-[12.5px] font-semibold ${
                    filterTab === t.id
                      ? 'border-[#2ca01c] text-[#2ca01c]'
                      : 'border-transparent text-gray-500 hover:text-gray-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Task List */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {visibleStates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-8 text-center">
                  <Clock className="mx-auto h-8 w-8 text-gray-400" />
                  <p className="mt-2 text-[13px] font-semibold text-gray-700">
                    {filterTab === 'PENDING'
                      ? 'Hiện chưa có việc gấp nào chờ xử lý!'
                      : 'Chưa có dữ liệu trong mục này.'}
                  </p>
                  <p className="mt-1 text-[12px] text-gray-500">
                    Bấm <strong>“Phát sinh 1 việc gấp ngay!”</strong> ở trên để nhận tình huống thực chiến ngay lập tức, hoặc đợi hệ thống tự gửi thông báo khi bạn đang làm việc.
                  </p>
                </div>
              ) : (
                visibleStates.map((st) => {
                  const def = taskMap.get(st.taskId);
                  if (!def) return null;
                  const linkedVoucher = st.voucherId ? voucherMap.get(st.voucherId) : undefined;
                  const showHint = Boolean(revealedHints[def.id]);

                  return (
                    <div
                      key={st.taskId}
                      className={`rounded-xl border p-3.5 shadow-2xs ${
                        st.status === 'COMPLETED'
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : st.passedCheck === false
                            ? 'border-rose-300 bg-rose-50/40'
                            : 'border-gray-200 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11.5px] font-bold text-[#0075c0]">
                            {def.code}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10.5px] font-semibold ${URGENT_CATEGORY_LABELS[def.category].color}`}
                          >
                            {URGENT_CATEGORY_LABELS[def.category].label}
                          </span>
                          {st.status === 'PENDING' && priorityBadge(def.priority)}
                        </div>
                        {st.status === 'COMPLETED' && (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" /> Hoàn thành ({st.voucherNo})
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 text-[13.5px] font-bold text-gray-900">{def.title}</div>
                      <div className="text-[11.5px] text-gray-500">
                        Từ: <strong>{def.sender}</strong> ({def.senderRole}) • Số tiền:{' '}
                        <strong className="text-gray-800 num">{formatVND(def.amount)} ₫</strong>
                      </div>

                      <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-[12px] leading-relaxed text-gray-700">
                        “{def.message}”
                      </p>

                      {st.feedback && (
                        <div
                          className={`mt-2 flex items-start gap-1.5 rounded-lg p-2 text-[11.5px] ${
                            st.passedCheck
                              ? 'bg-emerald-100/70 text-emerald-900'
                              : 'bg-rose-100/80 text-rose-900'
                          }`}
                        >
                          {st.passedCheck ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          ) : (
                            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600" />
                          )}
                          <span>{st.feedback}</span>
                        </div>
                      )}

                      {showHint && (
                        <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-[11.5px] text-amber-900">
                          <strong>💡 Gợi ý:</strong> {def.hint}
                        </div>
                      )}

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                        <button
                          onClick={() =>
                            setRevealedHints((prev) => ({ ...prev, [def.id]: !prev[def.id] }))
                          }
                          className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-amber-700 hover:underline"
                        >
                          <Lightbulb className="h-3.5 w-3.5" />
                          {showHint ? 'Ẩn gợi ý' : 'Xem gợi ý định khoản'}
                        </button>

                        <div className="flex items-center gap-1.5">
                          {linkedVoucher && st.passedCheck === false && (
                            <button
                              onClick={() => {
                                onCloseDrawer();
                                onOpenExistingVoucher(linkedVoucher, def);
                              }}
                              className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-rose-700"
                            >
                              <Edit3 className="h-3 w-3" /> Sửa {linkedVoucher.voucherNo}
                            </button>
                          )}
                          {st.status === 'PENDING' && (
                            <>
                              <button
                                onClick={() => void dismissUrgentTask(def.id)}
                                className="rounded border border-gray-300 px-2.5 py-1 text-[11.5px] font-medium text-gray-600 hover:bg-gray-50"
                              >
                                Bỏ qua
                              </button>
                              <button
                                onClick={() => {
                                  onCloseDrawer();
                                  onHandleTask(def);
                                }}
                                className="rounded bg-[#2ca01c] px-3 py-1 text-[11.5px] font-bold text-white hover:bg-[#248a16]"
                              >
                                Xử lý ngay →
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
