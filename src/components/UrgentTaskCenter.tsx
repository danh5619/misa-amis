import React, { useEffect, useState } from 'react';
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
  Lock,
  CalendarDays,
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import {
  SIM_DAY_META,
  TOTAL_SIM_DAYS,
  URGENT_CATEGORY_LABELS,
  URGENT_TASKS,
} from '../data/urgentTasks';
import {
  formatCountdownMMSS,
  formatDateVN,
  formatVirtualOfficeTime,
  formatVND,
} from '../utils/format';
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
    vouchers,
    urgentTaskStates,
    activePopupTaskId,
    simDay,
    simElapsedSec,
    simDayDurationMin,
    simRunning,
    triggerNextScheduledTask,
    advanceToNextDay,
    dismissUrgentPopup,
    dismissUrgentTask,
    resetUrgentTasks,
    setUrgentSimConfig,
  } = useAccounting();

  const [selectedDay, setSelectedDay] = useState<number>(simDay);
  const [revealedHints, setRevealedHints] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setSelectedDay(simDay);
  }, [simDay]);

  const totalDaySec = Math.max(60, simDayDurationMin * 60);
  const remainingDaySec = Math.max(0, totalDaySec - simElapsedSec);
  const dayProgressPct = Math.min(100, Math.round((simElapsedSec / totalDaySec) * 100));
  const virtualClock = formatVirtualOfficeTime(simElapsedSec, simDayDurationMin);

  const taskMap = new Map(URGENT_TASKS.map((t) => [t.id, t]));
  const stateMap = new Map(urgentTaskStates.map((s) => [s.taskId, s]));
  const voucherMap = new Map(vouchers.map((v) => [v.id, v]));

  const popupDef = activePopupTaskId ? taskMap.get(activePopupTaskId) ?? null : null;
  const popupState = activePopupTaskId ? stateMap.get(activePopupTaskId) ?? null : null;

  const totalCompleted = urgentTaskStates.filter((s) => s.status === 'COMPLETED').length;
  const selectedDayMeta = SIM_DAY_META[selectedDay];
  const currentDayMeta = SIM_DAY_META[simDay];

  const selectedDayTasks = URGENT_TASKS.filter((t) => t.dayNumber === selectedDay).sort(
    (a, b) => a.stepOrder - b.stepOrder
  );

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
        THEO LỊCH
      </span>
    );
  };

  const getStepWaitSec = (task: UrgentTaskDefinition): number => {
    const triggerSec = Math.round((task.triggerMinute / 30) * totalDaySec);
    const effectiveSec = task.dayNumber === 1 && task.stepOrder === 1 ? 5 : triggerSec;
    return Math.max(0, effectiveSec - simElapsedSec);
  };

  return (
    <>
      {/* Live Floating Urgent Task Popup (while working normally) */}
      {popupDef && popupState?.status === 'PENDING' && !drawerOpen && (
        <div className="no-print fixed right-4 bottom-20 z-40 w-[390px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border-2 border-amber-400 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-gradient-to-r from-amber-500 to-orange-500 px-3.5 py-2 text-white">
            <div className="flex items-center gap-2 text-[12px] font-bold">
              <BellRing className="h-4 w-4 animate-bounce shrink-0" />
              <span>
                NGÀY {popupDef.dayNumber} • BƯỚC {popupDef.stepOrder}/5 • {popupDef.virtualTime} ({popupDef.code})
              </span>
            </div>
            <button
              onClick={dismissUrgentPopup}
              className="rounded p-0.5 text-white/80 hover:bg-white/20 hover:text-white"
              title="Thu gọn vào Lịch công việc hôm nay"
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
                Ngày {formatDateVN(popupDef.workDate)} • {formatVND(popupDef.amount)} ₫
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

      {/* Slide-Over Daily Ordered Accounting Schedule Drawer */}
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
                    Lịch công việc kế toán theo ngày (30 phút/ngày)
                  </h2>
                  <p className="text-[11.5px] text-gray-500">
                    Thứ tự Bước 1 → Bước 5 mỗi ngày • Hoàn thành toàn chu trình: {totalCompleted}/
                    {URGENT_TASKS.length} nghiệp vụ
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

            {/* Live 30-Minute Virtual Workday Clock Card */}
            <div className="space-y-2.5 border-b border-gray-200 bg-gradient-to-br from-emerald-50/80 via-white to-amber-50/60 px-4 py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-[#2ca01c] px-2 py-0.5 text-[11px] font-bold text-white">
                      ĐANG Ở NGÀY {simDay}/{TOTAL_SIM_DAYS}
                    </span>
                    <span className="text-[12.5px] font-bold text-gray-900">
                      {currentDayMeta?.title}
                    </span>
                  </div>
                  <div className="mt-0.5 text-[11.5px] text-gray-600">
                    Giờ hành chính giả lập:{' '}
                    <strong className="font-mono text-[#0075c0]">{virtualClock}</strong> / 17:30 •
                    Còn lại trong ngày:{' '}
                    <strong className="font-mono text-amber-700">
                      {formatCountdownMMSS(remainingDaySec)}
                    </strong>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => void setUrgentSimConfig(!simRunning, simDayDurationMin)}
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
                  <select
                    value={simDayDurationMin}
                    onChange={(e) => void setUrgentSimConfig(simRunning, Number(e.target.value))}
                    className="rounded border border-gray-300 bg-white px-2 py-1 text-[11.5px] font-medium text-gray-700"
                    title="Thời lượng thực tế của 1 ngày làm việc kế toán"
                  >
                    <option value={15}>15 phút / ngày</option>
                    <option value={30}>30 phút / ngày (Chuẩn)</option>
                    <option value={60}>60 phút / ngày</option>
                  </select>
                </div>
              </div>

              {/* Day Progress Bar */}
              <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#2ca01c] to-amber-500 transition-all duration-500"
                  style={{ width: `${dayProgressPct}%` }}
                />
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => void triggerNextScheduledTask()}
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-[12px] font-bold text-white hover:bg-amber-600"
                >
                  <Zap className="h-3.5 w-3.5" /> Phát sinh bước tiếp theo ngay
                </button>
                <button
                  onClick={() => void advanceToNextDay()}
                  disabled={simDay >= TOTAL_SIM_DAYS}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-white px-2.5 py-1.5 text-[12px] font-semibold text-emerald-800 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-45"
                  title="Chuyển ngay sang ngày làm việc tiếp theo"
                >
                  <SkipForward className="h-3.5 w-3.5" /> Sang ngày mới
                </button>
                <button
                  onClick={() => {
                    if (
                      window.confirm(
                        'Khởi động lại toàn bộ lịch 5 ngày làm việc kế toán (25 nghiệp vụ) từ Ngày 1?'
                      )
                    ) {
                      void resetUrgentTasks();
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[12px] font-medium text-gray-700 hover:bg-gray-50"
                  title="Làm mới lại 5 ngày"
                >
                  <RotateCcw className="h-3.5 w-3.5" /> Làm mới
                </button>
              </div>
            </div>

            {/* 5-Day Selector Tabs */}
            <div className="grid grid-cols-5 border-b border-gray-200 bg-gray-50">
              {Array.from({ length: TOTAL_SIM_DAYS }, (_, i) => i + 1).map((dayNum) => {
                const dayList = URGENT_TASKS.filter((t) => t.dayNumber === dayNum);
                const doneCount = dayList.filter(
                  (t) => stateMap.get(t.id)?.status === 'COMPLETED'
                ).length;
                const pendingCount = dayList.filter(
                  (t) => stateMap.get(t.id)?.status === 'PENDING'
                ).length;
                const isSelected = selectedDay === dayNum;
                const isCurrent = simDay === dayNum;
                const isFuture = dayNum > simDay;

                return (
                  <button
                    key={dayNum}
                    onClick={() => setSelectedDay(dayNum)}
                    className={`relative flex flex-col items-center border-b-2 px-1 py-2 text-[11.5px] transition ${
                      isSelected
                        ? 'border-[#2ca01c] bg-white font-bold text-[#2ca01c]'
                        : isFuture
                          ? 'border-transparent text-gray-400 hover:bg-gray-100 hover:text-gray-600'
                          : 'border-transparent text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span>Ngày {dayNum}</span>
                      {isCurrent && (
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#2ca01c]"
                          title="Ngày hiện tại"
                        />
                      )}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1 text-[10px]">
                      <span
                        className={
                          doneCount === dayList.length
                            ? 'font-bold text-emerald-600'
                            : 'text-gray-500'
                        }
                      >
                        {doneCount}/{dayList.length}
                      </span>
                      {pendingCount > 0 && (
                        <span className="rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                          {pendingCount}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Selected Day Focus Banner */}
            {selectedDayMeta && (
              <div className="border-b border-gray-100 bg-slate-50 px-4 py-2 text-[11.5px] text-gray-700">
                <div className="font-bold text-gray-900">{selectedDayMeta.title}</div>
                <div className="text-gray-600">Trọng tâm: {selectedDayMeta.focus}</div>
              </div>
            )}

            {/* Strict Chronological Step List (Bước 1 → Bước 5) */}
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {selectedDayTasks.map((def) => {
                const st = stateMap.get(def.id);
                const linkedVoucher = st?.voucherId ? voucherMap.get(st.voucherId) : undefined;
                const showHint = Boolean(revealedHints[def.id]);
                const isFutureDay = selectedDay > simDay;
                const isPastDay = selectedDay < simDay;
                const isLockedToday = selectedDay === simDay && !st;
                const waitSec = isLockedToday ? getStepWaitSec(def) : 0;

                return (
                  <div
                    key={def.id}
                    className={`rounded-xl border p-3.5 transition ${
                      st?.status === 'COMPLETED'
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : st?.passedCheck === false
                          ? 'border-rose-300 bg-rose-50/40'
                          : st?.status === 'PENDING'
                            ? 'border-amber-300 bg-white shadow-xs ring-1 ring-amber-100'
                            : st?.status === 'DISMISSED'
                              ? 'border-gray-200 bg-gray-50/70 opacity-80'
                              : 'border-dashed border-gray-300 bg-gray-50/60'
                    }`}
                  >
                    {/* Step Top Meta Row */}
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10.5px] font-bold ${
                            st?.status === 'COMPLETED'
                              ? 'bg-emerald-600 text-white'
                              : st?.status === 'PENDING'
                                ? 'bg-[#2ca01c] text-white'
                                : 'bg-gray-200 text-gray-700'
                          }`}
                        >
                          Bước {def.stepOrder}/5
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
                        {st?.status === 'PENDING' && priorityBadge(def.priority)}
                      </div>

                      {st?.status === 'COMPLETED' && (
                        <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-emerald-700">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Hoàn thành ({st.voucherNo})
                        </span>
                      )}
                      {st?.status === 'DISMISSED' && (
                        <span className="text-[11px] font-semibold text-gray-500">Đã bỏ qua</span>
                      )}
                      {isLockedToday && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gray-200 px-2 py-0.5 font-mono text-[10.5px] font-semibold text-gray-700">
                          <Lock className="h-3 w-3" /> Sau {formatCountdownMMSS(waitSec)}
                        </span>
                      )}
                      {isFutureDay && !st && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-gray-200 px-2 py-0.5 text-[10.5px] font-semibold text-gray-600">
                          <Lock className="h-3 w-3" /> Chờ sang Ngày {selectedDay}
                        </span>
                      )}
                    </div>

                    {/* Title & Sender */}
                    <div className="mt-1.5 text-[13.5px] font-bold text-gray-900">{def.title}</div>
                    <div className="text-[11.5px] text-gray-500">
                      Người gửi: <strong>{def.sender}</strong> ({def.senderRole}) • Giá trị:{' '}
                      <strong className="text-gray-800 num">{formatVND(def.amount)} ₫</strong>
                    </div>

                    {/* Body (unlocked or past day) vs locked preview */}
                    {st || isPastDay ? (
                      <>
                        <p className="mt-2 rounded-lg bg-slate-50 p-2.5 text-[12px] leading-relaxed text-gray-700">
                          “{def.message}”
                        </p>

                        {st?.feedback && (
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
                            {linkedVoucher && st?.passedCheck === false && (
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
                            {st?.status === 'PENDING' && (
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
                            {(st?.status === 'DISMISSED' || (!st && isPastDay)) && (
                              <button
                                onClick={() => {
                                  onCloseDrawer();
                                  onHandleTask(def);
                                }}
                                className="rounded border border-[#2ca01c] bg-white px-2.5 py-1 text-[11.5px] font-semibold text-[#2ca01c] hover:bg-emerald-50"
                              >
                                Hạch toán bổ sung →
                              </button>
                            )}
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="mt-2 flex items-center justify-between rounded-lg bg-white/80 px-2.5 py-2 text-[11.5px] text-gray-500">
                        <span>
                          {isLockedToday
                            ? `Tự động phát sinh vào lúc ${def.virtualTime} (còn ${formatCountdownMMSS(waitSec)} theo đồng hồ ${simDayDurationMin} phút/ngày).`
                            : `Thuộc lịch trình Ngày ${selectedDay} (${formatDateVN(def.workDate)}).`}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
