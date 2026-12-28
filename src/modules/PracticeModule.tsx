import React, { useEffect, useMemo, useState } from 'react';
import {
  GraduationCap,
  CheckCircle2,
  XCircle,
  Lightbulb,
  Plus,
  Trash2,
  Award,
  Send,
  RotateCcw,
} from 'lucide-react';
import { PRACTICE_EXERCISES } from '../data/practiceExercises';
import { useAccounting } from '../context/AccountingContext';
import { gradePracticeSubmission, type PracticeGradeResult } from '../engine/accountingEngine';
import { formatVND, generateId, parseSafeNonNegativeNumber } from '../utils/format';
import type { ExerciseDifficulty, JournalLine, VoucherType } from '../types/accounting';

interface PracticeModuleProps {
  onPostExerciseToLedger: (type: VoucherType, description: string, lines: JournalLine[]) => void;
}

const DIFF_LABELS: Record<ExerciseDifficulty, { label: string; badge: string }> = {
  CO_BAN: { label: 'Cơ bản', badge: 'bg-emerald-100 text-emerald-800' },
  TRUNG_BINH: { label: 'Trung bình', badge: 'bg-blue-100 text-blue-800' },
  NANG_CAO: { label: 'Nâng cao', badge: 'bg-purple-100 text-purple-800' },
  TT99_MOI: { label: 'Điểm mới TT99/2025', badge: 'bg-amber-100 text-amber-900' },
};

export const PracticeModule: React.FC<PracticeModuleProps> = ({ onPostExerciseToLedger }) => {
  const { accounts, exerciseAttempts, saveExerciseAttempt, notify } = useAccounting();
  const [filterDiff, setFilterDiff] = useState<'ALL' | ExerciseDifficulty>('ALL');
  const [selectedId, setSelectedId] = useState<string>(PRACTICE_EXERCISES[0].id);
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);
  const [gradeResult, setGradeResult] = useState<PracticeGradeResult | null>(null);

  const [entries, setEntries] = useState<{ id: string; debitAccount: string; creditAccount: string; amount: number }[]>([
    { id: generateId('pe'), debitAccount: '', creditAccount: '', amount: 0 },
  ]);

  const attemptMap = useMemo(
    () => new Map(exerciseAttempts.map((a) => [a.exerciseId, a])),
    [exerciseAttempts]
  );

  const filteredList = useMemo(
    () =>
      PRACTICE_EXERCISES.filter((e) => filterDiff === 'ALL' || e.difficulty === filterDiff),
    [filterDiff]
  );

  const activeEx =
    PRACTICE_EXERCISES.find((e) => e.id === selectedId) ?? PRACTICE_EXERCISES[0];

  const detailAccounts = useMemo(
    () =>
      accounts.filter(
        (a) => !accounts.some((o) => o.code !== a.code && o.code.startsWith(a.code))
      ),
    [accounts]
  );

  // Sync saved entries on mount or when exerciseAttempts changes (e.g., resetToBlank / importJSON)
  useEffect(() => {
    const prev = attemptMap.get(activeEx.id);
    if (prev && prev.userEntries.length > 0) {
      setEntries(prev.userEntries.map((u) => ({ ...u, id: generateId('pe') })));
    } else if (exerciseAttempts.length === 0) {
      setEntries([{ id: generateId('pe'), debitAccount: '', creditAccount: '', amount: 0 }]);
      setGradeResult(null);
    }
  }, [activeEx.id, attemptMap, exerciseAttempts.length]);

  // If filter hides the currently selected exercise, auto-select first visible item
  useEffect(() => {
    if (filteredList.length > 0 && !filteredList.some((e) => e.id === selectedId)) {
      setSelectedId(filteredList[0].id);
      setShowHint(false);
      setShowSolution(false);
      setGradeResult(null);
    }
  }, [filteredList, selectedId]);

  const completedCount = exerciseAttempts.filter((a) => a.completed).length;
  const progressPct = Math.round((completedCount / PRACTICE_EXERCISES.length) * 100);

  const selectExercise = (id: string) => {
    setSelectedId(id);
    setShowHint(false);
    setShowSolution(false);
    setGradeResult(null);
    const prev = attemptMap.get(id);
    if (prev && prev.userEntries.length > 0) {
      setEntries(prev.userEntries.map((u) => ({ ...u, id: generateId('pe') })));
    } else {
      setEntries([{ id: generateId('pe'), debitAccount: '', creditAccount: '', amount: 0 }]);
    }
  };

  const handleGrade = async () => {
    const res = gradePracticeSubmission(activeEx, entries);
    setGradeResult(res);
    await saveExerciseAttempt({
      exerciseId: activeEx.id,
      completed: res.passed,
      score: res.score,
      lastSubmittedAt: new Date().toISOString(),
      userEntries: entries.map(({ debitAccount, creditAccount, amount }) => ({
        debitAccount,
        creditAccount,
        amount,
      })),
    });

    if (res.passed) {
      notify(`Xuất sắc! Bạn đạt 100/100 điểm cho bài ${activeEx.code}.`, 'success');
    } else {
      notify(`Đạt ${res.score}/100 điểm — hãy xem chi tiết góp ý bên dưới để chỉnh lại.`, 'info');
    }
  };

  const handleResetInput = () => {
    setEntries([{ id: generateId('pe'), debitAccount: '', creditAccount: '', amount: 0 }]);
    setGradeResult(null);
    setShowSolution(false);
  };

  return (
    <div className="space-y-4">
      {/* Header + Progress */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg bg-emerald-100 p-2 text-[#2ca01c]">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-[19px] font-bold text-gray-900">
              Trung tâm Thực hành định khoản Nợ / Có (Thông tư 99/2025/TT-BTC)
            </h2>
            <p className="text-[12px] text-gray-500">
              18 tình huống thực tế doanh nghiệp từ Cơ bản đến Điểm mới TT99 — tự động chấm điểm, giải thích & ghi thẳng vào sổ
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-white px-4 py-2">
          <Award className="h-5 w-5 text-[#2ca01c]" />
          <div>
            <div className="text-[11.5px] font-semibold text-gray-600">
              Tiến độ hoàn thành: <span className="text-[#2ca01c]">{completedCount}/{PRACTICE_EXERCISES.length}</span> ({progressPct}%)
            </div>
            <div className="mt-1 h-1.5 w-36 overflow-hidden rounded-full bg-gray-200">
              <div
                className="h-full rounded-full bg-[#2ca01c] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { k: 'ALL', label: `Tất cả (${PRACTICE_EXERCISES.length})` },
            { k: 'CO_BAN', label: 'Cơ bản' },
            { k: 'TRUNG_BINH', label: 'Trung bình' },
            { k: 'TT99_MOI', label: '★ Điểm mới TT99/2025' },
            { k: 'NANG_CAO', label: 'Nâng cao' },
          ] as const
        ).map((f) => (
          <button
            key={f.k}
            onClick={() => setFilterDiff(f.k)}
            className={`rounded-full px-3 py-1 text-[12px] font-semibold transition ${
              filterDiff === f.k
                ? 'bg-[#2ca01c] text-white'
                : 'border border-gray-200 bg-white text-gray-600 hover:bg-gray-100'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left Exercise List */}
        <div className="max-h-[70vh] space-y-1.5 overflow-y-auto rounded-xl border border-gray-200 bg-white p-2.5 lg:col-span-4">
          {filteredList.map((ex) => {
            const att = attemptMap.get(ex.id);
            const active = ex.id === activeEx.id;
            return (
              <button
                key={ex.id}
                onClick={() => selectExercise(ex.id)}
                className={`w-full rounded-lg border p-2.5 text-left transition ${
                  active
                    ? 'border-[#2ca01c] bg-emerald-50/70'
                    : 'border-transparent hover:border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[11.5px] font-bold text-[#0075c0]">
                      {ex.code}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${DIFF_LABELS[ex.difficulty].badge}`}
                    >
                      {DIFF_LABELS[ex.difficulty].label}
                    </span>
                  </div>
                  {att?.completed ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#2ca01c]" />
                  ) : att ? (
                    <span className="text-[11px] font-bold text-amber-600">{att.score}đ</span>
                  ) : null}
                </div>
                <div className="mt-1 line-clamp-2 text-[12.5px] font-medium text-gray-800">
                  {ex.title}
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Interactive Workbench */}
        <div className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 lg:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-blue-100 px-2 py-0.5 font-mono text-[12px] font-bold text-blue-800">
                  {activeEx.code}
                </span>
                <span
                  className={`rounded px-2 py-0.5 text-[11px] font-semibold ${DIFF_LABELS[activeEx.difficulty].badge}`}
                >
                  {DIFF_LABELS[activeEx.difficulty].label}
                </span>
                <span className="text-[12px] text-gray-500">Phân hệ: {activeEx.module}</span>
              </div>
              <h3 className="mt-1.5 text-[16px] font-bold text-gray-900">{activeEx.title}</h3>
            </div>
            <button
              onClick={() => setShowHint((s) => !s)}
              className="flex items-center gap-1 rounded-md border border-amber-300 bg-amber-50 px-3 py-1.5 text-[12px] font-semibold text-amber-800 hover:bg-amber-100"
            >
              <Lightbulb className="h-3.5 w-3.5" /> {showHint ? 'Ẩn gợi ý' : 'Xem gợi ý'}
            </button>
          </div>

          {/* Scenario */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="text-[11.5px] font-bold uppercase tracking-wide text-slate-500">
              Đề bài nghiệp vụ phát sinh:
            </div>
            <p className="mt-1.5 text-[14px] leading-relaxed text-gray-900">{activeEx.scenario}</p>
            <div className="mt-2 text-[11.5px] text-gray-500">
              Cơ sở pháp lý: <strong>{activeEx.legalBasis}</strong>
            </div>
          </div>

          {showHint && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-900">
              <strong>💡 Gợi ý định khoản:</strong> {activeEx.hint}
            </div>
          )}

          {/* User Entry Grid */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[13px] font-bold text-gray-800">
                Bài làm định khoản của bạn (cần {activeEx.expectedEntries.length} dòng bút toán):
              </span>
              <button
                type="button"
                onClick={() =>
                  setEntries((prev) => [
                    ...prev,
                    { id: generateId('pe'), debitAccount: '', creditAccount: '', amount: 0 },
                  ])
                }
                className="flex items-center gap-1 rounded border border-[#2ca01c] px-2.5 py-1 text-[12px] font-semibold text-[#2ca01c] hover:bg-emerald-50"
              >
                <Plus className="h-3.5 w-3.5" /> Thêm dòng định khoản
              </button>
            </div>

            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full border-collapse text-left text-[12.5px]">
                <thead className="bg-gray-100 text-[11.5px] font-semibold uppercase text-gray-600">
                  <tr>
                    <th className="w-8 px-2 py-2 text-center">#</th>
                    <th className="px-2.5 py-2">Tài khoản Nợ</th>
                    <th className="px-2.5 py-2">Tài khoản Có</th>
                    <th className="w-44 px-2.5 py-2 text-right">Số tiền (VNĐ)</th>
                    <th className="w-10 px-2 py-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {entries.map((row, idx) => (
                    <tr key={row.id}>
                      <td className="px-2 py-2 text-center text-gray-400">{idx + 1}</td>
                      <td className="px-2 py-2">
                        <select
                          value={row.debitAccount}
                          onChange={(e) =>
                            setEntries((prev) =>
                              prev.map((x) =>
                                x.id === row.id ? { ...x, debitAccount: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 font-mono text-[12px]"
                        >
                          <option value="">-- Chọn TK Nợ --</option>
                          {detailAccounts.map((a) => (
                            <option key={a.code} value={a.code}>
                              {a.code} - {a.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <select
                          value={row.creditAccount}
                          onChange={(e) =>
                            setEntries((prev) =>
                              prev.map((x) =>
                                x.id === row.id ? { ...x, creditAccount: e.target.value } : x
                              )
                            )
                          }
                          className="w-full rounded border border-gray-300 bg-white px-2 py-1.5 font-mono text-[12px]"
                        >
                          <option value="">-- Chọn TK Có --</option>
                          {detailAccounts.map((a) => (
                            <option key={a.code} value={a.code}>
                              {a.code} - {a.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min={0}
                          value={row.amount || ''}
                          onChange={(e) =>
                            setEntries((prev) =>
                              prev.map((x) =>
                                x.id === row.id
                                  ? { ...x, amount: parseSafeNonNegativeNumber(e.target.value, 0) }
                                  : x
                              )
                            )
                          }
                          placeholder="0"
                          className="w-full rounded border border-gray-300 px-2.5 py-1.5 text-right font-semibold num"
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <button
                          onClick={() =>
                            entries.length > 1 &&
                            setEntries((prev) => prev.filter((x) => x.id !== row.id))
                          }
                          disabled={entries.length <= 1}
                          className="rounded p-1 text-gray-400 hover:text-rose-600 disabled:opacity-30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => void handleGrade()}
                className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-5 py-2 text-[13px] font-bold text-white shadow-xs hover:bg-[#248a16]"
              >
                <CheckCircle2 className="h-4 w-4" /> Chấm điểm định khoản
              </button>
              <button
                onClick={handleResetInput}
                className="flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-[12.5px] font-medium text-gray-700 hover:bg-gray-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Làm lại
              </button>
            </div>
            <button
              onClick={() => setShowSolution((s) => !s)}
              className="text-[12.5px] font-semibold text-[#0075c0] hover:underline"
            >
              {showSolution ? 'Ẩn đáp án chuẩn' : 'Xem đáp án chuẩn & giải thích'}
            </button>
          </div>

          {/* Grade Result */}
          {gradeResult && (
            <div
              className={`rounded-xl border p-4 ${
                gradeResult.passed
                  ? 'border-emerald-300 bg-emerald-50/70'
                  : 'border-rose-200 bg-rose-50/60'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {gradeResult.passed ? (
                    <CheckCircle2 className="h-5 w-5 text-[#2ca01c]" />
                  ) : (
                    <XCircle className="h-5 w-5 text-rose-600" />
                  )}
                  <span className="text-[14.5px] font-bold text-gray-900">
                    Kết quả: {gradeResult.score}/100 điểm —{' '}
                    {gradeResult.passed ? 'ĐẠT CHUẨN!' : 'Cần điều chỉnh'}
                  </span>
                </div>
                {gradeResult.passed && (
                  <button
                    onClick={() =>
                      onPostExerciseToLedger(
                        activeEx.suggestedVoucherType,
                        `[${activeEx.code}] ${activeEx.title}`,
                        activeEx.expectedEntries.map((e) => ({
                          id: generateId('ln'),
                          description: e.note || activeEx.title,
                          debitAccount: e.debitAccount,
                          creditAccount: e.creditAccount,
                          amount: e.amount,
                        }))
                      )
                    }
                    className="flex items-center gap-1.5 rounded-md bg-[#0075c0] px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-blue-700"
                  >
                    <Send className="h-3.5 w-3.5" /> Ghi chứng từ này vào sổ thực hành
                  </button>
                )}
              </div>

              <div className="mt-3 space-y-1.5 text-[12.5px]">
                {gradeResult.items.map((it, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-2 rounded p-2 ${
                      it.matched ? 'bg-white/80 text-emerald-900' : 'bg-white/80 text-rose-900'
                    }`}
                  >
                    {it.matched ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                    )}
                    <div>
                      <span className="font-semibold">Dòng {idx + 1}:</span> {it.reason}
                      {it.matched && (
                        <span className="ml-2 font-mono text-[12px] text-gray-600">
                          (Nợ {it.expected.debitAccount} / Có {it.expected.creditAccount}:{' '}
                          {formatVND(it.expected.amount)} ₫)
                        </span>
                      )}
                    </div>
                  </div>
                ))}
                {gradeResult.extraEntriesCount > 0 && (
                  <div className="text-rose-700">
                    ⚠ Bạn đang nhập dư {gradeResult.extraEntriesCount} dòng định khoản không cần thiết (-{gradeResult.extraEntriesCount * 10} điểm).
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Solution Box */}
          {(showSolution || gradeResult?.passed) && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 text-[12.5px]">
              <div className="font-bold text-blue-950">Đáp án chuẩn theo Thông tư 99/2025/TT-BTC:</div>
              <div className="mt-2 space-y-1">
                {activeEx.expectedEntries.map((e, i) => (
                  <div key={i} className="flex flex-wrap items-center justify-between rounded bg-white px-3 py-1.5 font-mono">
                    <span>
                      <strong className="text-blue-700">Nợ TK {e.debitAccount}</strong> /{' '}
                      <strong className="text-emerald-700">Có TK {e.creditAccount}</strong>
                      {e.note && <span className="ml-2 font-sans text-gray-500">({e.note})</span>}
                    </span>
                    <span className="font-bold text-gray-900 num">{formatVND(e.amount)} ₫</span>
                  </div>
                ))}
              </div>
              <p className="mt-2.5 leading-relaxed text-blue-950">
                <strong>Giải thích nghiệp vụ:</strong> {activeEx.explanation}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
