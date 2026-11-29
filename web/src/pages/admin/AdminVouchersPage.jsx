import React, { useEffect, useState } from "react";
import { Plus, RefreshCw, Sparkles, Ticket, Trash2 } from "lucide-react";
import rewardService from "../../services/rewardService";

const TYPE_OPTIONS = [
  { value: "welcome", label: "Chào mừng người mới (Tự động)" },
  { value: "first_trip", label: "Sau chuyến đi đầu tiên (Tự động)" },
  { value: "winback", label: "Níu chân khách quay lại (Tự động)" },
  { value: "discount", label: "Voucher giảm giá (Đổi RE-Points)" },
  { value: "gift", label: "Quà tặng sinh thái (Đổi RE-Points)" },
  { value: "experience", label: "Trải nghiệm xanh (Đổi RE-Points)" },
];

const TYPE_BADGE_MAP = {
  welcome: ["Người mới", "sr-badge-moss"],
  first_trip: ["Chuyến đầu", "sr-badge-moss"],
  winback: ["Giữ chân", "sr-badge-warn"],
  discount: ["Đổi điểm", "sr-badge-neutral"],
  gift: ["Quà tặng", "sr-badge-neutral"],
  experience: ["Trải nghiệm", "sr-badge-neutral"],
};

const INITIAL_FORM = {
  title: "",
  code: "",
  reward_type: "welcome",
  discount_percent: "15",
  discount_amount: "",
  points_required: "0",
  min_order_value: "",
  quantity_total: "",
  per_user_limit: "1",
  description: "",
};

export default function AdminVouchersPage() {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState("");
  const [form, setForm] = useState(INITIAL_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [winbackDays, setWinbackDays] = useState(60);
  const [runningWinback, setRunningWinback] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadVouchers = async () => {
    setLoading(true);
    try {
      const items = await rewardService.fetchAdminVouchers(filterType);
      setVouchers(Array.isArray(items) ? items : []);
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.error || "Không thể tải danh sách voucher." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVouchers();
  }, [filterType]);

  const isAutoType = ["welcome", "first_trip", "winback"].includes(form.reward_type);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback({ type: "", text: "" });
    try {
      await rewardService.createAdminVoucher({
        ...form,
        points_required: isAutoType ? 0 : Number(form.points_required || 0),
        discount_percent: form.discount_percent ? Number(form.discount_percent) : null,
        discount_amount: form.discount_amount ? Number(form.discount_amount) : null,
        min_order_value: form.min_order_value ? Number(form.min_order_value) : null,
        quantity_total: form.quantity_total ? Number(form.quantity_total) : null,
        per_user_limit: Number(form.per_user_limit || 1),
      });
      setForm(INITIAL_FORM);
      setFeedback({ type: "success", text: "Đã tạo voucher mới thành công." });
      await loadVouchers();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.error || "Tạo voucher thất bại." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (v) => {
    try {
      await rewardService.updateAdminVoucher(v.id, { is_active: !v.is_active });
      await loadVouchers();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.error || "Không thể cập nhật trạng thái." });
    }
  };

  const handleDelete = async (v) => {
    try {
      await rewardService.deleteAdminVoucher(v.id);
      await loadVouchers();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.error || "Không thể xóa voucher." });
    }
  };

  const handleRunWinback = async () => {
    setRunningWinback(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await rewardService.runWinbackCampaign(winbackDays);
      setFeedback({
        type: "success",
        text: `Chiến dịch níu chân (${res.inactive_days} ngày không đặt tour): đã phát ${res.issued_count} voucher cho ${res.targeted_users} khách hàng.`,
      });
      await loadVouchers();
    } catch (err) {
      setFeedback({ type: "error", text: err.response?.data?.error || "Không thể chạy chiến dịch giữ chân." });
    } finally {
      setRunningWinback(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#191C1A] font-fraunces m-0">
            Quản lý Voucher & Giữ chân khách hàng
          </h1>
          <p className="text-sm text-[#4A514C] mt-1 mb-0">
            Tạo voucher chào mừng người mới, ưu đãi sau chuyến đầu, chiến dịch níu chân khách quay lại và voucher đổi RE-Points.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl bg-white p-2 border border-[#DCE5DF]">
          <label className="text-xs font-medium text-[#4A514C] pl-2">
            Không đặt tour &gt;
          </label>
          <input
            type="number"
            min="7"
            value={winbackDays}
            onChange={(e) => setWinbackDays(Number(e.target.value || 60))}
            className="w-16 rounded-lg border border-[#C5CCC7] px-2 py-1 text-xs"
          />
          <span className="text-xs text-[#4A514C]">ngày</span>
          <button
            type="button"
            onClick={handleRunWinback}
            disabled={runningWinback}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F5D4A] px-3.5 py-2 text-xs font-semibold text-white border-0 cursor-pointer hover:bg-[#244A3A] disabled:opacity-60"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {runningWinback ? "Đang phát..." : "Chạy phát voucher giữ chân"}
          </button>
        </div>
      </div>

      {feedback.text && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-medium ${
            feedback.type === "error"
              ? "bg-red-50 text-red-700 border border-red-200"
              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
          }`}
        >
          {feedback.text}
        </div>
      )}

      <form onSubmit={handleCreate} className="rounded-3xl bg-white p-6 border border-[#DCE5DF] space-y-4">
        <div className="flex items-center gap-2 text-base font-bold text-[#191C1A]">
          <Plus className="h-4 w-4 text-[#2F5D4A]" />
          <span>Tạo voucher mới</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#4A514C] mb-1">Loại voucher</label>
            <select
              value={form.reward_type}
              onChange={(e) => setForm({ ...form, reward_type: e.target.value })}
              className="w-full rounded-xl border border-[#C5CCC7] px-3 py-2 text-sm bg-white"
            >
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A514C] mb-1">Tên chương trình *</label>
            <input
              type="text"
              required
              placeholder="VD: Chào bạn mới Sơn Trà -15%"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-[#C5CCC7] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A514C] mb-1">Mã voucher (để trống tự sinh)</label>
            <input
              type="text"
              placeholder="VD: WELCOME15"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              className="w-full rounded-xl border border-[#C5CCC7] px-3 py-2 text-sm font-mono"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A514C] mb-1">Giảm (%)</label>
            <input
              type="number"
              min="1"
              max="100"
              value={form.discount_percent}
              onChange={(e) => setForm({ ...form, discount_percent: e.target.value })}
              className="w-full rounded-xl border border-[#C5CCC7] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A514C] mb-1">Hoặc giảm tiền (VNĐ)</label>
            <input
              type="number"
              min="0"
              placeholder="50000"
              value={form.discount_amount}
              onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
              className="w-full rounded-xl border border-[#C5CCC7] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A514C] mb-1">
              {isAutoType ? "RE-Points (Tự động phát = 0)" : "RE-Points cần đổi"}
            </label>
            <input
              type="number"
              min="0"
              disabled={isAutoType}
              value={isAutoType ? "0" : form.points_required}
              onChange={(e) => setForm({ ...form, points_required: e.target.value })}
              className="w-full rounded-xl border border-[#C5CCC7] px-3 py-2 text-sm disabled:bg-gray-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#4A514C] mb-1">Giới hạn / người</label>
            <input
              type="number"
              min="1"
              value={form.per_user_limit}
              onChange={(e) => setForm({ ...form, per_user_limit: e.target.value })}
              className="w-full rounded-xl border border-[#C5CCC7] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A514C] mb-1">Tổng số lượng (để trống = không giới hạn)</label>
            <input
              type="number"
              min="1"
              value={form.quantity_total}
              onChange={(e) => setForm({ ...form, quantity_total: e.target.value })}
              className="w-full rounded-xl border border-[#C5CCC7] px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#4A514C] mb-1">Mô tả ngắn</label>
            <input
              type="text"
              placeholder="Áp dụng cho tour trekking Sơn Trà"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-[#C5CCC7] px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2F5D4A] px-5 py-2.5 text-sm font-semibold text-white border-0 cursor-pointer hover:bg-[#244A3A] disabled:opacity-60"
          >
            <Ticket className="h-4 w-4" />
            {submitting ? "Đang tạo..." : "Tạo voucher"}
          </button>
        </div>
      </form>

      <div className="rounded-3xl bg-white p-6 border border-[#DCE5DF] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-[#191C1A] m-0">Danh sách voucher ({vouchers.length})</h2>
          <div className="flex items-center gap-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="rounded-xl border border-[#C5CCC7] px-3 py-1.5 text-xs bg-white"
            >
              <option value="">Tất cả loại</option>
              {TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={loadVouchers}
              className="rounded-xl border border-[#C5CCC7] bg-white p-2 text-[#4A514C] cursor-pointer hover:bg-[#F2F5F1]"
              aria-label="Làm mới"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-[#4A514C]">Đang tải...</p>
        ) : vouchers.length === 0 ? (
          <p className="text-sm text-[#4A514C]">Chưa có voucher nào.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm border-collapse">
              <thead>
                <tr className="border-b border-[#E6ECE8] text-xs text-[#6B7A72]">
                  <th className="py-2.5 pr-3">Mã / Tên</th>
                  <th className="py-2.5 pr-3">Loại</th>
                  <th className="py-2.5 pr-3">Ưu đãi</th>
                  <th className="py-2.5 pr-3">Đã phát / Đã dùng</th>
                  <th className="py-2.5 pr-3">Trạng thái</th>
                  <th className="py-2.5 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {vouchers.map((v) => {
                  const [typeLabel, badgeCls] = TYPE_BADGE_MAP[v.reward_type] || [v.reward_type, "sr-badge-neutral"];
                  return (
                    <tr key={v.id} className="border-b border-[#F2F5F1]">
                      <td className="py-3 pr-3">
                        <div className="font-mono text-xs font-bold text-[#2F5D4A]">{v.code}</div>
                        <div className="font-medium text-[#191C1A]">{v.title}</div>
                      </td>
                      <td className="py-3 pr-3">
                        <span className={`sr-badge ${badgeCls}`}>{typeLabel}</span>
                      </td>
                      <td className="py-3 pr-3">
                        {v.discount_percent
                          ? `Giảm ${v.discount_percent}%`
                          : v.discount_amount
                            ? `Giảm ${Number(v.discount_amount).toLocaleString("vi-VN")}đ`
                            : `${v.points_required} điểm`}
                      </td>
                      <td className="py-3 pr-3 text-xs text-[#4A514C]">
                        Phát: <b>{v.quantity_redeemed}</b>
                        {v.quantity_total ? ` / ${v.quantity_total}` : ""} · Đã dùng: <b>{v.used_count}</b>
                      </td>
                      <td className="py-3 pr-3">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(v)}
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold border-0 cursor-pointer ${
                            v.is_active ? "bg-emerald-100 text-emerald-800" : "bg-gray-200 text-gray-700"
                          }`}
                        >
                          {v.is_active ? "Đang bật" : "Đang tắt"}
                        </button>
                      </td>
                      <td className="py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(v)}
                          className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 border-0 bg-transparent cursor-pointer"
                          aria-label={`Xóa ${v.code}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
