import React from 'react';
import { ArrowRight, FileText, GitBranch, BarChart3 } from 'lucide-react';
import type { ModuleKey } from '../types/accounting';

export interface FlowStep {
  label: string;
  sublabel?: string;
  module: ModuleKey;
  active?: boolean;
  onClick?: () => void;
}

interface ModuleBlueprintBarProps {
  stepBadge: string;
  sourceDocs: string;
  accountsTouched: string;
  targetReport: string;
  flowTitle?: string;
  flowSteps?: FlowStep[];
  onNavigate?: (m: ModuleKey) => void;
}

export const ModuleBlueprintBar: React.FC<ModuleBlueprintBarProps> = ({
  stepBadge,
  sourceDocs,
  accountsTouched,
  targetReport,
  flowTitle,
  flowSteps,
  onNavigate,
}) => {
  return (
    <div className="rounded-xl border border-emerald-200/80 bg-gradient-to-r from-emerald-50/70 via-white to-blue-50/50 p-3 shadow-2xs">
      {/* 3-Question Accounting Architecture Strip */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px]">
        <span className="rounded bg-[#2ca01c] px-2 py-0.5 text-[10.5px] font-bold text-white">
          {stepBadge}
        </span>
        <div className="flex items-center gap-1 text-gray-700">
          <FileText className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span className="font-semibold text-gray-500">Chứng từ gốc:</span>
          <span className="font-semibold text-gray-900">{sourceDocs}</span>
        </div>
        <div className="flex items-center gap-1 text-gray-700">
          <GitBranch className="h-3.5 w-3.5 shrink-0 text-[#0075c0]" />
          <span className="font-semibold text-gray-500">Tài khoản chính:</span>
          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-mono font-bold text-[#0075c0]">
            {accountsTouched}
          </span>
        </div>
        <div className="flex items-center gap-1 text-gray-700">
          <BarChart3 className="h-3.5 w-3.5 shrink-0 text-violet-600" />
          <span className="font-semibold text-gray-500">Báo cáo đích:</span>
          <span className="font-semibold text-violet-800">{targetReport}</span>
        </div>
      </div>

      {/* Optional Cross-Module Flow Stepper */}
      {flowSteps && flowSteps.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-emerald-100 pt-2">
          {flowTitle && (
            <span className="mr-1 text-[11px] font-bold uppercase tracking-wide text-gray-500">
              {flowTitle}:
            </span>
          )}
          {flowSteps.map((step, idx) => (
            <React.Fragment key={step.label}>
              <button
                type="button"
                onClick={() => {
                  if (step.onClick) step.onClick();
                  else if (onNavigate) onNavigate(step.module);
                }}
                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11.5px] font-semibold transition ${
                  step.active
                    ? 'border-[#2ca01c] bg-[#2ca01c] text-white shadow-2xs'
                    : 'border-gray-200 bg-white text-gray-700 hover:border-[#2ca01c] hover:text-[#2ca01c]'
                }`}
              >
                <span>{idx + 1}. {step.label}</span>
                {step.sublabel && (
                  <span
                    className={`text-[10px] font-normal ${
                      step.active ? 'text-emerald-100' : 'text-gray-400'
                    }`}
                  >
                    ({step.sublabel})
                  </span>
                )}
              </button>
              {idx < flowSteps.length - 1 && (
                <ArrowRight className="h-3 w-3 shrink-0 text-gray-400" />
              )}
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
};
