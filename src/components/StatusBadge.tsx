import { StatusLancamento, statusInfo } from "@/lib/types";

export default function StatusBadge({ status }: { status: StatusLancamento }) {
  const info = statusInfo(status);
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${info.color}`}>
      {info.label}
    </span>
  );
}
