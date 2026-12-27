import { AlertTriangle } from "lucide-react";

export function DbNoticeBanner({ message }: { message: string }) {
  return (
    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950 mb-6">
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-2 text-sm">
          <p className="font-semibold">Koneksi database belum siap</p>
          <p className="text-amber-900">{message}</p>
          <div className="rounded-xl bg-amber-100/80 border border-amber-200 px-3.5 py-2.5 font-mono text-xs text-amber-950 space-y-1">
            <p>1. Salin .env.example menjadi .env lalu isi DATABASE_URL</p>
            <p>2. npm run db:push</p>
            <p>3. npm run db:seed</p>
          </div>
        </div>
      </div>
    </div>
  );
}
