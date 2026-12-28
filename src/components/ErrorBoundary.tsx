import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-full items-center justify-center bg-[#f4f5f8] p-4">
          <div className="w-full max-w-md rounded-xl border border-rose-200 bg-white p-6 text-center shadow-lg">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="mt-3 text-[17px] font-bold text-gray-900">
              Ứng dụng gặp sự cố hiển thị
            </h2>
            <p className="mt-1.5 text-[12.5px] text-gray-600">{this.state.message}</p>
            <p className="mt-1 text-[11.5px] text-gray-400">
              Dữ liệu kế toán của bạn vẫn được lưu an toàn trong IndexedDB của trình duyệt.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-1.5 rounded-md bg-[#2ca01c] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#248a16]"
            >
              <RotateCcw className="h-4 w-4" /> Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
