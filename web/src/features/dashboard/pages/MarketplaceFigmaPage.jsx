import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  Gift,
  Sparkles,
  Ticket,
} from "lucide-react";
import { useUserEco } from "../../../context/UserEcoContext";
import rewardService from "../../../services/rewardService";
import { PageHeader } from "../../../components/ui/SaasPrimitives";
import CertificateModal from "../components/CertificateModal";

const formatVnd = (value) => `${Math.round(Number(value || 0)).toLocaleString("vi-VN")}đ`;

const isVoucherExpired = (voucher) => {
  if (!voucher?.effective_to) return false;
  const ts = new Date(voucher.effective_to).getTime();
  return !Number.isNaN(ts) && ts < Date.now();
};

const resolveVoucherState = (item, userPoints, ownedCodeSet) => {
  if (item.eligibility_status) {
    return {
      status: item.eligibility_status,
      isEligible: Boolean(item.is_eligible),
      canClaim: Boolean(item.can_claim),
      canUse: Boolean(item.can_use),
      reason: item.eligibility_reason || "",
      conditionSummary: item.condition_summary || "",
    };
  }
  const required = Number(item.points_required || 0);
  if (ownedCodeSet.has(item.code)) {
    return {
      status: "ready_to_use",
      isEligible: true,
      canClaim: false,
      canUse: true,
      reason: "Đã có trong ví · Sẵn sàng áp dụng khi đặt tour",
      conditionSummary: required > 0 ? `Đổi bằng ${required.toLocaleString("vi-VN")} RE-Points` : "Ưu đãi từ hệ thống",
    };
  }
  if (required > 0 && userPoints < required) {
    return {
      status: "ineligible",
      isEligible: false,
      canClaim: false,
      canUse: false,
      reason: `Chưa đủ điểm · Còn thiếu ${(required - userPoints).toLocaleString("vi-VN")} RE-Points`,
      conditionSummary: `Đổi bằng ${required.toLocaleString("vi-VN")} RE-Points`,
    };
  }
  return {
    status: "eligible_to_claim",
    isEligible: true,
    canClaim: true,
    canUse: false,
    reason:
      required === 0
        ? "Đủ điều kiện · Lưu miễn phí vào ví để sử dụng ngay"
        : `Đủ điều kiện · Đổi ${required.toLocaleString("vi-VN")} RE-Points để dùng ngay`,
    conditionSummary: required > 0 ? `Đổi bằng ${required.toLocaleString("vi-VN")} RE-Points` : "Ưu đãi miễn phí từ hệ thống",
  };
};

export default function MarketplaceFigmaPage() {
  const navigate = useNavigate();
  const { points = 0, updatePoints, refreshEcoData } = useUserEco();

  const [tab, setTab] = useState("all");
  const [walletFilter, setWalletFilter] = useState("usable");
  const [toast, setToast] = useState("");
  const [copiedCode, setCopiedCode] = useState("");
  const [items, setItems] = useState([]);
  const [myVouchers, setMyVouchers] = useState([]);
  const [ledger, setLedger] = useState([]);
  const [certificates, setCertificates] = useState([]);
  const [certModalOpen, setCertModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [redeemingId, setRedeemingId] = useState(null);

  const loadRewardData = useCallback(async () => {
    setLoading(true);
    const [rewardsRes, vouchersRes, ledgerRes, certsRes] = await Promise.allSettled([
      rewardService.fetchRewards(),
      rewardService.fetchMyVouchers(),
      rewardService.fetchPointsLedger(),
      rewardService.fetchMyCertificates(),
    ]);

    if (rewardsRes.status === "fulfilled" && Array.isArray(rewardsRes.value)) {
      setItems(rewardsRes.value);
    } else {
      setItems([]);
    }
    if (vouchersRes.status === "fulfilled" && Array.isArray(vouchersRes.value)) {
      setMyVouchers(vouchersRes.value);
    } else {
      setMyVouchers([]);
    }
    if (ledgerRes.status === "fulfilled" && Array.isArray(ledgerRes.value)) {
      setLedger(ledgerRes.value);
    } else {
      setLedger([]);
    }
    if (certsRes.status === "fulfilled" && Array.isArray(certsRes.value)) {
      setCertificates(certsRes.value);
    } else {
      setCertificates([]);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadRewardData();
  }, [loadRewardData]);

  const nonDonationWallet = useMemo(
    () => myVouchers.filter((v) => v.type !== "donation"),
    [myVouchers]
  );

  const usableVouchers = useMemo(
    () =>
      nonDonationWallet.filter(
        (v) => v.status === "unused" && v.is_active !== false && !isVoucherExpired(v)
      ),
    [nonDonationWallet]
  );

  const historyVouchers = useMemo(
    () =>
      nonDonationWallet.filter(
        (v) => v.status !== "unused" || v.is_active === false || isVoucherExpired(v)
      ),
    [nonDonationWallet]
  );

  const ownedUnusedCodeSet = useMemo(
    () => new Set(usableVouchers.map((v) => v.code).filter(Boolean)),
    [usableVouchers]
  );

  const catalogItems = useMemo(
    () =>
      items
        .filter((item) => item.type !== "donation")
        .map((item) => ({
          ...item,
          _eval: resolveVoucherState(item, points, ownedUnusedCodeSet),
        })),
    [items, points, ownedUnusedCodeSet]
  );

  const counts = useMemo(() => {
    const eligible = catalogItems.filter((it) => it._eval.isEligible).length;
    const system = catalogItems.filter((it) => it.is_system_voucher || it.type === "system").length;
    const redeemVouchers = catalogItems.filter(
      (it) => !it.is_system_voucher && it.type !== "system" && it.type !== "gift"
    ).length;
    const gifts = catalogItems.filter((it) => it.type === "gift").length;
    return {
      all: catalogItems.length,
      eligible,
      system,
      vouchers: redeemVouchers,
      gifts,
    };
  }, [catalogItems]);

  const filteredCatalog = useMemo(() => {
    if (tab === "eligible") return catalogItems.filter((item) => item._eval.isEligible);
    if (tab === "system") return catalogItems.filter((item) => item.is_system_voucher || item.type === "system");
    if (tab === "vouchers") {
      return catalogItems.filter(
        (item) => !item.is_system_voucher && item.type !== "system" && item.type !== "gift"
      );
    }
    if (tab === "gifts") return catalogItems.filter((item) => item.type === "gift");
    return catalogItems;
  }, [catalogItems, tab]);

  const showToast = (msg) => {
    setToast(msg);
    window.setTimeout(() => setToast(""), 3500);
  };

  const handleCopyCode = (code) => {
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode(""), 2000);
  };

  const handleUseVoucher = (code) => {
    if (code) {
      navigate(`/dashboard/trekking?voucher=${encodeURIComponent(code)}`);
    } else {
      navigate("/dashboard/trekking");
    }
  };

  const handleRedeem = async (item) => {
    const required = Number(item.points_required || 0);
    if (required > 0 && points < required) {
      showToast(`Bạn cần thêm ${(required - points).toLocaleString("vi-VN")} RE-Points để đổi ưu đãi này.`);
      return;
    }
    setRedeemingId(item.id);
    const result = await rewardService.redeemReward(item.id);
    if (result.success) {
      if (typeof result.data?.new_total_points === "number") {
        updatePoints(result.data.new_total_points);
      }
      showToast(result.data?.message || `Đã lưu "${item.title}" vào ví voucher của bạn.`);
      refreshEcoData();
      loadRewardData();
    } else {
      showToast(result.error);
    }
    setRedeemingId(null);
  };

  const breakdownRows = useMemo(() => {
    const earned = ledger.filter((row) => Number(row.points_change || 0) > 0);
    let missionPts = 0;
    let communityPts = 0;
    let otherPts = 0;
    for (const row of earned) {
      const ref = String(row.reference_type || "");
      const amt = Number(row.points_change || 0);
      if (ref.includes("challenge") || ref.includes("mission")) {
        missionPts += amt;
      } else if (ref.includes("community") || ref.includes("trash") || ref.includes("cleanup")) {
        communityPts += amt;
      } else {
        otherPts += amt;
      }
    }
    const totalEarned = Math.max(1, missionPts + communityPts + otherPts);
    const hasLedger = earned.length > 0;
    return [
      {
        label: "Nhiệm vụ & Check-in GPS",
        pts: missionPts,
        pct: hasLedger ? Math.round((missionPts / totalEarned) * 100) : 0,
      },
      {
        label: "Cộng đồng & Thu gom rác",
        pts: communityPts,
        pct: hasLedger ? Math.round((communityPts / totalEarned) * 100) : 0,
      },
      {
        label: "Ưu đãi & Hoạt động khác",
        pts: otherPts,
        pct: hasLedger ? Math.round((otherPts / totalEarned) * 100) : 0,
      },
    ];
  }, [ledger]);

  const displayedWalletVouchers = walletFilter === "usable" ? usableVouchers : historyVouchers;

  return (
    <div className="sr-page">
      <PageHeader
        title="Điểm thưởng & Voucher"
        subtitle="Theo dõi số dư RE-Points, quản lý ví voucher và khám phá toàn bộ ưu đãi hệ thống"
        actions={
          toast && (
            <div
              role="status"
              className="px-3 py-1.5 rounded-lg bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] text-xs font-medium"
            >
              {toast}
            </div>
          )
        }
      />

      {/* Band 1: Highlighted Points Balance & Owned Vouchers */}
      <section className="sr-hero-split" aria-label="Số dư điểm và ví voucher của bạn">
        <div className="flex flex-col justify-between gap-4 min-w-[var(--sr-sidebar-w)] lg:w-80 lg:pr-8 lg:border-r lg:border-[var(--sr-border)]">
          <div className="flex flex-col gap-1">
            <span className="text-xs font-medium text-[var(--sr-text-muted)]">
              Tổng điểm RE-Points khả dụng
            </span>
            <div className="flex items-baseline gap-2">
              <span className="text-4xl font-semibold tracking-tight sr-tabular">
                {Number(points || 0).toLocaleString("vi-VN")}
              </span>
              <span className="text-xs font-medium text-[var(--sr-accent)]">Eco-Guardian</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            {breakdownRows.map((row) => (
              <div key={row.label} className="flex flex-col gap-1">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--sr-text-secondary)]">{row.label}</span>
                  <span className="font-medium sr-tabular">{row.pts} pts</span>
                </div>
                <div className="sr-progress-track">
                  <div className="sr-progress-fill" style={{ width: `${row.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-3 flex-1 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h2 className="sr-h2">Ví Voucher của tôi</h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] sr-tabular">
                {usableVouchers.length} khả dụng
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setWalletFilter("usable")}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                  walletFilter === "usable"
                    ? "border-[var(--sr-accent)] bg-[var(--sr-accent-soft)] text-[var(--sr-accent)]"
                    : "border-[var(--sr-border)] bg-transparent text-[var(--sr-text-muted)]"
                }`}
              >
                Có thể dùng ({usableVouchers.length})
              </button>
              <button
                type="button"
                onClick={() => setWalletFilter("history")}
                className={`px-2.5 py-1 rounded-full text-xs font-medium border cursor-pointer transition-colors ${
                  walletFilter === "history"
                    ? "border-[var(--sr-accent)] bg-[var(--sr-accent-soft)] text-[var(--sr-accent)]"
                    : "border-[var(--sr-border)] bg-transparent text-[var(--sr-text-muted)]"
                }`}
              >
                Đã dùng / Hết hạn ({historyVouchers.length})
              </button>
            </div>
          </div>

          {loading ? (
            <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
              Đang tải ví voucher của bạn...
            </div>
          ) : displayedWalletVouchers.length === 0 ? (
            <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
              {walletFilter === "usable"
                ? "Bạn chưa có voucher khả dụng trong ví. Hãy lưu hoặc đổi voucher đủ điều kiện ở Kho Voucher Hệ thống bên dưới."
                : "Chưa có voucher đã sử dụng hoặc hết hạn."}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {displayedWalletVouchers.slice(0, 6).map((voucher) => {
                const code = voucher.code || `SR-${voucher.id}`;
                const isCopied = copiedCode === code;
                const expired = isVoucherExpired(voucher);
                const isUsed = voucher.status === "used";
                const canUseNow = voucher.status === "unused" && voucher.is_active !== false && !expired;

                return (
                  <article
                    key={voucher.id}
                    className={`sr-voucher-card !p-3.5 !gap-3 ${!canUseNow ? "opacity-65" : ""}`}
                  >
                    <div className="flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold text-[var(--sr-accent)] sr-tabular">
                          {code}
                        </span>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                            canUseNow
                              ? "bg-[var(--sr-accent-soft)] text-[var(--sr-accent)]"
                              : "bg-[var(--sr-bg-subtle)] text-[var(--sr-text-muted)]"
                          }`}
                        >
                          {isUsed
                            ? "Đã sử dụng"
                            : expired
                            ? "Hết hạn"
                            : voucher.discount_badge || "Sẵn sàng"}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-[var(--sr-text-primary)] m-0 line-clamp-1">
                        {voucher.title || voucher.reward_title}
                      </h3>
                      <p className="text-[11px] text-[var(--sr-text-muted)] m-0">
                        {voucher.min_order_value && Number(voucher.min_order_value) > 0
                          ? `Đơn tối thiểu ${formatVnd(voucher.min_order_value)} · `
                          : ""}
                        {voucher.expires_at ? `HSD: ${voucher.expires_at}` : "Còn hiệu lực"}
                      </p>
                    </div>
                    {canUseNow && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          className="sr-btn sr-btn-secondary sr-btn-sm flex-1"
                          onClick={() => handleCopyCode(code)}
                        >
                          {isCopied ? (
                            <>
                              <Check size={13} aria-hidden="true" />
                              <span>Đã sao chép</span>
                            </>
                          ) : (
                            <>
                              <Copy size={13} aria-hidden="true" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className="sr-btn sr-btn-primary sr-btn-sm flex-1"
                          onClick={() => handleUseVoucher(code)}
                        >
                          Dùng ngay
                        </button>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Band 2: Shopee-style System Voucher Center */}
      <section className="flex flex-col gap-4 pt-5 border-t border-[var(--sr-border)]">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 className="sr-h2">Kho Voucher Hệ thống</h2>
            <p className="text-xs text-[var(--sr-text-muted)] m-0">
              Hiển thị toàn bộ voucher đang mở trên Sơn Trà ReLoop kèm trạng thái đủ điều kiện sử dụng của bạn.
            </p>
          </div>
          <div className="sr-tabs" role="tablist" aria-label="Lọc voucher hệ thống">
            {[
              ["all", `Tất cả (${counts.all})`],
              ["eligible", `Đủ điều kiện (${counts.eligible})`],
              ["system", `Ưu đãi hệ thống (${counts.system})`],
              ["vouchers", `Đổi RE-Points (${counts.vouchers})`],
              ["gifts", `Quà tặng (${counts.gifts})`],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={`sr-tab ${tab === id ? "is-selected" : ""}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
            Đang tải danh sách voucher hệ thống...
          </div>
        ) : filteredCatalog.length === 0 ? (
          <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
            Hiện chưa có voucher nào trong mục này.
          </div>
        ) : (
          <div className="sr-voucher-ticket-grid">
            {filteredCatalog.map((item) => {
              const ev = item._eval;
              const required = Number(item.points_required || 0);
              const isSystem = Boolean(item.is_system_voucher || item.type === "system");
              const isGift = item.type === "gift";
              const isIneligible = !ev.isEligible;
              const isCopied = copiedCode === item.code;

              const qtyTotal = item.quantity_total ? Number(item.quantity_total) : null;
              const qtyRedeemed = Number(item.quantity_redeemed || 0);
              const usedPct =
                qtyTotal && qtyTotal > 0
                  ? Math.min(100, Math.round((qtyRedeemed / qtyTotal) * 100))
                  : null;
              const remainingQty =
                qtyTotal != null ? Math.max(0, qtyTotal - qtyRedeemed) : null;

              const statusBadge = (() => {
                if (ev.status === "ready_to_use") {
                  return {
                    label: "Đã lưu · Dùng ngay",
                    cls: "bg-emerald-50 text-emerald-700 border border-emerald-200",
                  };
                }
                if (ev.status === "eligible_to_claim") {
                  return {
                    label: "Đủ điều kiện",
                    cls: "bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] border border-[var(--sr-accent)]/20",
                  };
                }
                if (ev.status === "used") {
                  return {
                    label: "Đã sử dụng",
                    cls: "bg-[var(--sr-bg-subtle)] text-[var(--sr-text-muted)] border border-[var(--sr-border)]",
                  };
                }
                if (ev.status === "sold_out") {
                  return {
                    label: "Đã hết lượt",
                    cls: "bg-[var(--sr-bg-subtle)] text-[var(--sr-text-muted)] border border-[var(--sr-border)]",
                  };
                }
                return {
                  label: "Chưa đủ điều kiện",
                  cls: "bg-amber-50 text-amber-800 border border-amber-200",
                };
              })();

              return (
                <article
                  key={item.id}
                  className={`sr-voucher-ticket ${isIneligible ? "is-ineligible" : ""}`}
                >
                  {/* Left Stub (Shopee Ticket Style) */}
                  <div
                    className={`sr-voucher-stub ${
                      isSystem ? "is-system" : isGift ? "is-gift" : ""
                    }`}
                  >
                    {isSystem ? (
                      <Sparkles size={18} strokeWidth={1.8} aria-hidden="true" />
                    ) : isGift ? (
                      <Gift size={18} strokeWidth={1.8} aria-hidden="true" />
                    ) : (
                      <Ticket size={18} strokeWidth={1.8} aria-hidden="true" />
                    )}
                    <span className="text-sm font-bold leading-tight tracking-tight">
                      {item.discount_badge || (isGift ? "QUÀ TẶNG" : "ƯU ĐÃI")}
                    </span>
                    <span className="text-[10px] uppercase tracking-wider opacity-90">
                      {isSystem
                        ? "Hệ thống"
                        : isGift
                        ? "Quà tặng"
                        : required > 0
                        ? `${required.toLocaleString("vi-VN")} pts`
                        : "Miễn phí"}
                    </span>
                  </div>

                  {/* Right Body */}
                  <div className="sr-voucher-body">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-mono text-[11px] font-semibold text-[var(--sr-accent)]">
                            {item.code}
                          </span>
                          {item.tag && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--sr-bg-subtle)] text-[var(--sr-text-secondary)]">
                              {item.tag}
                            </span>
                          )}
                        </div>
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${statusBadge.cls}`}
                        >
                          {statusBadge.label}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-[var(--sr-text-primary)] m-0 leading-snug">
                        {item.title}
                      </h3>

                      <p className="text-xs text-[var(--sr-text-muted)] m-0 line-clamp-2">
                        {item.description || item.pickup_location || ev.conditionSummary}
                      </p>

                      {/* Conditions row */}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--sr-text-secondary)] pt-0.5">
                        {item.min_order_value && Number(item.min_order_value) > 0 ? (
                          <span>Đơn tối thiểu {formatVnd(item.min_order_value)}</span>
                        ) : (
                          !isGift && <span>Không giới hạn đơn tối thiểu</span>
                        )}
                        {item.applicable_tour_title && (
                          <span>· Tour: {item.applicable_tour_title}</span>
                        )}
                        {item.expires_at && (
                          <span className="inline-flex items-center gap-1 text-[var(--sr-text-muted)]">
                            <Clock size={11} aria-hidden="true" />
                            HSD: {item.expires_at}
                          </span>
                        )}
                      </div>

                      {/* Stock progress bar (Shopee style) */}
                      {usedPct !== null && (
                        <div className="flex items-center gap-2 pt-0.5">
                          <div className="sr-progress-track flex-1 !h-1.5">
                            <div
                              className="sr-progress-fill"
                              style={{ width: `${usedPct}%` }}
                            />
                          </div>
                          <span className="text-[10px] text-[var(--sr-text-muted)] shrink-0 sr-tabular">
                            {remainingQty > 0
                              ? `Còn ${remainingQty}/${qtyTotal} lượt`
                              : "Đã hết lượt"}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Footer: Eligibility reason + Action button */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--sr-border)]">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                          ev.isEligible
                            ? "text-[var(--sr-accent)]"
                            : "text-[var(--sr-text-muted)]"
                        }`}
                      >
                        {ev.isEligible ? (
                          <CheckCircle2 size={13} className="shrink-0" aria-hidden="true" />
                        ) : (
                          <AlertCircle size={13} className="shrink-0" aria-hidden="true" />
                        )}
                        <span>{ev.reason || ev.conditionSummary}</span>
                      </span>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {ev.canUse ? (
                          <>
                            <button
                              type="button"
                              className="sr-btn sr-btn-secondary sr-btn-sm !px-2.5"
                              onClick={() => handleCopyCode(item.code)}
                              title="Sao chép mã"
                              aria-label={`Sao chép mã ${item.code}`}
                            >
                              {isCopied ? <Check size={13} /> : <Copy size={13} />}
                            </button>
                            <button
                              type="button"
                              className="sr-btn sr-btn-primary sr-btn-sm"
                              onClick={() => handleUseVoucher(item.code)}
                            >
                              Dùng ngay
                            </button>
                          </>
                        ) : ev.canClaim ? (
                          <button
                            type="button"
                            className="sr-btn sr-btn-primary sr-btn-sm"
                            disabled={redeemingId === item.id}
                            onClick={() => handleRedeem(item)}
                          >
                            {redeemingId === item.id
                              ? "Đang lưu..."
                              : required === 0
                              ? "Lưu ngay"
                              : `Đổi ${required.toLocaleString("vi-VN")} pts`}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            className="sr-btn sr-btn-sm bg-[var(--sr-bg-subtle)] text-[var(--sr-text-muted)] border border-transparent cursor-not-allowed"
                          >
                            {ev.status === "used"
                              ? "Đã dùng"
                              : ev.status === "sold_out"
                              ? "Hết lượt"
                              : "Chưa đủ ĐK"}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Band 2.5: Electronic Certificates */}
      <section className="flex flex-col gap-4 pt-5 border-t border-[var(--sr-border)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Award size={18} className="text-[var(--sr-accent)]" aria-hidden="true" />
            <h2 className="sr-h2">Chứng nhận điện tử ({certificates.length})</h2>
          </div>
          {certificates.length > 0 && (
            <button
              type="button"
              onClick={() => setCertModalOpen(true)}
              className="sr-btn sr-btn-secondary sr-btn-sm"
            >
              Xem &amp; In PDF
            </button>
          )}
        </div>

        {loading ? (
          <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
            Đang tải chứng nhận...
          </div>
        ) : certificates.length === 0 ? (
          <div className="sr-surface text-sm text-[var(--sr-text-muted)]">
            Bạn chưa có chứng nhận điện tử nào. Hãy hoàn thành nhiệm vụ xanh hoặc hoạt động thu gom rác để nhận chứng nhận có mã QR xác thực.
          </div>
        ) : (
          <div className="sr-voucher-grid">
            {certificates.map((cert) => (
              <article key={cert.id} className="sr-voucher-card">
                <div className="flex flex-col gap-1.5">
                  <span className="text-xs font-mono font-semibold text-[var(--sr-accent)]">
                    {cert.certificate_code}
                  </span>
                  <h3 className="sr-h2">{cert.challenge_title}</h3>
                  <p className="text-xs text-[var(--sr-text-muted)] m-0">
                    Ngày cấp: {cert.issued_date || "—"} · +{cert.reward_points || 0} RE-Points
                    {cert.trash_kg > 0 ? ` · ${cert.trash_kg} kg rác` : ""}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCertModalOpen(true)}
                    className="sr-btn sr-btn-primary sr-btn-sm flex-1"
                  >
                    Xem &amp; In PDF
                  </button>
                  <Link
                    to={`/verify/${cert.certificate_code}`}
                    target="_blank"
                    rel="noreferrer"
                    className="sr-btn sr-btn-secondary sr-btn-sm inline-flex items-center gap-1 no-underline"
                  >
                    <ExternalLink size={13} aria-hidden="true" />
                    Xác thực
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Band 3: Clean Borderless Transaction History */}
      <section className="flex flex-col gap-3 pt-5 border-t border-[var(--sr-border)]">
        <h2 className="sr-h2">Lịch sử giao dịch điểm gần đây</h2>
        {ledger.length === 0 ? (
          <p className="text-sm text-[var(--sr-text-muted)]">
            Chưa có giao dịch điểm thưởng nào được ghi nhận.
          </p>
        ) : (
          <div className="sr-table-wrap">
            <table className="sr-table">
              <caption className="sr-only">Lịch sử giao dịch điểm thưởng RE-Points</caption>
              <thead>
                <tr>
                  <th scope="col">Nội dung giao dịch</th>
                  <th scope="col" className="sr-hide-mobile">Loại</th>
                  <th scope="col" className="sr-hide-mobile">Thời gian</th>
                  <th scope="col">Biến động</th>
                </tr>
              </thead>
              <tbody>
                {ledger.slice(0, 6).map((entry) => {
                  const delta = Number(entry.points_change || entry.amount || 0);
                  const isPlus = delta >= 0;
                  return (
                    <tr key={entry.id}>
                      <td className="font-medium text-[var(--sr-text-primary)]">
                        {entry.description || entry.reason || "Giao dịch RE-Points"}
                      </td>
                      <td className="sr-hide-mobile">{entry.source || "Hệ thống"}</td>
                      <td className="sr-hide-mobile sr-tabular">
                        {entry.created_at
                          ? new Date(entry.created_at).toLocaleDateString("vi-VN")
                          : "Gần đây"}
                      </td>
                      <td
                        className={`font-semibold sr-tabular ${
                          isPlus ? "text-[var(--sr-accent)]" : "text-[var(--sr-text-secondary)]"
                        }`}
                      >
                        {isPlus ? `+${delta}` : delta} pts
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <CertificateModal isOpen={certModalOpen} onClose={() => setCertModalOpen(false)} />
    </div>
  );
}
