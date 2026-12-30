import React, { useEffect, useMemo, useState } from 'react';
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
  Play,
  Pause,
  SkipForward,
  CalendarDays,
  Flame,
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import {
  getSimDayTitle,
  URGENT_CATEGORY_LABELS,
  URGENT_PACE_CONFIG,
} from '../data/urgentTasks';
import {
  formatCountdownMMSS,
  formatDateVN,
  formatVirtualOfficeTime,
  formatVND,
} from '../utils/format';
import type { UrgentPace, UrgentTaskDefinition, Voucher } from '../types/accounting';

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
    vouchers,
    urgentTaskStates,
    activePopupTaskId,
    simDay,
    simElapsedSec,
    simDayDurationMin,
    simRunning,
    urgentPace,
    spawnRandomTasks,
    advanceToNextDay,
    dismissUrgentPopup,
    dismissUrgentTask,
    resetUrgentTasks,
    setUrgentSimConfig,
  } = useAccounting();

  const [selectedDay, setSelectedDay] = useState<number>(simDay);
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'COMPLETED' | 'ALL'>('PENDING');
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedDay(simDay);
  }, [simDay]);

  const totalDaySec = Math.max(60, simDayDurationMin * 60);
  const remainingDaySec = Math.max(0, totalDaySec - simElapsedSec);
  const dayProgressPct = Math.min(100, Math.round((simElapsedSec / totalDaySec) * 100));
  const virtualClock = formatVirtualOfficeTime(simElapsedSec, simDayDurationMin);

  const voucherMap = useMemo(() => new Map(vouchers.map((v) => [v.id, v])), [vouchers]);

  const validStates = useMemo(
    () => urgentTaskStates.filter((s) => Boolean(s.task)),
    [urgentTaskStates]
  );

  const popupState = activePopupTaskId
    ? validStates.find((s) => s.taskId === activePopupTaskId) ?? null
    : null;
  const popupDef = popupState?.task ?? null;

  const totalCompleted = validStates.filter((s) => s.status === 'COMPLETED').length;
  const totalPending = validStates.filter((s) => s.status === 'PENDING').length;

  // Dynamic list of days (Day 1 .. max(simDay, max day in states))
  const maxDay = useMemo(() => {
    const maxFromStates = validStates.reduce((m, s) => Math.max(m, s.task?.dayNumber ?? 1), 1);
    return Math.max(simDay, maxFromStates);
  }, [simDay, validStates]);

  const dayNumbers = useMemo(
    () => Array.from({ length: maxDay }, (_, i) => i + 1),
    [maxDay]
  );

  const selectedDayStates = useMemo(
    () =>
      validStates
        .filter((s) => s.task?.dayNumber === selectedDay)
        .sort((a, b) => (a.task?.stepOrder ?? 0) - (b.task?.stepOrder ?? 0)),
    [validStates, selectedDay]
  );

  const selectedDayPending = selectedDayStates.filter((s) => s.status === 'PENDING');
  const selectedDayCompleted = selectedDayStates.filter((s) => s.status === 'COMPLETED');

  const visibleStates =
    statusFilter === 'PENDING'
      ? selectedDayPending
      : statusFilter === 'COMPLETED'
        ? selectedDayCompleted
        : selectedDayStates;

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
      {/* Live Floating Random Urgent Task Popup */}
      {popupDef && popupState?.status === 'PENDING' && !drawerOpen && (
        <div className="no-print fixed right-4 bottom-20 z-40 w-[395px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border-2 border-amber-400 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-white">
            <div className="flex items-center gap-2 text-[12px] font-bold">
              <BellRing className="h-4 w-4 animate-bounce shrink-0" />
              <span>
                NGÀY {popupDef.dayNumber} • VIỆC #{popupDef.stepOrder} • {popupDef.virtualTime} ({popupDef.code})
              </span>
            </div>
            <button
              onClick={dismissUrgentPopup}
              className="rounded p-0.5 text-white/80 hover:bg-white/20 hover:text-white"
              title="Thu gọn vào Hộp việc hôm nay"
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
                {formatDateVN(popupDef.workDate)} • {formatVND(popupDef.amount)} ₫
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

      {/* Slide-Over Daily Random Accounting Workload Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-gray-200 bg-[#f8f9fb] px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <div className="rounded-lg bg-emerald-100 p-2 text-[#2ca01c]">
                  <CalendarDays className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-[15px] font-bold text-gray-900">
                    Công việc kế toán phát sinh ngẫu nhiên (30 phút/ngày)
                  </h2>
                  <p className="text-[11.5px] text-gray-500">
                    26 dạng nghiệp vụ TM-DV TT99 • Đang chờ: <strong>{totalPending}</strong> • Hoàn thành:{' '}
                    <strong className="text-emerald-700">{totalCompleted}</strong> / {validStates.length} việc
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

            {/* Live 30-Minute Virtual Workday Clock + Pace Controls */}
            <div className="space-y-2.5 border-b border-gray-200 bg-gradient-to-br from-emerald-50/80 via-white to-amber-50/60 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#2ca01c] px-2 py-0.5 text-[11px] font-bold text-white">
                      NGÀY {simDay}
                    </span>
                    <span className="text-[12.5px] font-bold text-gray-900">
                      {getSimDayTitle(simDay)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-gray-600">
                    Giờ làm việc:{' '}
                    <strong className="font-mono text-[#0075c0]">{virtualClock}</strong> / 17:30 •
                    Còn lại trong ngày:{' '}
                    <strong className="font-mono text-amber-700">
                      {formatCountdownMMSS(remainingDaySec)}
                    </strong>
                  </div>
                </div>

                <button
                  onClick={() => void setUrgentSimConfig(!simRunning, simDayDurationMin, urgentPace)}
                  className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11.5px] font-bold ${
                    simRunning
                      ? 'border-emerald-300 bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                      : 'border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200'
                  }`}
                >
                  {simRunning ? (
                    <>
                      <Pause className="h-3.5 w-3.5" /> Đang chạy
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" /> Tiếp tục
                    </>
                  )}
                </button>
              </div>

              {/* Pace & Day Duration Row */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="flex items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-[11.5px]">
                  <span className="font-semibold text-gray-600">Tần suất phát sinh:</span>
                  <select
                    value={urgentPace}
                    onChange={(e) =>
                      void setUrgentSimConfig(simRunning, simDayDurationMin, e.target.value as UrgentPace)
                    }
                    className="bg-transparent font-semibold text-gray-900 outline-none"
                  >
                    {(Object.keys(URGENT_PACE_CONFIG) as UrgentPace[]).map((k) => (
                      <option key={k} value={k}>
                        {URGENT_PACE_CONFIG[k].label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center justify-between gap-2 rounded-md border border-gray-200 bg-white px-2.5 py-1.5 text-[11.5px]">
                  <span className="font-semibold text-gray-600">Thời lượng 1 ngày:</span>
                  <select
                    value={simDayDurationMin}
                    onChange={(e) =>
                      void setUrgentSimConfig(simRunning, Number(e.target.value), urgentPace)
                    }
                    className="bg-transparent font-semibold text-gray-900 outline-none"
                  >
                    <option value={15}>15 phút / ngày</option>
                    <option value={30}>30 phút / ngày (Chuẩn)</option>
                    <option value={60}>60 phút / ngày</option>
                  </select>
                </label>
              </div>

              {/* Day Progress Bar */}
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2ca01c] to-amber-500 transition-all duration-500"
                  style={{ width: `${dayProgressPct}%` }}
                />
              </div>

              {/* Action Buttons (Spawn 1 / Batch +5 / Next Day / Reset) */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => void spawnRandomTasks(1, false)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-amber-500 px-2.5 py-1.5 text-[12px] font-bold text-white hover:bg-amber-600"
                >
                  <Zap className="h-3.5 w-3.5" /> +1 việc ngẫu nhiên
                </button>
                <button
                  onClick={() => void spawnRandomTasks(5, false)}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-orange-600 px-2.5 py-1.5 text-[12px] font-bold text-white hover:bg-orange-700"
                >
                  <Flame className="h-3.5 w-3.5" /> +5 việc ngẫu nhiên
                </button>
                <button
                  onClick={() => void advanceToNextDay()}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-emerald-800 hover:bg-emerald-50"
                  title="Chuyển sang Ngày tiếp theo (vô hạn ngày) với 5 việc mới đầu ngày"
                >
                  <SkipForward className="h-3.5 w-3.5" /> Sang ngày mới
                </button>
                <button
                  onClick={() => {
                    if (window.confirm('Xóa toàn bộ danh sách việc hiện tại và bắt đầu lại từ Ngày 1?')) {
                      void resetUrgentTasks();
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2 py-1.5 text-[12px] font-medium text-gray-700 hover:bg-gray-50"
                  title="Làm mới từ Ngày 1"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Dynamic Day Tabs (unlimited days) */}
            <div className="flex overflow-x-auto border-b border-gray-200 bg-gray-50">
              {dayNumbers.map((dayNum) => {
                const list = validStates.filter((s) => s.task?.dayNumber === dayNum);
                const doneCount = list.filter((s) => s.status === 'COMPLETED').length;
                const pendingCount = list.filter((s) => s.status === 'PENDING').length;
                const isSelected = selectedDay === dayNum;
                const isCurrent = simDay === dayNum;

                return (
                  <button
                    key={dayNum}
                    onClick={() => setSelectedDay(dayNum)}
                    className={`flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2 text-[12px] transition ${
                      isSelected
                        ? 'border-[#2ca01c] bg-white font-bold text-[#2ca01c]'
                        : 'border-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    }`}
                  >
                    <span>Ngày {dayNum}</span>
                    {isCurrent && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#2ca01c]"
                        title="Ngày hiện tại"
                      />
                    )}
                    <span className="text-[10.5px] font-normal text-gray-500">
                      ({doneCount}/{list.length})
                    </span>
                    {pendingCount > 0 && (
                      <span className="rounded-full bg-rose-500 px-1.5 text-[9.5px] font-bold text-white">
                        {pendingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Status Filter Sub-Tabs */}
            <div className="flex items-center justify-between border-b border-gray-100 bg-slate-50 px-4 py-1.5">
              <div className="flex items-center gap-1">
                {[
                  { id: 'PENDING', label: `Chờ xử lý (${selectedDayPending.length})` },
                  { id: 'COMPLETED', label: `Hoàn thành (${selectedDayCompleted.length})` },
                  { id: 'ALL', label: `Tất cả (${selectedDayStates.length})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setStatusFilter(tab.id as 'PENDING' | 'COMPLETED' | 'ALL')}
                    className={`rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition ${
                      statusFilter === tab.id
                        ? 'bg-[#2ca01c] text-white'
                        : 'text-gray-600 hover:bg-gray-200/70'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <span className="hidden text-[11px] text-gray-500 sm:inline">
                {URGENT_PACE_CONFIG[urgentPace].desc}
              </span>
            </div>

            {/* Ordered List of Spawned Tasks for Selected Day */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {visibleStates.length === 0 ? (
                <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 p-8 text-center">
                  <Clock className="mx-auto h-8 w-8 text-gray-400" />
                  <p className="mt-2 text-[13px] font-semibold text-gray-700">
                    {statusFilter === 'PENDING'
                      ? `Bạn đã xử lý xong toàn bộ việc chờ của Ngày ${selectedDay}!`
                      : 'Chưa có công việc nào trong mục này.'}
                  </p>
                  <p className="mt-1 text-[12px] text-gray-500">
                    Bấm <strong>“+5 việc ngẫu nhiên”</strong> ở trên để nhận thêm ngay một loạt nghiệp vụ mới, hoặc chờ hệ thống tự báo việc phát sinh tiếp theo.
                  </p>
                </div>
              ) : (
                visibleStates.map((st) => {
                  const def = st.task!;
                  const linkedVoucher = st.voucherId ? voucherMap.get(st.voucherId) : undefined;
                  const showHint = Boolean(revealedHints[def.id]);

                  return (
                    <div
                      key={st.taskId}
                      className={`rounded-xl border p-3.5 transition ${
                        st.status === 'COMPLETED'
                          ? 'border-emerald-200 bg-emerald-50/40'
                          : st.passedCheck === false
                            ? 'border-rose-300 bg-rose-50/40'
                            : st.status === 'PENDING'
                              ? 'border-amber-300 bg-white shadow-xs ring-1 ring-amber-100'
                              : 'border-gray-200 bg-gray-50/70 opacity-80'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-1.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${
                              st.status === 'COMPLETED'
                                ? 'bg-emerald-600 text-white'
                                : st.status === 'PENDING'
                                  ? 'bg-[#2ca01c] text-white'
                                  : 'bg-gray-200 text-gray-700'
                            }`}
                          >
                            Việc #{def.stepOrder}
                          </span>
                          <span className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-[#0075c0]">
                            <Clock className="h-3 w-3" /> {def.virtualTime}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-gray-500">
                            • {def.code}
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
                        {st.status === 'DISMISSED' && (
                          <span className="text-[11px] font-semibold text-gray-500">Đã bỏ qua</span>
                        )}
                      </div>

                      <div className="mt-1.5 text-[13.5px] font-bold text-gray-900">{def.title}</div>
                      <div className="text-[11.5px] text-gray-500">
                        Người gửi: <strong>{def.sender}</strong> ({def.senderRole}) • Ngày HT:{' '}
                        <strong>{formatDateVN(def.workDate)}</strong> • Giá trị:{' '}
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
                          <strong>💡 Gợi ý định khoản:</strong> {def.hint}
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
                          {st.status === 'DISMISSED' && (
                            <button
                              onClick={() => {
                                onCloseDrawer();
                                onHandleTask(def);
                              }}
                              className="rounded border border-[#2ca01c] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#2ca01c] hover:bg-emerald-50"
                            >
                              Làm lại →
                            </button>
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
