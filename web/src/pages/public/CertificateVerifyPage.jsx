import React, { useEffect, useState } from "react";
import { Award, CheckCircle2, Printer, ShieldAlert } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import rewardService from "../../services/rewardService";

export default function CertificateVerifyPage() {
  const { code } = useParams();
  const [loading, setLoading] = useState(true);
  const [cert, setCert] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    rewardService
      .verifyCertificate(code)
      .then((data) => {
        if (!active) return;
        setCert(data);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.response?.data?.error || "Không tìm thấy chứng nhận điện tử hợp lệ.");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [code]);

  const currentUrl = typeof window !== "undefined" ? window.location.href : "";

  return (
    <div className="min-h-screen bg-[#F5F7F4] px-4 py-12 flex items-center justify-center">
      <div className="w-full max-w-xl rounded-3xl bg-white p-8 shadow-xl border border-[#DCE5DF]">
        {loading ? (
          <p className="text-center text-sm text-[#4A514C]">Đang xác thực chứng nhận {code}...</p>
        ) : error || !cert?.is_valid ? (
          <div className="text-center space-y-3">
            <ShieldAlert className="mx-auto h-12 w-12 text-amber-600" />
            <h1 className="text-xl font-bold text-[#191C1A] font-fraunces m-0">
              Chứng nhận không hợp lệ
            </h1>
            <p className="text-sm text-[#4A514C] m-0">{error}</p>
            <Link
              to="/"
              className="inline-block mt-3 rounded-xl bg-[#2F5D4A] px-5 py-2.5 text-xs font-semibold text-white no-underline"
            >
              Về trang chủ Sơn Trà ReLoop
            </Link>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-[#E6ECE8] pb-5">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCEBE3] px-3 py-1 text-xs font-bold text-[#2F5D4A]">
                  <CheckCircle2 className="h-4 w-4" /> Chứng nhận đã xác thực
                </span>
                <h1 className="mt-3 text-2xl font-bold text-[#191C1A] font-fraunces m-0">
                  {cert.challenge_title}
                </h1>
                <p className="mt-1 text-sm text-[#4A514C] m-0">
                  Cấp cho: <strong className="text-[#191C1A]">{cert.customer_name}</strong>
                </p>
              </div>
              <div className="rounded-xl bg-[#F7F9F7] p-2 border border-[#DCE5DF] text-center shrink-0">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(currentUrl)}`}
                  alt={`QR ${cert.certificate_code}`}
                  className="h-20 w-20 block"
                />
                <span className="mt-1 block text-[10px] font-mono text-[#4A514C]">
                  {cert.certificate_code}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="rounded-2xl bg-[#F7F9F7] p-3.5">
                <span className="block text-xs text-[#6B7A72]">Mã chứng nhận</span>
                <strong className="font-mono text-[#191C1A]">{cert.certificate_code}</strong>
              </div>
              <div className="rounded-2xl bg-[#F7F9F7] p-3.5">
                <span className="block text-xs text-[#6B7A72]">Ngày cấp</span>
                <strong className="text-[#191C1A]">{cert.issued_date || "—"}</strong>
              </div>
              <div className="rounded-2xl bg-[#F7F9F7] p-3.5">
                <span className="block text-xs text-[#6B7A72]">Điểm đóng góp xanh</span>
                <strong className="text-[#2F5D4A]">+{cert.reward_points || 0} RE-Points</strong>
              </div>
              <div className="rounded-2xl bg-[#F7F9F7] p-3.5">
                <span className="block text-xs text-[#6B7A72]">Rác đã thu gom</span>
                <strong className="text-[#191C1A]">
                  {cert.trash_kg > 0 ? `${cert.trash_kg} kg` : "Hoàn thành nhiệm vụ"}
                </strong>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <div className="flex items-center gap-2 text-xs text-[#6B7A72]">
                <Award className="h-4 w-4 text-[#2F5D4A]" />
                <span>Sơn Trà ReLoop · Du lịch sinh thái tuần hoàn</span>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F5D4A] px-4 py-2 text-xs font-semibold text-white border-0 cursor-pointer hover:bg-[#244A3A]"
              >
                <Printer className="h-3.5 w-3.5" /> In / Lưu PDF
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
