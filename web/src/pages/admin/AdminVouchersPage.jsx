import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Coins,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Ticket,
  Trash2,
  X,
} from "lucide-react";
import rewardService from "../../services/rewardService";
import { PageHeader } from "../../components/ui/SaasPrimitives";

const REDEEM_TYPE_OPTIONS = [
  { value: "discount", label: "Voucher giảm giá (Đổi điểm)" },
  { value: "gift", label: "Quà tặng sinh thái (Đổi điểm)" },
  { value: "experience", label: "Trải nghiệm xanh (Đổi điểm)" },
];

const AUTO_TYPE_OPTIONS = [
  { value: "welcome", label: "Chào mừng người mới (Tự động)" },
  { value: "first_trip", label: "Sau chuyến đi đầu tiên (Tự động)" },
  { value: "winback", label: "Níu chân khách quay lại (Tự động)" },
];

const ALL_TYPE_OPTIONS = [...REDEEM_TYPE_OPTIONS, ...AUTO_TYPE_OPTIONS];

const TYPE_BADGE_MAP = {
  discount: ["Giảm giá", "sr-badge-moss"],
  gift: ["Quà tặng", "sr-badge-moss"],
  experience: ["Trải nghiệm", "sr-badge-moss"],
  welcome: ["Người mới", "sr-badge-neutral"],
  first_trip: ["Chuyến đầu", "sr-badge-neutral"],
  winback: ["Giữ chân", "sr-badge-warn"],
};

const AUTO_TYPES = new Set(["welcome", "first_trip", "winback"]);

const INITIAL_FORM = {
  title: "",
  points_required: "100",
  reward_type: "discount",
  code: "",
  discount_percent: "15",
  discount_amount: "",
  min_order_value: "",
  quantity_total: "",
  per_user_limit: "1",
  description: "",
};

const FIELD_STYLE = {
  minHeight: 42,
  borderRadius: 12,
};

export default function AdminVouchersPage() {
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [form, setForm] = useState(INITIAL_FORM);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingPointsId, setEditingPointsId] = useState(null);
  const [editingPointsValue, setEditingPointsValue] = useState("");
  const [showWinbackPanel, setShowWinbackPanel] = useState(false);
  const [winbackDays, setWinbackDays] = useState(60);
  const [runningWinback, setRunningWinback] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", text: "" });

  const loadVouchers = async () => {
    setLoading(true);
    try {
      const items = await rewardService.fetchAdminVouchers(filterType);
      setVouchers(Array.isArray(items) ? items : []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Không thể tải danh sách voucher.",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVouchers();
  }, [filterType]);

  const isAutoType = AUTO_TYPES.has(form.reward_type);

  const filteredVouchers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return vouchers;
    return vouchers.filter(
      (v) =>
        (v.title || "").toLowerCase().includes(q) ||
        (v.code || "").toLowerCase().includes(q)
    );
  }, [vouchers, searchQuery]);

  const stats = useMemo(() => {
    const total = vouchers.length;
    const active = vouchers.filter((v) => v.is_active).length;
    const redeemed = vouchers.reduce((sum, v) => sum + (v.quantity_redeemed || 0), 0);
    const used = vouchers.reduce((sum, v) => sum + (v.used_count || 0), 0);
    return { total, active, redeemed, used };
  }, [vouchers]);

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
      setFeedback({
        type: "success",
        text: isAutoType
          ? "Đã tạo voucher tự động thành công."
          : "Đã tạo voucher đổi RE-Points thành công. Người dùng có thể đổi ngay trên ứng dụng.",
      });
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Tạo voucher thất bại.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (v) => {
    try {
      await rewardService.updateAdminVoucher(v.id, { is_active: !v.is_active });
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Không thể cập nhật trạng thái.",
      });
    }
  };

  const handleSavePoints = async (v) => {
    const pts = Number(editingPointsValue);
    if (!Number.isInteger(pts) || pts <= 0) {
      setFeedback({
        type: "error",
        text: "Số RE-Points cần đổi phải là số nguyên dương (> 0).",
      });
      return;
    }
    try {
      await rewardService.updateAdminVoucher(v.id, { points_required: pts });
      setEditingPointsId(null);
      setFeedback({
        type: "success",
        text: `Đã cập nhật điểm đổi cho "${v.title}" thành ${pts.toLocaleString("vi-VN")} RE-Points.`,
      });
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Không thể cập nhật số điểm.",
      });
    }
  };

  const handleDelete = async (v) => {
    try {
      await rewardService.deleteAdminVoucher(v.id);
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Không thể xóa voucher.",
      });
    }
  };

  const handleRunWinback = async () => {
    setRunningWinback(true);
    setFeedback({ type: "", text: "" });
    try {
      const res = await rewardService.runWinbackCampaign(winbackDays);
      setFeedback({
        type: "success",
        text: `Chiến dịch giữ chân (${res.inactive_days} ngày không đặt tour): đã phát ${res.issued_count} voucher cho ${res.targeted_users} khách hàng.`,
      });
      await loadVouchers();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || "Không thể chạy chiến dịch giữ chân.",
      });
    } finally {
      setRunningWinback(false);
    }
  };

  return (
    <div className="sr-page">
      <PageHeader
        title="Quản lý Voucher"
        subtitle="Tạo voucher ưu đãi và thiết lập số RE-Points để người dùng đổi thưởng trên ứng dụng."
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white px-5 py-4 border border-[#DCE5DF]">
          <div className="text-xs font-medium text-[#6B7A72]">Tổng voucher</div>
          <div className="text-2xl font-bold text-[#191C1A] mt-1">{stats.total}</div>
        </div>
        <div className="rounded-2xl bg-white px-5 py-4 border border-[#DCE5DF]">
          <div className="text-xs font-medium text-[#6B7A72]">Đang mở đổi</div>
          <div className="text-2xl font-bold text-[#2F5D4A] mt-1">{stats.active}</div>
        </div>
        <div className="rounded-2xl bg-white px-5 py-4 border border-[#DCE5DF]">
          <div className="text-xs font-medium text-[#6B7A72]">Lượt đã đổi</div>
          <div className="text-2xl font-bold text-[#191C1A] mt-1">{stats.redeemed}</div>
        </div>
        <div className="rounded-2xl bg-white px-5 py-4 border border-[#DCE5DF]">
          <div className="text-xs font-medium text-[#6B7A72]">Đã sử dụng</div>
          <div className="text-2xl font-bold text-[#191C1A] mt-1">{stats.used}</div>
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

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreate}
          className="xl:col-span-5 rounded-3xl bg-white p-6 border border-[#DCE5DF] space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#EEF2EF]">
            <div className="flex items-center gap-2 text-base font-bold text-[#191C1A]">
              <Plus className="h-4 w-4 text-[#2F5D4A]" />
              <span>Tạo voucher mới</span>
            </div>
            <span className="text-[11px] font-medium text-[#2F5D4A] bg-[#EEF4F0] px-2.5 py-1 rounded-full">
              Mở đổi ngay
            </span>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                Tên voucher *
              </label>
              <input
                type="text"
                required
                placeholder="VD: Giảm 15% Tour Trekking Sơn Trà"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                style={FIELD_STYLE}
                className="w-full border border-[#C5CCC7] px-3.5 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                  {isAutoType ? "RE-Points (Tự động)" : "Số RE-Points cần đổi *"}
                </label>
                <div className="relative">
                  <input
                    type="number"
                    min={isAutoType ? "0" : "1"}
                    required={!isAutoType}
                    disabled={isAutoType}
                    placeholder="100"
                    value={isAutoType ? "0" : form.points_required}
                    onChange={(e) => setForm({ ...form, points_required: e.target.value })}
                    style={FIELD_STYLE}
                    className="w-full border border-[#C5CCC7] pl-3.5 pr-16 py-2 text-sm font-semibold text-[#2F5D4A] disabled:bg-gray-100 disabled:text-gray-500"
                  />
                  <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#6B7A72]">
                    điểm
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                  Loại voucher
                </label>
                <select
                  value={form.reward_type}
                  onChange={(e) => setForm({ ...form, reward_type: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[#C5CCC7] px-3 py-2 text-sm bg-white"
                >
                  <optgroup label="Đổi bằng RE-Points">
                    {REDEEM_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Phát tự động">
                    {AUTO_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                  Giảm (%)
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  placeholder="15"
                  value={form.discount_percent}
                  onChange={(e) => setForm({ ...form, discount_percent: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[#C5CCC7] px-3.5 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                  Hoặc giảm (VNĐ)
                </label>
                <input
                  type="number"
                  min="0"
                  placeholder="50000"
                  value={form.discount_amount}
                  onChange={(e) => setForm({ ...form, discount_amount: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[#C5CCC7] px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                  Mã voucher (tự sinh)
                </label>
                <input
                  type="text"
                  placeholder="VD: ECO15"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  style={FIELD_STYLE}
                  className="w-full border border-[#C5CCC7] px-3.5 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                  Tổng số lượng
                </label>
                <input
                  type="number"
                  min="1"
                  placeholder="Không giới hạn"
                  value={form.quantity_total}
                  onChange={(e) => setForm({ ...form, quantity_total: e.target.value })}
                  style={FIELD_STYLE}
                  className="w-full border border-[#C5CCC7] px-3.5 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                Mô tả / Điều kiện áp dụng
              </label>
              <input
                type="text"
                placeholder="Áp dụng cho tất cả tour sinh thái Sơn Trà"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                style={FIELD_STYLE}
                className="w-full border border-[#C5CCC7] px-3.5 py-2 text-sm"
              />
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowAdvanced((prev) => !prev)}
                className="text-xs font-semibold text-[#2F5D4A] hover:underline bg-transparent border-0 p-0 cursor-pointer"
              >
                {showAdvanced ? "− Ẩn tùy chọn nâng cao" : "+ Tùy chọn nâng cao (đơn tối thiểu, giới hạn/người)"}
              </button>

              {showAdvanced && (
                <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-[#EEF2EF]">
                  <div>
                    <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                      Đơn tối thiểu (VNĐ)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="Không bắt buộc"
                      value={form.min_order_value}
                      onChange={(e) => setForm({ ...form, min_order_value: e.target.value })}
                      style={FIELD_STYLE}
                      className="w-full border border-[#C5CCC7] px-3.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#4A514C] mb-1.5">
                      Giới hạn / người
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={form.per_user_limit}
                      onChange={(e) => setForm({ ...form, per_user_limit: e.target.value })}
                      style={FIELD_STYLE}
                      className="w-full border border-[#C5CCC7] px-3.5 py-2 text-sm"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#2F5D4A] px-5 py-2.5 text-sm font-semibold text-white border-0 cursor-pointer hover:bg-[#244A3A] disabled:opacity-60"
          >
            <Ticket className="h-4 w-4" />
            {submitting ? "Đang tạo..." : "Tạo voucher"}
          </button>
        </form>

        <div className="xl:col-span-7 rounded-3xl bg-white p-6 border border-[#DCE5DF] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[#191C1A] m-0">
              Danh sách voucher ({filteredVouchers.length})
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="h-4 w-4 text-[#6B7A72] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Tìm tên hoặc mã..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ minHeight: 38, borderRadius: 10, paddingLeft: 34 }}
                  className="w-44 sm:w-52 border border-[#C5CCC7] pr-3 py-1.5 text-xs bg-white"
                />
              </div>
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                style={{ minHeight: 38, borderRadius: 10 }}
                className="border border-[#C5CCC7] px-3 py-1.5 text-xs bg-white"
              >
                <option value="">Tất cả loại</option>
                {ALL_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={loadVouchers}
                style={{ width: 38, height: 38, borderRadius: 10 }}
                className="inline-flex items-center justify-center border border-[#C5CCC7] bg-white text-[#4A514C] cursor-pointer hover:bg-[#F2F5F1]"
                aria-label="Làm mới"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            </div>
          </div>

          {loading ? (
            <div className="py-12 text-center text-sm text-[#4A514C]">Đang tải danh sách...</div>
          ) : filteredVouchers.length === 0 ? (
            <div className="rounded-2xl bg-[#F8FAF8] border border-dashed border-[#DCE5DF] py-12 px-4 text-center">
              <Ticket className="h-8 w-8 text-[#8A9A91] mx-auto mb-2" />
              <div className="text-sm font-semibold text-[#191C1A]">Chưa có voucher nào</div>
              <p className="text-xs text-[#6B7A72] mt-1 mb-0">
                Điền tên voucher và số RE-Points ở khung bên trái để tạo voucher đầu tiên.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[#E6ECE8] text-xs text-[#6B7A72]">
                    <th className="py-2.5 pr-3">Voucher</th>
                    <th className="py-2.5 pr-3">Điểm đổi</th>
                    <th className="py-2.5 pr-3">Ưu đãi</th>
                    <th className="py-2.5 pr-3">Lượt đổi</th>
                    <th className="py-2.5 pr-3">Trạng thái</th>
                    <th className="py-2.5 text-right">Xóa</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredVouchers.map((v) => {
                    const [typeLabel, badgeCls] = TYPE_BADGE_MAP[v.reward_type] || [
                      v.reward_type,
                      "sr-badge-neutral",
                    ];
                    const isAuto = AUTO_TYPES.has(v.reward_type);
                    const isEditingPts = editingPointsId === v.id;

                    return (
                      <tr key={v.id} className="border-b border-[#F2F5F1] hover:bg-[#FAFBF9]">
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-[#2F5D4A]">
                              {v.code}
                            </span>
                            <span className={`sr-badge ${badgeCls}`}>{typeLabel}</span>
                          </div>
                          <div className="font-medium text-[#191C1A] mt-0.5">{v.title}</div>
                          {v.description && (
                            <div className="text-xs text-[#6B7A72] line-clamp-1">
                              {v.description}
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3 whitespace-nowrap">
                          {isAuto ? (
                            <span className="text-xs text-[#6B7A72]">Phát tự động</span>
                          ) : isEditingPts ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min="1"
                                value={editingPointsValue}
                                onChange={(e) => setEditingPointsValue(e.target.value)}
                                style={{ minHeight: 30, borderRadius: 8 }}
                                className="w-16 border border-[#2F5D4A] px-2 py-0.5 text-xs font-semibold"
                              />
                              <button
                                type="button"
                                onClick={() => handleSavePoints(v)}
                                className="rounded-md bg-[#2F5D4A] p-1 text-white border-0 cursor-pointer"
                                aria-label="Lưu điểm"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingPointsId(null)}
                                className="rounded-md bg-gray-200 p-1 text-gray-700 border-0 cursor-pointer"
                                aria-label="Hủy"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF4F0] px-2.5 py-1 text-xs font-bold text-[#2F5D4A]">
                                <Coins className="h-3 w-3" />
                                {Number(v.points_required || 0).toLocaleString("vi-VN")}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingPointsId(v.id);
                                  setEditingPointsValue(String(v.points_required || 0));
                                }}
                                className="rounded-md p-1 text-[#6B7A72] hover:bg-[#EEF4F0] hover:text-[#2F5D4A] border-0 bg-transparent cursor-pointer"
                                title="Sửa số điểm"
                                aria-label={`Sửa điểm ${v.code}`}
                              >
                                <Pencil className="h-3 w-3" />
                              </button>
                            </div>
                          )}
                        </td>
                        <td className="py-3 pr-3 text-xs font-medium text-[#191C1A] whitespace-nowrap">
                          {v.discount_percent
                            ? `Giảm ${v.discount_percent}%`
                            : v.discount_amount
                              ? `Giảm ${Number(v.discount_amount).toLocaleString("vi-VN")}đ`
                              : "Quà / Trải nghiệm"}
                        </td>
                        <td className="py-3 pr-3 text-xs text-[#4A514C] whitespace-nowrap">
                          <div>
                            Đổi: <b>{v.quantity_redeemed}</b>
                            {v.quantity_total ? ` / ${v.quantity_total}` : ""}
                          </div>
                          <div className="text-[#6B7A72]">
                            Đã dùng: <b>{v.used_count}</b>
                          </div>
                        </td>
                        <td className="py-3 pr-3">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(v)}
                            className={`rounded-full px-2.5 py-1 text-xs font-semibold border-0 cursor-pointer whitespace-nowrap ${
                              v.is_active
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-gray-200 text-gray-700"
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

      <div className="rounded-2xl bg-[#F6F9F7] px-5 py-3.5 border border-[#DCE5DF]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#4A514C]">
            <span className="font-semibold text-[#191C1A]">Chiến dịch tự động (tuỳ chọn):</span>{" "}
            Phát voucher giữ chân cho khách hàng lâu chưa quay lại đặt tour.
          </div>
          {!showWinbackPanel ? (
            <button
              type="button"
              onClick={() => setShowWinbackPanel(true)}
              className="text-xs font-semibold text-[#2F5D4A] hover:underline bg-transparent border-0 cursor-pointer"
            >
              Mở công cụ phát giữ chân
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <label className="text-xs text-[#4A514C]">Không đặt tour &gt;</label>
              <input
                type="number"
                min="7"
                value={winbackDays}
                onChange={(e) => setWinbackDays(Number(e.target.value || 60))}
                style={{ minHeight: 32, borderRadius: 8 }}
                className="w-16 border border-[#C5CCC7] px-2 py-1 text-xs bg-white"
              />
              <span className="text-xs text-[#4A514C]">ngày</span>
              <button
                type="button"
                onClick={handleRunWinback}
                disabled={runningWinback}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2F5D4A] px-3 py-1.5 text-xs font-semibold text-white border-0 cursor-pointer hover:bg-[#244A3A] disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {runningWinback ? "Đang phát..." : "Chạy phát"}
              </button>
              <button
                type="button"
                onClick={() => setShowWinbackPanel(false)}
                className="text-xs text-[#6B7A72] hover:text-[#191C1A] bg-transparent border-0 cursor-pointer"
              >
                Ẩn
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
