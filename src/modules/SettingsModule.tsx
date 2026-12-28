import React, { useEffect, useRef, useState } from 'react';
import {
  Settings,
  Download,
  Upload,
  RotateCcw,
  FilePlus2,
  Save,
  CloudUpload,
} from 'lucide-react';
import { useAccounting } from '../context/AccountingContext';
import { todayISO } from '../utils/format';
import type { CostingMethod } from '../types/accounting';

const MAX_BACKUP_BYTES = 25 * 1024 * 1024; // 25 MB

export const SettingsModule: React.FC = () => {
  const {
    company,
    updateCompany,
    exportJSON,
    importJSON,
    resetToSample,
    resetToBlank,
    notify,
  } = useAccounting();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState(() => ({
    name: company?.name ?? '',
    taxCode: company?.taxCode ?? '',
    address: company?.address ?? '',
    director: company?.director ?? '',
    chiefAccountant: company?.chiefAccountant ?? '',
    preparer: company?.preparer ?? '',
    fiscalYear: company?.fiscalYear ?? 2026,
    costingMethod: (company?.costingMethod ?? 'BQGQ') as CostingMethod,
  }));

  useEffect(() => {
    if (!company) return;
    setForm({
      name: company.name,
      taxCode: company.taxCode,
      address: company.address,
      director: company.director,
      chiefAccountant: company.chiefAccountant,
      preparer: company.preparer,
      fiscalYear: company.fiscalYear,
      costingMethod: company.costingMethod,
    });
  }, [company]);

  const handleSaveCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!company) return;
    await updateCompany({
      ...company,
      ...form,
      fiscalYear: Number.isFinite(form.fiscalYear) && form.fiscalYear >= 2000 ? form.fiscalYear : 2026,
    });
  };

  const handleExport = async () => {
    try {
      const data = await exportJSON();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `misa-amis-tt99-${form.taxCode || 'backup'}-${todayISO()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      notify('Đã tải xuống file sao lưu dữ liệu kế toán (.json).');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi khi xuất sao lưu JSON.', 'error');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      if (file.size > MAX_BACKUP_BYTES) {
        notify('File sao lưu vượt quá giới hạn 25 MB.', 'error');
        return;
      }
      if (
        !window.confirm(
          `Khôi phục dữ liệu từ file "${file.name}"? Toàn bộ dữ liệu hiện tại trên trình duyệt sẽ bị thay thế.`
        )
      ) {
        return;
      }
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      await importJSON(parsed);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'File JSON không hợp lệ.', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2.5">
        <div className="rounded-lg bg-gray-200 p-2 text-gray-700">
          <Settings className="h-5 w-5" />
        </div>
        <div>
          <h2 className="text-[19px] font-bold text-gray-900">
            Thiết lập doanh nghiệp, Sao lưu IndexedDB & Xuất Vercel
          </h2>
          <p className="text-[12px] text-gray-500">
            Toàn bộ dữ liệu kế toán lưu cục bộ trên trình duyệt (IndexedDB) — bạn có thể xuất/nhập JSON bất kỳ lúc nào
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Company Info Form */}
        <form
          onSubmit={handleSaveCompany}
          className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 shadow-xs"
        >
          <h3 className="text-[15px] font-bold text-gray-900">Thông tin đơn vị & Chế độ kế toán</h3>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-gray-700">Tên doanh nghiệp</label>
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-[13px]"
            />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Mã số thuế</label>
              <input
                value={form.taxCode}
                onChange={(e) => setForm({ ...form, taxCode: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-3 py-1.5 font-mono text-[13px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Năm tài chính</label>
              <input
                type="number"
                min={2000}
                max={2100}
                value={form.fiscalYear}
                onChange={(e) => setForm({ ...form, fiscalYear: Number(e.target.value) })}
                className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-[13px]"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-[12px] font-semibold text-gray-700">Địa chỉ</label>
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-[13px]"
            />
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Giám đốc</label>
              <input
                value={form.director}
                onChange={(e) => setForm({ ...form, director: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Kế toán trưởng</label>
              <input
                value={form.chiefAccountant}
                onChange={(e) => setForm({ ...form, chiefAccountant: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[12.5px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Người lập biểu</label>
              <input
                value={form.preparer}
                onChange={(e) => setForm({ ...form, preparer: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-2.5 py-1.5 text-[12.5px]"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">Chế độ kế toán</label>
              <input
                disabled
                value="Thông tư 99/2025/TT-BTC"
                className="w-full rounded-md border border-gray-200 bg-emerald-50 px-3 py-1.5 font-semibold text-[#2ca01c] text-[13px]"
              />
            </div>
            <div>
              <label className="mb-1 block text-[12px] font-semibold text-gray-700">
                Phương pháp tính giá xuất kho
              </label>
              <select
                value={form.costingMethod}
                onChange={(e) =>
                  setForm({ ...form, costingMethod: e.target.value as CostingMethod })
                }
                className="w-full rounded-md border border-gray-300 bg-white px-2.5 py-1.5 text-[13px]"
              >
                <option value="BQGQ">Bình quân gia quyền cuối kỳ</option>
                <option value="FIFO">Nhập trước – Xuất trước (FIFO)</option>
              </select>
            </div>
          </div>
          <div className="pt-2">
            <button
              type="submit"
              className="flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#248a16]"
            >
              <Save className="h-4 w-4" /> Lưu thiết lập
            </button>
          </div>
        </form>

        {/* Backup / Restore / Reset & Vercel Deploy */}
        <div className="space-y-4">
          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
            <h3 className="text-[15px] font-bold text-gray-900">
              Quản lý dữ liệu kế toán (IndexedDB Local)
            </h3>
            <p className="mt-1 text-[12px] text-gray-500">
              Sao lưu dữ liệu ra file <code>.json</code> để chuyển giữa máy tính hoặc lưu trữ trên máy cá nhân.
            </p>
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                onClick={() => void handleExport()}
                className="flex items-center justify-center gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-[13px] font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <Download className="h-4 w-4" /> Xuất file sao lưu JSON
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-2 rounded-lg border border-blue-300 bg-blue-50 px-3.5 py-2.5 text-[13px] font-semibold text-blue-800 hover:bg-blue-100"
              >
                <Upload className="h-4 w-4" /> Khôi phục từ file JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={(e) => void handleImportFile(e)}
                className="hidden"
              />
              <button
                onClick={() => {
                  if (
                    window.confirm(
                      'Khôi phục toàn bộ dữ liệu về Công ty mẫu Minh Anh (2026)? Dữ liệu hiện tại chưa sao lưu sẽ bị ghi đè.'
                    )
                  ) {
                    void resetToSample();
                  }
                }}
                className="flex items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-[13px] font-semibold text-amber-800 hover:bg-amber-100"
              >
                <RotateCcw className="h-4 w-4" /> Khôi phục dữ liệu mẫu
              </button>
              <button
                onClick={() => {
                  const name = window.prompt(
                    'Nhập tên công ty mới (sẽ tạo dữ liệu trắng 100% theo TT99/2025/TT-BTC):',
                    'CÔNG TY TNHH THỰC HÀNH CỦA TÔI'
                  );
                  if (name !== null) void resetToBlank(name || undefined);
                }}
                className="flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[13px] font-semibold text-rose-700 hover:bg-rose-100"
              >
                <FilePlus2 className="h-4 w-4" /> Tạo dữ liệu trắng mới
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-2 text-[14.5px] font-bold text-gray-900">
              <CloudUpload className="h-5 w-5 text-[#2ca01c]" />
              Xuất bản lên GitHub & Vercel (Miễn phí 100%)
            </div>
            <ol className="mt-2.5 list-decimal space-y-1.5 pl-5 text-[12.5px] text-gray-700">
              <li>
                Đẩy mã nguồn lên GitHub bằng <code>git push -u origin main</code>.
              </li>
              <li>
                Trên <strong>vercel.com</strong> → chọn dự án GitHub → Vercel tự động build & cập nhật mỗi lần bạn push code mới.
              </li>
              <li>
                Dữ liệu thực hành của từng người lưu độc lập trong trình duyệt (IndexedDB), không bị ghi đè khi cập nhật mã nguồn.
              </li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
};
