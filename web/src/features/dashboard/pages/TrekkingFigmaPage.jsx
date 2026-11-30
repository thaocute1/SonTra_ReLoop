import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { AlertTriangle, ArrowLeft, BadgeCheck, Check, CheckCircle2, ChevronDown, Clock, Flag, LayoutGrid, List, MessageSquare, Minus, Navigation, Pencil, Plus, RefreshCw, Star, UserCheck, X } from "lucide-react";
import TourGuideReviewForm from "../../../components/reviews/TourGuideReviewForm";
import { api } from "../../../lib/axios";
import { realtimeBus } from "../../../lib/realtimeBus";
import { useUserEco } from "../../../context/UserEcoContext";
import flashSaleService from "../../../services/flashSaleService";
import {
  computeRemainingSeconds,
  useFlashSaleRealtime,
  useNowTick,
} from "../../../hooks/useFlashSaleRealtime";
import rewardService from "../../../services/rewardService";
import RouteMapPreview from "../../../components/common/RouteMapPreview";
import PayOSPaymentModal from "../components/PayOSPaymentModal";
import { extractErrorMessage } from "../../../utils/apiError";
import { calculateClientTierQuote } from "../../../utils/flashSalePricing";
import { paypalService, openPayPalCheckout } from "../../../services/paypalService";
import { vnpayService, openVNPayCheckout } from "../../../services/vnpayService";
import { PageHeader, SaasSelect } from "../../../components/ui/SaasPrimitives";
import { resolveTrailImage } from "../../../utils/trailImages";
import { trackBookingComplete } from "../../../utils/analytics";
import VendorProfileModal from "../components/VendorProfileModal";
import VendorAvatar from "../../../components/vendor/VendorAvatar";

const DEFAULT_TRAIL_IMAGE = "/images/trails/dinh-ban-co.jpg";

const money = (value) => `${Number(value || 0).toLocaleString("vi-VN")} đ`;

const computeVoucherDiscount = (voucher, subtotal) => {
  if (!voucher || subtotal <= 0) return 0;
  if (voucher.discount_percent) {
    return Math.round((subtotal * Number(voucher.discount_percent)) / 100);
  }
  if (voucher.discount_amount) {
    return Math.round(Number(voucher.discount_amount));
  }
  return Math.round(subtotal * 0.15);
};

const evaluateVoucherEligibility = (voucher, subtotal, tour) => {
  if (!voucher) return { eligible: false, reason: "Voucher không hợp lệ" };
  const now = Date.now();
  if (voucher.is_active === false) {
    return { eligible: false, reason: "Voucher tạm ngừng áp dụng" };
  }
  if (voucher.effective_from && new Date(voucher.effective_from).getTime() > now) {
    return { eligible: false, reason: "Chưa đến thời gian áp dụng" };
  }
  if (voucher.effective_to && new Date(voucher.effective_to).getTime() < now) {
    return { eligible: false, reason: "Voucher đã hết hạn" };
  }
  if (voucher.applicable_tour_id != null && Number(voucher.applicable_tour_id) !== Number(tour?.id)) {
    return {
      eligible: false,
      reason: `Chỉ áp dụng cho ${voucher.applicable_tour_title || "tour khác"}`,
    };
  }
  if (voucher.vendor_id != null && tour?.vendor_id != null && Number(voucher.vendor_id) !== Number(tour.vendor_id)) {
    return {
      eligible: false,
      reason: `Chỉ áp dụng cho ${voucher.vendor_name || "nhà cung cấp khác"}`,
    };
  }
  if (subtotal <= 0) {
    return { eligible: false, reason: "Vui lòng chọn số lượng vé" };
  }
  const minOrder = Number(voucher.min_order_value || 0);
  if (minOrder > 0 && subtotal < minOrder) {
    return { eligible: false, reason: `Đơn tối thiểu ${money(minOrder)}` };
  }
  return { eligible: true, reason: "" };
};
const DIFFICULTY_OPTIONS = [
  { value: "all", label: "Tất cả" },
  { value: "easy", label: "Mức Dễ" },
  { value: "moderate", label: "Mức Khá" },
  { value: "challenging", label: "Thử thách" },
  { value: "gps", label: "Có GPS Checkpoint" },
];
const TOUR_TYPE_OPTIONS = [
  { value: "all", label: "Tất cả loại tour" },
  { value: "individual", label: "Cá nhân" },
  { value: "family", label: "Gia đình" },
  { value: "corporate", label: "Doanh nghiệp" },
];
const TOUR_TYPE_LABELS = {
  individual: "Cá nhân",
  family: "Gia đình",
  corporate: "Doanh nghiệp",
};
const SORT_OPTIONS = [
  { value: "popular", label: "Phổ biến nhất" },
  { value: "rating_desc", label: "Đánh giá cao nhất" },
  { value: "price_asc", label: "Giá thấp đến cao" },
  { value: "price_desc", label: "Giá cao đến thấp" },
];
const FLASH_SLOTS = ["07:00", "09:00", "11:00", "13:00", "15:00"];

const formatCountdown = (seconds) => {
  const safe = Math.max(0, Number(seconds) || 0);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = safe % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
};

export default function TrekkingFigmaPage({ flashOnly = false }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { globalSearch = "" } = useOutletContext() || {};
  const { tourId } = useParams();
  const { user, points = 0, refreshEcoData } = useUserEco();
  const [searchParams] = useSearchParams();
  const initialTour = tourId ? location.state?.tour || null : null;

  const [filter, setFilter] = useState(searchParams.get("gps") ? "gps" : "all");
  const [tourTypeFilter, setTourTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("popular");
  const [rows, setRows] = useState([]);
  const [loadingTours, setLoadingTours] = useState(true);
  const [toursError, setToursError] = useState("");
  const [view, setView] = useState(() => (tourId ? "detail" : "list"));
  const [selected, setSelected] = useState(() => initialTour);
  const [adultsCount, setAdultsCount] = useState(1);
  const [childrenCount, setChildrenCount] = useState(0);
  const totalGuests = adultsCount + childrenCount;
  const [paymentMethod, setPaymentMethod] = useState("payos");
  const [paypalConfig, setPaypalConfig] = useState(null);
  const [vnpayConfig, setVnpayConfig] = useState(null);
  const [selectedSchedules, setSelectedSchedules] = useState([]);
  const [scheduleCounts, setScheduleCounts] = useState({});
  const [scheduleDropdownOpen, setScheduleDropdownOpen] = useState(false);
  const scheduleDropdownRef = useRef(null);
  const selectedSchedule = selectedSchedules[0] || null;
  const getScheduleCount = (scheduleId) =>
    scheduleCounts[String(scheduleId)] || { adults: 1, children: 0 };
  const updateScheduleCount = (scheduleId, field, delta, maxForSchedule) => {
    setPriceChangeConflict(null);
    const key = String(scheduleId);
    const isIndividual = selected?.tour_type === "individual";
    setScheduleCounts((prev) => {
      const current = prev[key] || { adults: 1, children: 0 };
      const nextAdults =
        field === "adults" ? Math.max(1, current.adults + delta) : current.adults;
      const nextChildren = isIndividual
        ? 0
        : field === "children"
          ? Math.max(0, current.children + delta)
          : current.children;
      if (nextAdults + nextChildren > maxForSchedule) {
        return prev;
      }
      return {
        ...prev,
        [key]: { adults: nextAdults, children: nextChildren },
      };
    });
  };

  useEffect(() => {
    if (!scheduleDropdownOpen) return;
    const handleOutside = (event) => {
      if (scheduleDropdownRef.current && !scheduleDropdownRef.current.contains(event.target)) {
        setScheduleDropdownOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === "Escape") setScheduleDropdownOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [scheduleDropdownOpen]);
  const toggleSchedule = (sch) => {
    if (!sch) return;
    const key = String(sch.id);
    setPriceChangeConflict(null);
    setScheduleCounts((counts) =>
      counts[key] ? counts : { ...counts, [key]: { adults: 1, children: 0 } }
    );
    setSelectedSchedules([sch]);
    setScheduleDropdownOpen(false);
  };
  const [bookingForm, setBookingForm] = useState({
    customer_name: "",
    customer_phone: "",
    customer_email: "",
    pickup_location: "Trung tâm Đà Nẵng",
    special_notes: "",
  });
  const [healthDeclared, setHealthDeclared] = useState(false);
  const [payDeposit, setPayDeposit] = useState(false);
  const [depositPercent, setDepositPercent] = useState(30);
  const [bookingError, setBookingError] = useState("");
  const [priceChangeConflict, setPriceChangeConflict] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [payosOpen, setPayosOpen] = useState(false);

  const [myVouchers, setMyVouchers] = useState([]);
  const [selectedVoucherCode, setSelectedVoucherCode] = useState(() => searchParams.get("voucher") || "");
  const [voucherPickerOpen, setVoucherPickerOpen] = useState(false);
  const [usePointsDiscount, setUsePointsDiscount] = useState(false);
  const [tourReviews, setTourReviews] = useState([]);
  const [reviewStats, setReviewStats] = useState({
    avg_rating: 0,
    bayesian_score: 0,
    total_reviews: 0,
    next_review_points: 20,
    is_early_review_bonus: true,
    top_tags: [],
    rating_breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
  });
  const [userReviewState, setUserReviewState] = useState({
    can_review: false,
    can_complete_and_review: false,
    order_vendor_id: null,
    booking_status: null,
    has_reviewed: false,
    is_absent_blocked: false,
    is_expired: false,
    deadline: null,
    days_remaining: null,
    has_guide: false,
    guide_id: null,
    guide_name: null,
    guide_avatar_url: null,
    editable_review: null,
  });
  const [reviewStarFilter, setReviewStarFilter] = useState("all");
  const [showAllReviews, setShowAllReviews] = useState(false);
  const [inlineReviewOpen, setInlineReviewOpen] = useState(false);
  const [inlineEditOpen, setInlineEditOpen] = useState(false);
  const [inlineFeedback, setInlineFeedback] = useState("");
  const [submittingInlineReview, setSubmittingInlineReview] = useState(false);
  const [reportingReviewId, setReportingReviewId] = useState(null);
  const [reportReason, setReportReason] = useState("");

  const [flashData, setFlashData] = useState(null);
  const [loadingFlash, setLoadingFlash] = useState(true);
  const [selectedFlashSlot, setSelectedFlashSlot] = useState(null);
  const [remindedSlots, setRemindedSlots] = useState([]);
  const [flashLayout, setFlashLayout] = useState("grid");
  const [vendorModalTarget, setVendorModalTarget] = useState(null);
  const [expandedVendorKey, setExpandedVendorKey] = useState(null);
  const [liveFlashToast, setLiveFlashToast] = useState("");
  const [flashPulse, setFlashPulse] = useState(false);
  const [livePriceAlert, setLivePriceAlert] = useState(null);
  const nowMs = useNowTick(1000);
  const expiredSessionRef = React.useRef("");
  const prevFlashRef = React.useRef(null);

  useEffect(() => {
    let active = true;
    paypalService.config().then((c) => { if (active) setPaypalConfig(c); }).catch(() => {});
    vnpayService.config().then((c) => { if (active) setVnpayConfig(c); }).catch(() => {});
    rewardService.fetchMyVouchers().then((v) => {
      if (active && Array.isArray(v)) setMyVouchers(v);
    }).catch(() => {});
    return () => { active = false; };
  }, []);

  const loadTourReviews = React.useCallback(async (targetTourId) => {
    if (!targetTourId) return;
    try {
      const res = await api.get(`/tours/${targetTourId}/reviews/`);
      const payload = res.data?.data || {};
      const list = Array.isArray(payload.results) ? payload.results : [];
      setTourReviews(list);
      setReviewStats({
        avg_rating: Number(payload.avg_rating || 0),
        bayesian_score: Number(payload.bayesian_score || 0),
        total_reviews: Number(payload.total_reviews ?? list.length),
        next_review_points: Number(payload.next_review_points || (Number(payload.total_reviews ?? list.length) < 3 ? 20 : 10)),
        is_early_review_bonus: Boolean(payload.is_early_review_bonus ?? Number(payload.total_reviews ?? list.length) < 3),
        top_tags: Array.isArray(payload.top_tags) ? payload.top_tags : [],
        rating_breakdown: payload.rating_breakdown || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      });
      setUserReviewState(
        payload.user_review_state || {
          can_review: false,
          can_complete_and_review: false,
          order_vendor_id: null,
          booking_status: null,
          has_reviewed: false,
          is_absent_blocked: false,
          is_expired: false,
          deadline: null,
          days_remaining: null,
          has_guide: false,
          guide_id: null,
          guide_name: null,
          guide_avatar_url: null,
          editable_review: null,
        }
      );
    } catch {
      setTourReviews([]);
      setReviewStats({
        avg_rating: 0,
        bayesian_score: 0,
        total_reviews: 0,
        next_review_points: 20,
        is_early_review_bonus: true,
        top_tags: [],
        rating_breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 },
      });
    }
  }, []);

  useEffect(() => {
    const activeTourId = selected?.id;
    setReviewStarFilter("all");
    setShowAllReviews(false);
    setInlineReviewOpen(false);
    setInlineEditOpen(false);
    setReportingReviewId(null);
    setReportReason("");
    setInlineFeedback("");
    if (!activeTourId || view !== "detail") {
      setTourReviews([]);
      return undefined;
    }
    loadTourReviews(activeTourId);
    return undefined;
  }, [selected?.id, view, loadTourReviews]);

  const loadToursList = React.useCallback(async () => {
    setLoadingTours(true);
    setToursError("");
    try {
      const res = await api.get("/tours/");
      const data = res.data?.status === "success" ? res.data?.data : res.data;
      if (Array.isArray(data)) {
        setRows(data);
      } else {
        setRows([]);
        setToursError("Dữ liệu danh sách tour từ máy chủ không hợp lệ.");
      }
    } catch (err) {
      setRows([]);
      setToursError(
        extractErrorMessage(
          err,
          "Không thể kết nối máy chủ để tải danh sách tuyến trekking."
        )
      );
    } finally {
      setLoadingTours(false);
    }
  }, []);

  useEffect(() => {
    loadToursList();
  }, [loadToursList]);

  const syncSelectedFlashItem = React.useCallback((nextFlashData) => {
    const items = nextFlashData?.session?.items || [];
    const prevItems = prevFlashRef.current?.session?.items || [];

    // Social Proof Toast & Pulse when another user books a Flash Sale slot
    for (const nextItem of items) {
      const prevItem = prevItems.find((it) => Number(it.id) === Number(nextItem.id));
      if (prevItem && Number(nextItem.sold_quantity || 0) > Number(prevItem.sold_quantity || 0)) {
        const diff = Number(nextItem.sold_quantity || 0) - Number(prevItem.sold_quantity || 0);
        const rem = Math.max(0, Number(nextItem.remaining_slots ?? (nextItem.slot_quantity - nextItem.sold_quantity)));
        setLiveFlashToast(`Vừa có khách đặt ${diff} suất — ${nextItem.tour_title} chỉ còn ${rem} suất!`);
        setFlashPulse(true);
        window.setTimeout(() => setFlashPulse(false), 1800);
        break;
      }
    }
    prevFlashRef.current = nextFlashData;

    setSelected((current) => {
      if (!current?.campaign_item_id) return current;
      const freshItem = items.find((it) => Number(it.id) === Number(current.campaign_item_id));
      if (!freshItem) return current;
      const oldPrice = Number(current.promo_price || 0);
      const newPrice = Number(freshItem.promo_price || 0);
      if (newPrice > oldPrice && oldPrice > 0) {
        setLivePriceAlert({
          oldPrice,
          newPrice,
          tierLabel: freshItem.current_tier?.label || "Bậc mới",
          remainingInTier: freshItem.current_tier?.remaining_in_tier ?? freshItem.remaining_slots,
        });
      }
      if (
        Number(current.flash_sold_quantity || 0) === Number(freshItem.sold_quantity || 0) &&
        Number(current.promo_price || 0) === newPrice
      ) {
        return current;
      }
      return {
        ...current,
        promo_price: newPrice,
        discount: Number(freshItem.discount_percent || current.discount || 0),
        has_price_tiers: Boolean(freshItem.has_price_tiers),
        price_tiers: freshItem.price_tiers || [],
        current_tier: freshItem.current_tier || null,
        next_tier: freshItem.next_tier || null,
        flash_slot_quantity: Number(freshItem.slot_quantity || 0),
        flash_sold_quantity: Number(freshItem.sold_quantity || 0),
        flash_remaining_slots: Number(
          freshItem.remaining_slots ?? Math.max(0, Number(freshItem.slot_quantity || 0) - Number(freshItem.sold_quantity || 0))
        ),
        max_tickets_per_customer: freshItem.max_tickets_per_customer ?? current.max_tickets_per_customer,
      };
    });
  }, []);

  const refreshFlashAndTours = React.useCallback(async () => {
    try {
      const [flashRes, toursRes] = await Promise.allSettled([
        flashSaleService.getActiveSession(),
        api.get("/tours/"),
      ]);
      if (flashRes.status === "fulfilled") {
        setFlashData(flashRes.value);
        syncSelectedFlashItem(flashRes.value);
      }
      if (toursRes.status === "fulfilled") {
        const data = toursRes.value.data?.status === "success" ? toursRes.value.data?.data : toursRes.value.data;
        if (Array.isArray(data)) setRows(data);
      }
    } catch {
      // keep current state on silent refresh
    }
  }, [syncSelectedFlashItem]);

  useEffect(() => {
    let mounted = true;
    flashSaleService
      .getActiveSession()
      .then((data) => {
        if (mounted) {
          prevFlashRef.current = data;
          setFlashData(data);
        }
      })
      .catch(() => {
        if (mounted) setFlashData(null);
      })
      .finally(() => {
        if (mounted) setLoadingFlash(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useFlashSaleRealtime(refreshFlashAndTours);

  const flashSeconds = computeRemainingSeconds(flashData?.session, nowMs);

  useEffect(() => {
    const sess = flashData?.session;
    if (!sess || sess.is_ended) return;
    const key = `${sess.id}:${sess.end_time || sess.start_time}`;
    if (flashSeconds === 0 && expiredSessionRef.current !== key) {
      expiredSessionRef.current = key;
      refreshFlashAndTours();
    }
  }, [flashSeconds, flashData?.session, refreshFlashAndTours]);

  useEffect(() => {
    if (!liveFlashToast) return undefined;
    const t = window.setTimeout(() => setLiveFlashToast(""), 4000);
    return () => window.clearTimeout(t);
  }, [liveFlashToast]);

  useEffect(() => {
    setBookingForm((current) => ({
      ...current,
      customer_name: current.customer_name || user?.name || "",
      customer_phone: current.customer_phone || user?.phone || "",
      customer_email: current.customer_email || user?.email || "",
    }));
  }, [user]);

  useEffect(() => {
    if (!tourId) {
      setView((current) => (current === "success" ? current : "list"));
      return undefined;
    }
    let mounted = true;
    setView("detail");
    const passedTour = location.state?.tour;
    if (passedTour && String(passedTour.id) === String(tourId)) {
      setSelected(passedTour);
      const initialSch = passedTour.schedules?.find(
        (s) => ["open", "almost_full"].includes(s.status) && Number(s.remaining_slots) > 0
      );
      setSelectedSchedules(initialSch ? [initialSch] : []);
    }
    const detailEndpoint = /^\d+$/.test(String(tourId))
      ? `/tours/${encodeURIComponent(tourId)}/`
      : `/tours/slug/${encodeURIComponent(tourId)}/`;
    const requestedScheduleId = searchParams.get("schedule");
    api
      .get(detailEndpoint)
      .then((res) => {
        if (!mounted) return;
        const detail = res.data?.status === "success" ? res.data.data : res.data;
        if (!detail) return;
        const hydrated = {
          ...(passedTour || {}),
          ...detail,
          distance: detail.route?.total_distance_km || passedTour?.route?.total_distance_km || 0,
        };
        setSelected(hydrated);
        const preferredSchedule = requestedScheduleId
          ? detail.schedules?.find(
              (s) =>
                String(s.id) === String(requestedScheduleId) &&
                ["open", "almost_full"].includes(s.status) &&
                Number(s.remaining_slots) > 0
            )
          : null;
        const initialSch =
          preferredSchedule ||
          detail.schedules?.find(
            (s) => ["open", "almost_full"].includes(s.status) && Number(s.remaining_slots) > 0
          ) ||
          null;
        setSelectedSchedules(initialSch ? [initialSch] : []);
      })
      .catch(() => {
        if (mounted && !passedTour) {
          setView("list");
        }
      });
    return () => {
      mounted = false;
    };
  }, [tourId, location.state]);

  const tours = useMemo(() => {
    const canShowEnded = flashData?.session_type === "ended";
    if (flashOnly) {
      const sessionItems = Array.isArray(flashData?.session?.items) ? flashData.session.items : [];
      return sessionItems
        .filter((item) => item.status === "approved" && (canShowEnded || !item.is_sold_out))
        .map((flashItem, idx) => {
          const live = rows.find((r) => Number(r.id) === Number(flashItem.tour_id)) || {};
          const original = Number(flashItem.original_price || live.price || 0);
          const maxCap = Number(live.max_capacity || flashItem.slot_quantity || 0);
          const rawFlashRemaining = Math.max(
            0,
            Number(
              flashItem.remaining_slots ??
                Math.max(0, Number(flashItem.slot_quantity || 0) - Number(flashItem.sold_quantity || 0))
            )
          );
          const resolvedImage = resolveTrailImage(
            {
              title: flashItem.tour_title || live.title,
              slug: flashItem.tour_slug || live.slug,
              cover_image_url: flashItem.tour_cover_image || live.cover_image_url,
            },
            idx
          );

          return {
            ...live,
            id: live.id || flashItem.tour_id,
            title: flashItem.tour_title || live.title || "Tuyến trekking ưu đãi",
            vendor_name: flashItem.vendor_name || live.vendor_name || "Đơn vị tổ chức",
            tour_type:
              flashItem.tour_type ||
              live.tour_type ||
              (maxCap > 0 && maxCap <= 4 ? "individual" : maxCap <= 12 ? "family" : "corporate"),
            tour_type_label:
              live.tour_type_label ||
              TOUR_TYPE_LABELS[flashItem.tour_type || live.tour_type] ||
              (maxCap > 0 && maxCap <= 4 ? "Cá nhân" : maxCap <= 12 ? "Gia đình" : "Doanh nghiệp"),
            next_departure: live.next_departure || live._next_departure || "Chưa có lịch",
            cover_image_url: resolvedImage.src,
            price: original,
            promo_price: Number(flashItem.promo_price || original),
            discount: Number(
              flashItem.discount_percent ??
                (original > Number(flashItem.promo_price || original)
                  ? Math.round(((original - Number(flashItem.promo_price || original)) / original) * 100)
                  : 0)
            ),
            campaign_item_id: flashItem.id,
            has_price_tiers: Boolean(flashItem.has_price_tiers),
            price_tiers: flashItem.price_tiers || [],
            current_tier: flashItem.current_tier || null,
            next_tier: flashItem.next_tier || null,
            flash_slot_quantity: Number(flashItem.slot_quantity || 0),
            flash_sold_quantity: Number(flashItem.sold_quantity || 0),
            flash_remaining_slots: rawFlashRemaining,
            max_tickets_per_customer: flashItem.max_tickets_per_customer || null,
            distance: Number(live.route?.total_distance_km || live.distance || 0),
            duration_hours: Number(flashItem.tour_duration || live.duration_hours || 0),
            avg_rating: Number(live.total_reviews || 0) > 0 ? Number(live.avg_rating || 0) : 0,
            total_reviews: Number(live.total_reviews || 0),
            remaining_slots: rawFlashRemaining,
            max_capacity: maxCap || Number(flashItem.slot_quantity || 10),
          };
        });
    }

    return rows.map((live, idx) => {
      const original = Number(live.price || 0);
      const maxCap = Number(live.max_capacity || 0);
      const rawRemaining = live.available_slots ?? live._available_slots ?? live.remaining_slots ?? maxCap;
      const tourRemaining = Math.max(0, Number(rawRemaining || 0));
      const resolvedImage = resolveTrailImage(live, idx);

      return {
        ...live,
        title: live.title || "",
        vendor_name: live.vendor_name || "Đơn vị tổ chức",
        tour_type: live.tour_type || (maxCap > 0 && maxCap <= 4 ? "individual" : maxCap <= 12 ? "family" : "corporate"),
        tour_type_label:
          live.tour_type_label ||
          TOUR_TYPE_LABELS[live.tour_type] ||
          (maxCap > 0 && maxCap <= 4 ? "Cá nhân" : maxCap <= 12 ? "Gia đình" : "Doanh nghiệp"),
        next_departure: live.next_departure || live._next_departure || "Chưa có lịch",
        cover_image_url: resolvedImage.src,
        price: original,
        promo_price: live.promo_price || original,
        discount: Number(live.discount || 0),
        campaign_item_id: null,
        has_price_tiers: false,
        price_tiers: [],
        current_tier: null,
        next_tier: null,
        flash_slot_quantity: 0,
        flash_sold_quantity: 0,
        flash_remaining_slots: null,
        max_tickets_per_customer: null,
        distance: Number(live.route?.total_distance_km || live.distance || 0),
        avg_rating: Number(live.total_reviews || 0) > 0 ? Number(live.avg_rating || 0) : 0,
        total_reviews: Number(live.total_reviews || 0),
        remaining_slots: tourRemaining,
      };
    });
  }, [rows, flashData, flashOnly]);

  const visibleTours = useMemo(() => {
    const filtered = tours.filter((tour) => {
      if (globalSearch && !tour.title.toLowerCase().includes(globalSearch.toLowerCase())) {
        return false;
      }
      if (flashOnly) {
        return Boolean(tour.campaign_item_id);
      }
      if (tourTypeFilter !== "all" && tour.tour_type !== tourTypeFilter) {
        return false;
      }
      if (["easy", "moderate", "challenging"].includes(filter)) {
        return tour.difficulty_level === filter;
      }
      if (filter === "gps") {
        return Array.isArray(tour.checkpoints) && tour.checkpoints.length > 0;
      }
      return true;
    });

    if (sortBy === "rating_desc") {
      return [...filtered].sort(
        (a, b) =>
          Number(b.bayesian_score || (b.total_reviews > 0 ? b.avg_rating : 0)) -
            Number(a.bayesian_score || (a.total_reviews > 0 ? a.avg_rating : 0)) ||
          b.total_reviews - a.total_reviews
      );
    }
    if (sortBy === "price_asc") return [...filtered].sort((a, b) => a.promo_price - b.promo_price);
    if (sortBy === "price_desc") return [...filtered].sort((a, b) => b.promo_price - a.promo_price);
    return filtered;
  }, [tours, globalSearch, flashOnly, filter, sortBy]);

  const vendorGroups = useMemo(() => {
    const groupsMap = new Map();
    visibleTours.forEach((tour) => {
      const key =
        tour.vendor_id != null
          ? `vendor-${tour.vendor_id}`
          : `name-${(tour.vendor_name || "Đơn vị tổ chức").trim().toLowerCase()}`;
      if (!groupsMap.has(key)) {
        const name = tour.vendor_name || "Đơn vị tổ chức";
        const initials = name
          .split(" ")
          .filter(Boolean)
          .map((w) => w[0])
          .slice(0, 2)
          .join("")
          .toUpperCase();
        groupsMap.set(key, {
          key,
          vendor_id: tour.vendor_id,
          vendor_name: name,
          initials: initials || "ĐV",
          vendor_logo_url: tour.vendor_logo_url || null,
          vendor_verified: Boolean(tour.vendor_verified),
          vendor_rating: Number(tour.vendor_rating || 0),
          vendor_total_reviews: Number(tour.vendor_total_reviews || 0),
          sampleTour: tour,
          tours: [],
          totalRemainingSlots: 0,
          minPrice: Infinity,
        });
      }
      const group = groupsMap.get(key);
      if (!group.vendor_logo_url && tour.vendor_logo_url) {
        group.vendor_logo_url = tour.vendor_logo_url;
      }
      if (!group.vendor_verified && tour.vendor_verified) {
        group.vendor_verified = true;
      }
      group.tours.push(tour);
      group.totalRemainingSlots += Number(tour.remaining_slots || 0);
      const price = Number(tour.promo_price || 0);
      if (price > 0 && price < group.minPrice) {
        group.minPrice = price;
      }
    });
    return Array.from(groupsMap.values()).map((g) => ({
      ...g,
      minPrice: g.minPrice === Infinity ? 0 : g.minPrice,
    }));
  }, [visibleTours]);

  const isLiveFlash = flashData?.session_type === "live";
  const isUpcomingFlash = flashData?.session_type === "upcoming";
  const isEndedFlash = flashData?.session_type === "ended";
  const loadingList = loadingTours || (flashOnly && loadingFlash);

  const sessionSlotIndex = useMemo(() => {
    const start = flashData?.session?.start_time ? new Date(flashData.session.start_time) : null;
    const startHour = start && !Number.isNaN(start.getTime()) ? start.getHours() : 9;
    const exactIndex = FLASH_SLOTS.findIndex((slot) => Number(slot.slice(0, 2)) === startHour);
    return exactIndex >= 0 ? exactIndex : 1;
  }, [flashData?.session?.start_time]);

  const liveSlotIndex = useMemo(() => {
    if (isUpcomingFlash) return -1;
    if (isLiveFlash) return sessionSlotIndex;
    return FLASH_SLOTS.length;
  }, [isLiveFlash, isUpcomingFlash, sessionSlotIndex]);

  useEffect(() => {
    if (!flashOnly) return;
    const defaultIndex = isUpcomingFlash ? 0 : isEndedFlash ? sessionSlotIndex : Math.max(0, liveSlotIndex);
    setSelectedFlashSlot(FLASH_SLOTS[Math.min(defaultIndex, FLASH_SLOTS.length - 1)]);
  }, [flashOnly, flashData?.session?.id, isUpcomingFlash, isEndedFlash, liveSlotIndex, sessionSlotIndex]);

  const selectedSlotIndex = Math.max(
    0,
    FLASH_SLOTS.indexOf(selectedFlashSlot || FLASH_SLOTS[Math.max(0, liveSlotIndex)])
  );
  const flashMode =
    selectedSlotIndex < liveSlotIndex
      ? "expired"
      : selectedSlotIndex > liveSlotIndex || isUpcomingFlash
      ? "remind"
      : "book";
  const hasFlashSession = Boolean(flashData?.has_session && flashData?.session);
  const countdownValue = hasFlashSession
    ? flashSeconds > 0
      ? formatCountdown(flashSeconds)
      : flashData?.session?.countdown_text || null
    : null;

  const slotCountdownLabel = useMemo(() => {
    if (flashMode === "expired") return "Phiên đã kết thúc";
    if (flashMode === "book") {
      return countdownValue ? `Kết thúc sau ${countdownValue}` : "Phiên đang mở";
    }
    if (isUpcomingFlash && selectedSlotIndex === sessionSlotIndex && countdownValue) {
      return `Mở sau ${countdownValue}`;
    }
    const slotHour = Number((selectedFlashSlot || "09:00").slice(0, 2));
    const target = new Date(nowMs);
    target.setHours(slotHour, 0, 0, 0);
    if (target.getTime() <= nowMs) {
      target.setDate(target.getDate() + 1);
    }
    const diffSec = Math.max(0, Math.floor((target.getTime() - nowMs) / 1000));
    return `Mở sau ${formatCountdown(diffSec)}`;
  }, [flashMode, countdownValue, isUpcomingFlash, selectedSlotIndex, sessionSlotIndex, selectedFlashSlot, nowMs]);

  const chooseTour = async (tour) => {
    setSelected(tour);
    setAdultsCount(1);
    setChildrenCount(0);
    setBookingError("");
    setPriceChangeConflict(null);
    setLivePriceAlert(null);
    setReceipt(null);
    const localSchedule =
      tour.schedules?.find(
        (s) => ["open", "almost_full"].includes(s.status) && Number(s.remaining_slots) > 0
      ) || null;
    setSelectedSchedules(localSchedule ? [localSchedule] : []);
    setScheduleCounts(localSchedule ? { [String(localSchedule.id)]: { adults: 1, children: 0 } } : {});
    try {
      const response = await api.get(`/tours/${tour.id}/`);
      const detail = response.data?.status === "success" ? response.data.data : response.data;
      if (detail) {
        const hydrated = {
          ...tour,
          ...detail,
          distance: detail.route?.total_distance_km || tour.distance,
        };
        setSelected(hydrated);
        const detailSch =
          detail.schedules?.find(
            (s) => ["open", "almost_full"].includes(s.status) && Number(s.remaining_slots) > 0
          ) || null;
        setSelectedSchedules(detailSch ? [detailSch] : []);
        setScheduleCounts(detailSch ? { [String(detailSch.id)]: { adults: 1, children: 0 } } : {});
      }
    } catch {
      // Keep list data visible when detail request fails.
    }
  };

  const selectedScheduleKey = selectedSchedules
    .map((s) => {
      const c = getScheduleCount(s.id);
      return `${s.id}:${c.adults}:${c.children}`;
    })
    .join(",");

  useEffect(() => {
    if (!payosOpen && view === "detail") {
      setReceipt(null);
    }
  }, [selected?.id, selectedScheduleKey, adultsCount, childrenCount, selectedVoucherCode, usePointsDiscount, paymentMethod]);

  const openDetail = async (tour) => {
    await chooseTour(tour);
    setView("detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const openBooking = async (tour, quantity = 1) => {
    await chooseTour(tour);
    setAdultsCount(Math.max(1, Number(quantity || 1)));
    setChildrenCount(0);
    setView("detail");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const validateAndSubmitBooking = async (overrideExpectedTotal = null) => {
    if (submitting) return;
    if (selectedSchedules.length === 0) {
      setBookingError("Vui lòng chọn ít nhất một chuyến khởi hành.");
      return;
    }
    if (!bookingForm.customer_name.trim()) {
      setBookingError("Vui lòng nhập họ và tên người đặt.");
      return;
    }
    const phoneDigits = bookingForm.customer_phone.replace(/\D/g, "");
    if (phoneDigits.length < 9 || phoneDigits.length > 15) {
      setBookingError("Số điện thoại phải có từ 9 đến 15 chữ số.");
      return;
    }
    const insufficientSchedule = selectedSchedules.find((sch) => {
      const cnt = getScheduleCount(sch.id);
      return cnt.adults + cnt.children > Number(sch.remaining_slots || 0);
    });
    if (insufficientSchedule) {
      setBookingError(
        `Chuyến ${insufficientSchedule.formatted_date || insufficientSchedule.departure_date} chỉ còn ${insufficientSchedule.remaining_slots} chỗ.`
      );
      return;
    }

    const isIndividualTour = selected?.tour_type === "individual";
    const scheduleItemsPayload = selectedSchedules.map((sch) => {
      const cnt = getScheduleCount(sch.id);
      return {
        schedule_id: sch.id,
        adults_count: cnt.adults,
        children_count: isIndividualTour ? 0 : cnt.children,
      };
    });
    const sumAdults = scheduleItemsPayload.reduce((sum, item) => sum + item.adults_count, 0);
    const sumChildren = scheduleItemsPayload.reduce((sum, item) => sum + item.children_count, 0);
    const activeQuote = calculateClientTierQuote(selected, sumAdults, sumChildren);
    const expectedTotalPrice =
      selected?.campaign_item_id
        ? Number(overrideExpectedTotal !== null && typeof overrideExpectedTotal === "number" ? overrideExpectedTotal : activeQuote.grandTotal)
        : undefined;
    const bookingSubtotal = selected?.campaign_item_id
      ? activeQuote.grandTotal
      : selectedSchedules.reduce((sum, sch) => {
          const cnt = getScheduleCount(sch.id);
          const schPrice = Number(sch?.price || selected.price || 0);
          return sum + cnt.adults * schPrice + cnt.children * Math.floor(schPrice * 0.7);
        }, 0);
    const activeVoucher = myVouchers.find(
      (v) =>
        v.status !== "used" &&
        v.type !== "gift" &&
        v.type !== "donation" &&
        v.reward_type !== "gift" &&
        v.reward_type !== "donation" &&
        (v.code || String(v.id)) === String(selectedVoucherCode)
    );
    const activeVoucherValid =
      Boolean(selectedVoucherCode && activeVoucher) &&
      evaluateVoucherEligibility(activeVoucher, bookingSubtotal, selected).eligible;

    setSubmitting(true);
    setBookingError("");
    setPriceChangeConflict(null);
    try {
      let data = receipt;
      if (!data) {
        const activeVoucherSource = activeVoucher?.funding_source || (activeVoucher?.vendor_id ? "vendor" : "platform");
        const response = await api.post("/orders/booking/", {
          tour_id: selected.id,
          schedule_id: selectedSchedules[0].id,
          schedule_ids: selectedSchedules.map((s) => s.id),
          schedule_items: scheduleItemsPayload,
          adults_count: sumAdults,
          children_count: sumChildren,
          customer_name: bookingForm.customer_name.trim(),
          customer_phone: bookingForm.customer_phone.trim(),
          customer_email: bookingForm.customer_email.trim(),
          pickup_location: bookingForm.pickup_location.trim() || "Trung tâm Đà Nẵng",
          payment_method: paymentMethod,
          special_notes: bookingForm.special_notes.trim(),
          campaign_item_id: selected.campaign_item_id,
          expected_total_price: expectedTotalPrice,
          voucher_code: activeVoucherValid ? selectedVoucherCode : undefined,
          platform_voucher_code:
            activeVoucherValid && activeVoucherSource !== "vendor" ? selectedVoucherCode : undefined,
          vendor_voucher_code:
            activeVoucherValid && activeVoucherSource === "vendor" ? selectedVoucherCode : undefined,
          health_declared: healthDeclared,
          pay_deposit: Boolean(payDeposit && ["group", "organized"].includes(selected.tour_type)),
          deposit_percent:
            payDeposit && selected.tour_type === "organized" ? Number(depositPercent) : undefined,
          use_points_discount: Boolean(usePointsDiscount && points >= 200),
        });
        data = response.data?.status === "success" ? response.data.data : response.data;
        setReceipt(data);
        trackBookingComplete(data, selected);
        setLivePriceAlert(null);
        if (selected.campaign_item_id) {
          realtimeBus.emit("FLASH_SALE_SLOT_UPDATED", {
            campaign_item_id: selected.campaign_item_id,
            tour_id: selected.id,
          });
          refreshFlashAndTours();
        }
      }

      if (paymentMethod === "paypal") {
        openPayPalCheckout(await paypalService.create(data.order_id));
        return;
      }
      if (paymentMethod === "vnpay") {
        openVNPayCheckout(await vnpayService.create(data.order_id));
        return;
      }
      if (data?.payos?.qrCode || data?.payos?.checkoutUrl) {
        setPayosOpen(true);
      } else {
        setBookingError(
          data?.payment_error || "Đã giữ chỗ nhưng chưa tạo được mã PayOS. Vui lòng kiểm tra trong Đơn đặt của tôi."
        );
      }
    } catch (error) {
      if (
        error?.response?.status === 409 &&
        ["FLASH_SALE_PRICE_CHANGED", "PRICE_CHANGED"].includes(error?.response?.data?.code)
      ) {
        const conflictData = error.response.data.data || {};
        setPriceChangeConflict({
          message:
            error.response.data.message ||
            "Suất ở mức giá cũ vừa hết. Vui lòng xác nhận đặt với mức giá mới.",
          ...conflictData,
        });
        setSelected((current) =>
          current
            ? {
                ...current,
                flash_sold_quantity:
                  conflictData.sold_quantity !== undefined
                    ? Number(conflictData.sold_quantity)
                    : current.flash_sold_quantity,
                _overrideSold: true,
                promo_price:
                  conflictData.current_tier?.price ??
                  conflictData.new_unit_price ??
                  current.promo_price,
                current_tier: conflictData.current_tier ?? current.current_tier,
                next_tier: conflictData.next_tier ?? current.next_tier,
              }
            : current
        );
        realtimeBus.emit("FLASH_SALE_SLOT_UPDATED", {
          campaign_item_id: selected?.campaign_item_id,
          tour_id: selected?.id,
        });
      } else {
        const errData = error?.response?.data;
        if (errData?.code) {
          setBookingError(`[${errData.code}] ${errData.message}`);
        } else {
          setBookingError(
            extractErrorMessage(error, "Không thể tạo đơn đặt tour. Vui lòng kiểm tra đăng nhập và thử lại.")
          );
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (view === "success") {
    const baseUnit = Number(selected?.promo_price || selected?.price || 0);
    const fallbackTotal = adultsCount * baseUnit + Math.floor(childrenCount * baseUnit * 0.7);
    const total = Number(receipt?.total_price || fallbackTotal || 0);
    const guestSummary =
      receipt?.guests_label ||
      `${adultsCount} người lớn${childrenCount > 0 ? `, ${childrenCount} trẻ em` : ""}`;
    const chatTourId = receipt?.tour_id || selected?.id || "";
    const chatDate = receipt?.scheduled_date || selectedSchedule?.departure_date || "";
    const inboxParams = new URLSearchParams();
    if (chatTourId) inboxParams.set("tour_id", String(chatTourId));
    if (chatDate) inboxParams.set("date", String(chatDate));
    const inboxUrl = inboxParams.toString()
      ? `/dashboard/inbox?${inboxParams.toString()}`
      : "/dashboard/inbox";

    return (
      <div className="sr-page">
        <div className="sr-surface flex flex-col gap-4 max-w-2xl">
          <p className="sr-eyebrow">Thanh toán thành công</p>
          <h1 className="sr-h1">Đã kích hoạt chuyến đi của bạn</h1>
          <p className="sr-subtitle">
            Mã đơn #{receipt?.order_code || receipt?.id} · {selected?.title} · {guestSummary} · Tổng thanh toán {money(total)}
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <button
              type="button"
              className="sr-btn sr-btn-primary"
              onClick={() => navigate("/dashboard/bookings")}
            >
              Xem trong Đơn đặt của tôi
            </button>
            <button
              type="button"
              className="sr-btn sr-btn-secondary"
              onClick={() => navigate(inboxUrl)}
            >
              <MessageSquare size={15} aria-hidden="true" />
              <span>Mở phòng chat chuyến đi</span>
            </button>
            <button
              type="button"
              className="sr-btn sr-btn-secondary"
              onClick={() => setView("list")}
            >
              Khám phá thêm tuyến
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (view === "detail" && !selected) {
    return (
      <div className="sr-page" aria-busy="true" aria-label="Đang tải chi tiết đặt vé">
        <div className="h-5 w-40 rounded bg-stone-200/70 animate-pulse" />
        <div className="sr-detail-split">
          <div className="flex flex-col gap-5">
            <div className="sr-detail-hero bg-stone-200/70 animate-pulse" />
            <div className="h-7 w-2/3 rounded bg-stone-200/70 animate-pulse" />
            <div className="h-4 w-full rounded bg-stone-200/70 animate-pulse" />
          </div>
          <aside className="sr-surface flex flex-col gap-4">
            <div className="h-8 w-32 rounded bg-stone-200/70 animate-pulse" />
            <div className="h-24 w-full rounded bg-stone-200/70 animate-pulse" />
            <div className="h-10 w-full rounded bg-stone-200/70 animate-pulse" />
          </aside>
        </div>
      </div>
    );
  }

  if (view === "detail" && selected) {
    const schedules = (selected.schedules || []).filter(
      (s) => ["open", "almost_full"].includes(s.status) && Number(s.remaining_slots) > 0
    );
    const activePricingSchedules = selectedSchedules.length > 0 ? selectedSchedules : selectedSchedule ? [selectedSchedule] : [];
    const isIndividualSelected = selected.tour_type === "individual";
    const totalAdultsCount =
      selectedSchedules.length > 0
        ? selectedSchedules.reduce((sum, sch) => sum + getScheduleCount(sch.id).adults, 0)
        : adultsCount;
    const totalChildrenCount = isIndividualSelected
      ? 0
      : selectedSchedules.length > 0
        ? selectedSchedules.reduce((sum, sch) => sum + getScheduleCount(sch.id).children, 0)
        : childrenCount;
    const totalSelectedTickets = totalAdultsCount + totalChildrenCount;
    const tierQuote = calculateClientTierQuote(
      selected,
      totalAdultsCount,
      totalChildrenCount
    );
    const unitPrice = Number(
      selected.campaign_item_id
        ? tierQuote.effectiveUnitPrice
        : selectedSchedule?.price || selected.price || 0
    );
    const baseAdultPrice = Number(
      selected.campaign_item_id
        ? tierQuote.currentTier?.price || selected.promo_price || selected.price || 0
        : selectedSchedule?.price || selected.price || 0
    );
    const childUnitPrice = Math.floor(baseAdultPrice * 0.7);
    const adultsSubtotal =
      activePricingSchedules.length > 0
        ? activePricingSchedules.reduce((sum, sch) => {
            const cnt = getScheduleCount(sch.id);
            return sum + cnt.adults * Number(sch?.price || selected.price || 0);
          }, 0)
        : adultsCount * baseAdultPrice;
    const childrenSubtotal =
      activePricingSchedules.length > 0
        ? activePricingSchedules.reduce((sum, sch) => {
            const cnt = getScheduleCount(sch.id);
            return sum + cnt.children * Math.floor(Number(sch?.price || selected.price || 0) * 0.7);
          }, 0)
        : childrenCount * childUnitPrice;
    const subtotal = selected.campaign_item_id
      ? tierQuote.grandTotal
      : adultsSubtotal + childrenSubtotal;
    const usableVouchers = myVouchers.filter(
      (v) =>
        v.status !== "used" &&
        v.type !== "gift" &&
        v.type !== "donation" &&
        v.reward_type !== "gift" &&
        v.reward_type !== "donation"
    );
    const voucherItems = usableVouchers
      .map((v) => {
        const code = v.code || String(v.id);
        const { eligible, reason } = evaluateVoucherEligibility(v, subtotal, selected);
        return {
          v,
          code,
          eligible,
          reason,
          discountPreview: computeVoucherDiscount(v, subtotal),
        };
      })
      .sort((a, b) => Number(b.eligible) - Number(a.eligible));
    const selectedVoucherItem = voucherItems.find(
      (item) => item.code === String(selectedVoucherCode)
    );
    const selectedVoucherObj = selectedVoucherItem?.eligible ? selectedVoucherItem.v : null;
    const voucherDiscount = selectedVoucherObj ? selectedVoucherItem.discountPreview : 0;
    const pointsDiscount = usePointsDiscount && points >= 200 ? 40000 : 0;
    const finalTotal = Math.max(0, subtotal - voucherDiscount - pointsDiscount);

    const effectiveTotalReviews = Number(reviewStats.total_reviews ?? selected.total_reviews ?? tourReviews.length ?? 0);
    const effectiveAvgRating =
      effectiveTotalReviews > 0
        ? Number(reviewStats.avg_rating || selected.avg_rating || 0)
        : 0;
    const breakdown = reviewStats.rating_breakdown || { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    const filteredTourReviews =
      reviewStarFilter === "all"
        ? tourReviews
        : tourReviews.filter((r) => Number(r.rating) === Number(reviewStarFilter));
    const displayedTourReviews = showAllReviews ? filteredTourReviews : filteredTourReviews.slice(0, 5);

    const handleCompleteAndOpenInlineReview = async () => {
      if (!userReviewState.order_vendor_id || submittingInlineReview) return;
      setSubmittingInlineReview(true);
      setInlineFeedback("");
      try {
        await api.post(`/tours/my-bookings/${userReviewState.order_vendor_id}/complete/`);
        setUserReviewState((prev) => ({
          ...prev,
          can_review: true,
          can_complete_and_review: false,
          booking_status: "completed",
        }));
        setInlineReviewOpen(true);
        setInlineFeedback("Đã xác nhận hoàn thành chuyến đi! Hãy chấm điểm Tour và Hướng dẫn viên.");
      } catch (err) {
        setInlineFeedback(extractErrorMessage(err, "Không thể xác nhận hoàn thành chuyến đi."));
      } finally {
        setSubmittingInlineReview(false);
      }
    };

    const handleReviewFormSuccess = async (payload, mode) => {
      const saved = payload?.data || {};
      const nextAvg = Number(saved.avg_rating || 0);
      const nextTotal = Number(saved.total_reviews ?? effectiveTotalReviews);
      setSelected((prev) => (prev ? { ...prev, avg_rating: nextAvg, total_reviews: nextTotal } : prev));
      setRows((prev) =>
        prev.map((r) => (Number(r.id) === Number(selected.id) ? { ...r, avg_rating: nextAvg, total_reviews: nextTotal } : r))
      );
      setInlineReviewOpen(false);
      setInlineEditOpen(false);
      setInlineFeedback(
        payload?.message ||
          (mode === "edit" ? "Đã cập nhật đánh giá thành công." : "Cảm ơn bạn đã gửi đánh giá!")
      );
      await loadTourReviews(selected.id);
      refreshEcoData?.();
    };

    const handleSubmitReport = async (e, revId) => {
      e.preventDefault();
      if (!reportReason.trim()) return;
      try {
        const res = await api.post(`/tours/reviews/${revId}/report/`, {
          reason: reportReason.trim(),
        });
        setReportingReviewId(null);
        setReportReason("");
        setInlineFeedback(res.data?.message || "Đã gửi báo cáo đánh giá tới BQL.");
      } catch (err) {
        setInlineFeedback(extractErrorMessage(err, "Không thể gửi báo cáo đánh giá."));
      }
    };

    return (
      <div className="sr-page">
        <div className="flex items-center justify-between">
          <button
            type="button"
            className="sr-btn sr-btn-ghost"
            onClick={() => (tourId ? navigate("/dashboard/trekking") : setView("list"))}
          >
            <ArrowLeft size={15} aria-hidden="true" />
            <span>Quay lại danh sách tour</span>
          </button>
          <CheckpointMapButton tour={selected} />
        </div>

        <div className="sr-split-detail">
          <div className="flex flex-col gap-7 min-w-0">
            <img
              src={selected.cover_image_url}
              alt={selected.title}
              className="w-full h-72 object-cover rounded-xl bg-[var(--sr-bg-subtle)]"
            />

            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVendorModalTarget(selected)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--sr-text-primary)] hover:border-[var(--sr-accent)] cursor-pointer"
                  >
                    {selected.vendor_logo_url && (
                      <img
                        src={selected.vendor_logo_url}
                        alt=""
                        className="w-4 h-4 rounded-full object-cover"
                      />
                    )}
                    <span>{selected.vendor_name || "Sơn Trà ReLoop"}</span>
                    {selected.vendor_verified && (
                      <BadgeCheck size={13} className="text-emerald-600" aria-label="Đã xác minh" />
                    )}
                  </button>
                  <span className="sr-eyebrow">
                    · {selected.difficulty_label || "Mức Khá"} · {selected.tour_type_label || "Tour nhóm"} · Tối đa {selected.max_capacity || 10} khách
                  </span>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--sr-text-secondary)]">
                  <Star
                    size={14}
                    className={
                      effectiveTotalReviews > 0
                        ? "text-amber-500 fill-amber-400"
                        : "text-[var(--sr-text-muted)]"
                    }
                    aria-hidden="true"
                  />
                  {effectiveTotalReviews > 0 ? (
                    <span className="sr-tabular">
                      <strong>{effectiveAvgRating.toFixed(1)}</strong> / 5.0 ({effectiveTotalReviews} đánh giá)
                    </span>
                  ) : (
                    <span>Tuyến mới · Đã duyệt BQL</span>
                  )}
                </span>
              </div>
              <h1 className="sr-h1">{selected.title}</h1>
              <p className="sr-subtitle">
                {selected.description ||
                  "Hành trình trekking khám phá rừng nguyên sinh bán đảo Sơn Trà cùng hướng dẫn viên địa phương."}
              </p>
            </div>

            <div className="sr-specs-strip">
              <div>
                <div className="text-xs text-[var(--sr-text-muted)]">Quãng đường</div>
                <div className="font-semibold sr-tabular">{selected.route?.total_distance_km || selected.distance || 4.2} km</div>
              </div>
              <div>
                <div className="text-xs text-[var(--sr-text-muted)]">Thời lượng</div>
                <div className="font-semibold sr-tabular">{selected.duration_hours || 2.5} giờ</div>
              </div>
              <div>
                <div className="text-xs text-[var(--sr-text-muted)]">Độ cao tăng</div>
                <div className="font-semibold sr-tabular">
                  {selected.route?.elevation_gain_m ? `${selected.route.elevation_gain_m} m` : "Đang cập nhật"}
                </div>
              </div>
              <div>
                <div className="text-xs text-[var(--sr-text-muted)]">Điểm thưởng</div>
                <div className="font-semibold sr-tabular text-[var(--sr-accent)]">+80 RE-Points</div>
              </div>
              <div>
                <div className="text-xs text-[var(--sr-text-muted)]">Hoàn hủy</div>
                <div className="font-semibold">Miễn phí 24h</div>
              </div>
            </div>

            <section className="flex flex-col gap-2" aria-label="Lộ trình & Điểm dừng chân">
              <h2 className="sr-h2">Lộ trình &amp; Điểm kiểm soát</h2>
              {Array.isArray(selected.checkpoints) && selected.checkpoints.length > 0 ? (
                selected.checkpoints.map((cp, idx) => (
                  <div key={cp.id || idx} className="sr-itinerary-row">
                    <span className="text-xs font-semibold text-[var(--sr-accent)] sr-tabular shrink-0 w-14">
                      Trạm {cp.order_index || idx + 1}
                    </span>
                    <span className="text-sm text-[var(--sr-text-secondary)]">
                      <strong>{cp.name}</strong>
                      {cp.desc ? ` — ${cp.desc}` : ""}
                    </span>
                  </div>
                ))
              ) : (
                [
                  ["05:30", "Tập kết tại điểm hẹn, nhận gậy trekking và nước điện giải."],
                  ["06:30", "Di chuyển theo tuyến đường mòn rừng nguyên sinh và điểm dừng ngắm cảnh."],
                  ["08:30", "Nghỉ chân, tổng kết hành trình và ghi nhận điểm RE-Points."],
                ].map(([time, desc]) => (
                  <div key={time} className="sr-itinerary-row">
                    <span className="text-xs font-semibold text-[var(--sr-accent)] sr-tabular shrink-0 w-12">
                      {time}
                    </span>
                    <span className="text-sm text-[var(--sr-text-secondary)]">{desc}</span>
                  </div>
                ))
              )}
            </section>

            <section className="flex flex-col gap-4" aria-label="Đánh giá từ du khách">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="sr-h2">Đánh giá &amp; Chấm điểm từ du khách ({effectiveTotalReviews})</h2>
                  <p className="text-xs text-[var(--sr-text-muted)] m-0">
                    Đánh giá thực tế từ du khách đã hoàn thành hành trình tại bán đảo Sơn Trà
                  </p>
                </div>

                {userReviewState.can_review && (
                  <button
                    type="button"
                    className="sr-btn sr-btn-primary sr-btn-sm"
                    onClick={() => {
                      setInlineFeedback("");
                      setInlineReviewOpen((v) => !v);
                    }}
                  >
                    <Star size={14} aria-hidden="true" />
                    <span>
                      {inlineReviewOpen
                        ? "Đóng form đánh giá"
                        : `Viết đánh giá (+${reviewStats.next_review_points || 10} RE-Points)`}
                    </span>
                  </button>
                )}

                {!userReviewState.can_review && userReviewState.can_complete_and_review && (
                  <button
                    type="button"
                    disabled={submittingInlineReview}
                    className="sr-btn sr-btn-secondary sr-btn-sm"
                    onClick={handleCompleteAndOpenInlineReview}
                  >
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>
                      {submittingInlineReview
                        ? "Đang xác nhận..."
                        : `Xác nhận hoàn thành & Đánh giá (+${reviewStats.next_review_points || 10} RE-Points)`}
                    </span>
                  </button>
                )}

                {userReviewState.has_reviewed && !userReviewState.can_review && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border-strong)] bg-[var(--sr-accent-soft)] px-2.5 py-1 text-xs font-medium text-[var(--sr-accent-ink)]">
                      <Check size={13} aria-hidden="true" />
                      <span>Bạn đã đánh giá tuyến này</span>
                    </span>
                    {userReviewState.editable_review && (
                      <button
                        type="button"
                        className="sr-btn sr-btn-secondary sr-btn-sm"
                        onClick={() => {
                          setInlineFeedback("");
                          setInlineEditOpen((v) => !v);
                        }}
                      >
                        <Pencil size={13} aria-hidden="true" />
                        <span>{inlineEditOpen ? "Đóng chỉnh sửa" : "Sửa đánh giá (48h)"}</span>
                      </button>
                    )}
                  </div>
                )}

                {!userReviewState.can_review &&
                  !userReviewState.can_complete_and_review &&
                  userReviewState.is_absent_blocked && (
                    <span className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1">
                      Đơn được ghi nhận vắng mặt nên không mở đánh giá
                    </span>
                  )}

                {!userReviewState.can_review &&
                  !userReviewState.can_complete_and_review &&
                  !userReviewState.has_reviewed &&
                  userReviewState.is_expired && (
                    <span className="text-xs text-[var(--sr-text-muted)]">
                      Đã hết hạn đánh giá 14 ngày{userReviewState.deadline ? ` (${userReviewState.deadline})` : ""}
                    </span>
                  )}
              </div>

              {/* 5-Star Rating Breakdown Card */}
              <div className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-4 grid grid-cols-1 sm:grid-cols-[170px_1fr] gap-4 items-center">
                <div className="flex flex-col items-center sm:items-start gap-1 sm:border-r sm:border-[var(--sr-border)] sm:pr-4">
                  <div className="flex items-baseline gap-1">
                    <span className="text-3xl font-bold text-[var(--sr-text-primary)] sr-tabular">
                      {effectiveTotalReviews > 0 ? effectiveAvgRating.toFixed(1) : "0.0"}
                    </span>
                    <span className="text-xs text-[var(--sr-text-muted)]">/ 5.0</span>
                  </div>
                  <div className="flex items-center gap-0.5" aria-label={`Trung bình ${effectiveAvgRating.toFixed(1)} trên 5 sao`}>
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        size={16}
                        className={
                          effectiveTotalReviews > 0 && star <= Math.round(effectiveAvgRating)
                            ? "text-amber-500 fill-amber-400"
                            : "text-stone-300"
                        }
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <span className="text-xs text-[var(--sr-text-muted)] sr-tabular">
                    {effectiveTotalReviews > 0
                      ? `${effectiveTotalReviews} đánh giá xác thực`
                      : "Chưa có lượt đánh giá"}
                  </span>
                </div>

                <div className="flex flex-col gap-1.5">
                  {[5, 4, 3, 2, 1].map((star) => {
                    const count = Number(breakdown[star] ?? breakdown[String(star)] ?? 0);
                    const pct = effectiveTotalReviews > 0 ? Math.round((count / effectiveTotalReviews) * 100) : 0;
                    const isActive = String(reviewStarFilter) === String(star);
                    return (
                      <button
                        key={star}
                        type="button"
                        onClick={() =>
                          setReviewStarFilter((cur) => (String(cur) === String(star) ? "all" : String(star)))
                        }
                        className={`flex items-center gap-2.5 text-xs rounded px-1.5 py-0.5 transition-colors cursor-pointer border-0 bg-transparent text-left ${
                          isActive ? "bg-[var(--sr-accent-soft)] font-semibold" : "hover:bg-stone-100"
                        }`}
                      >
                        <span className="w-9 shrink-0 inline-flex items-center gap-0.5 text-[var(--sr-text-secondary)] sr-tabular">
                          {star} <Star size={11} className="text-amber-500 fill-amber-400" aria-hidden="true" />
                        </span>
                        <div className="flex-1 h-2 rounded-full bg-stone-200/80 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-14 shrink-0 text-right text-[11px] text-[var(--sr-text-muted)] sr-tabular">
                          {count} ({pct}%)
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Top Tags Summary */}
              {Array.isArray(reviewStats.top_tags) && reviewStats.top_tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-medium text-[var(--sr-text-muted)]">Điểm nổi bật:</span>
                  {reviewStats.top_tags.map((item) => (
                    <span
                      key={item.tag}
                      className="rounded-full border border-[var(--sr-border)] bg-white px-2.5 py-0.5 text-[11px] text-[var(--sr-accent-ink)] font-medium"
                    >
                      {item.tag} ({item.count})
                    </span>
                  ))}
                </div>
              )}

              {/* Filter Chips by Star */}
              {effectiveTotalReviews > 0 && (
                <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc đánh giá theo số sao">
                  {[
                    { id: "all", label: `Tất cả (${effectiveTotalReviews})` },
                    { id: "5", label: `5 ★ (${breakdown[5] ?? breakdown["5"] ?? 0})` },
                    { id: "4", label: `4 ★ (${breakdown[4] ?? breakdown["4"] ?? 0})` },
                    { id: "3", label: `3 ★ (${breakdown[3] ?? breakdown["3"] ?? 0})` },
                    { id: "2", label: `2 ★ (${breakdown[2] ?? breakdown["2"] ?? 0})` },
                    { id: "1", label: `1 ★ (${breakdown[1] ?? breakdown["1"] ?? 0})` },
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      role="tab"
                      aria-selected={reviewStarFilter === chip.id}
                      onClick={() => setReviewStarFilter(chip.id)}
                      className={`px-2.5 py-1 rounded-full border text-xs cursor-pointer transition-colors ${
                        reviewStarFilter === chip.id
                          ? "border-[var(--sr-accent)] bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)] font-semibold"
                          : "border-[var(--sr-border)] bg-white text-[var(--sr-text-secondary)] hover:border-[var(--sr-border-strong)]"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              )}

              {inlineFeedback && (
                <p role="status" className="text-xs text-[var(--sr-accent)] font-medium m-0">
                  {inlineFeedback}
                </p>
              )}

              {/* Direct Dual Tour + Guide Review Form on Tour Detail Page */}
              {inlineReviewOpen && userReviewState.can_review && (
                <TourGuideReviewForm
                  tourId={selected.id}
                  orderVendorId={userReviewState.order_vendor_id}
                  hasGuide={userReviewState.has_guide}
                  guideName={userReviewState.guide_name}
                  guideAvatarUrl={userReviewState.guide_avatar_url}
                  pointsReward={reviewStats.next_review_points || 10}
                  deadline={userReviewState.deadline}
                  daysRemaining={userReviewState.days_remaining}
                  onSuccess={handleReviewFormSuccess}
                  onCancel={() => setInlineReviewOpen(false)}
                />
              )}

              {inlineEditOpen && userReviewState.editable_review && (
                <TourGuideReviewForm
                  tourId={selected.id}
                  editReview={userReviewState.editable_review}
                  onSuccess={handleReviewFormSuccess}
                  onCancel={() => setInlineEditOpen(false)}
                />
              )}

              {/* Reviews List */}
              {filteredTourReviews.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--sr-border)] px-4 py-5 text-center">
                  <p className="text-xs text-[var(--sr-text-muted)] m-0">
                    {reviewStarFilter === "all"
                      ? `Tuyến mới đã được BQL duyệt an toàn và chưa có đánh giá. Hoàn thành chuyến đi để là một trong 3 người đầu tiên chấm điểm 1–5 sao và nhận thưởng gấp đôi +${reviewStats.next_review_points || 20} RE-Points!`
                      : `Chưa có đánh giá mức ${reviewStarFilter} sao cho tuyến này.`}
                  </p>
                </div>
              ) : (
                <div className="flex flex-col gap-2.5">
                  {displayedTourReviews.map((rev) => {
                    const starCount = Math.max(1, Math.min(5, Number(rev.tour_rating || rev.rating || 5)));
                    const guideStar = rev.guide_rating ? Math.max(1, Math.min(5, Number(rev.guide_rating))) : null;
                    const allTags = [...(rev.tour_tags || []), ...(rev.guide_tags || [])];
                    return (
                      <article
                        key={rev.id}
                        className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-4 py-3 flex flex-col gap-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-[var(--sr-text-primary)]">{rev.customer_name}</strong>
                            <span className="text-[11px] text-[var(--sr-text-muted)] sr-tabular">
                              {rev.created_at}
                            </span>
                            {rev.edited_at && (
                              <span className="text-[10px] text-[var(--sr-text-muted)] italic">
                                (Đã chỉnh sửa)
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-white px-2 py-0.5 text-[11px] font-semibold text-[var(--sr-text-primary)] sr-tabular">
                              Tour {starCount}★
                            </span>
                            {guideStar !== null && (
                              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border-strong)] bg-[var(--sr-accent-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--sr-accent-ink)] sr-tabular">
                                <UserCheck size={11} aria-hidden="true" />
                                HDV {rev.guide_name ? `${rev.guide_name} ` : ""}{guideStar}★
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setReportingReviewId((cur) => (cur === rev.id ? null : rev.id));
                                setReportReason("");
                              }}
                              title="Báo cáo vi phạm"
                              className="inline-flex items-center gap-1 text-[11px] text-[var(--sr-text-muted)] hover:text-red-700 border-0 bg-transparent cursor-pointer p-0.5"
                            >
                              <Flag size={11} aria-hidden="true" />
                              <span>Báo cáo</span>
                            </button>
                          </div>
                        </div>

                        {allTags.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {allTags.map((tag, idx) => (
                              <span
                                key={`${rev.id}-tag-${idx}`}
                                className="rounded-full bg-white border border-[var(--sr-border)] px-2 py-0.5 text-[10px] text-[var(--sr-text-secondary)]"
                              >
                                {tag}
                              </span>
                            ))}
                          </div>
                        )}

                        <p className="text-xs text-[var(--sr-text-secondary)] leading-relaxed m-0">
                          {rev.comment}
                        </p>

                        {reportingReviewId === rev.id && (
                          <form
                            onSubmit={(e) => handleSubmitReport(e, rev.id)}
                            className="flex flex-wrap items-center gap-2 pt-1"
                          >
                            <input
                              type="text"
                              required
                              minLength={5}
                              value={reportReason}
                              onChange={(e) => setReportReason(e.target.value)}
                              placeholder="Nhập lý do báo cáo đánh giá vi phạm..."
                              className="sr-input text-xs flex-1 min-w-[200px]"
                            />
                            <button type="submit" className="sr-btn sr-btn-secondary sr-btn-sm">
                              Gửi báo cáo
                            </button>
                          </form>
                        )}

                        {rev.vendor_reply && (
                          <div className="mt-1 rounded-lg border border-[var(--sr-border)] bg-white px-3 py-2 text-xs flex flex-col gap-1">
                            <div className="flex items-center justify-between text-[11px] text-[var(--sr-accent-ink)]">
                              <strong>Phản hồi từ {rev.vendor_name || selected.vendor_name || "Đơn vị tổ chức"}</strong>
                              {rev.replied_at && <span className="text-[var(--sr-text-muted)] sr-tabular">{rev.replied_at}</span>}
                            </div>
                            <p className="text-[var(--sr-text-secondary)] m-0">{rev.vendor_reply}</p>
                          </div>
                        )}
                      </article>
                    );
                  })}

                  {filteredTourReviews.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setShowAllReviews((v) => !v)}
                      className="sr-btn sr-btn-secondary sr-btn-sm self-start"
                    >
                      {showAllReviews
                        ? "Thu gọn danh sách đánh giá"
                        : `Xem tất cả ${filteredTourReviews.length} đánh giá`}
                    </button>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Sticky Booking & Voucher Checkout Panel */}
          <aside className="sr-surface flex flex-col gap-4" aria-label="Đặt chỗ và thanh toán">
            <div className="flex flex-col gap-1">
              <div className="flex items-baseline justify-between">
                <span className="text-2xl font-semibold sr-tabular">{money(unitPrice)}</span>
                <span className="text-xs text-[var(--sr-text-muted)]">
                  {tierQuote.crossedTiers ? "trung bình / khách" : "mỗi khách"}
                </span>
              </div>
              {selected.campaign_item_id && tierQuote.hasPriceTiers && tierQuote.currentTier && (
                <div className="rounded-lg border border-[var(--sr-border-strong)] bg-[var(--sr-accent-soft)] px-3 py-2 text-xs text-[var(--sr-accent-ink)] space-y-1">
                  <div className="font-semibold">
                    {tierQuote.currentTier.label}: còn {tierQuote.currentTier.remaining_in_tier} suất giá {money(tierQuote.currentTier.price)}
                  </div>
                  {tierQuote.nextTier && (
                    <div className="text-[11px] opacity-90">
                      Bậc tiếp theo ({tierQuote.nextTier.label}): {money(tierQuote.nextTier.price)} / khách
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2" ref={scheduleDropdownRef}>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--sr-text-muted)]">
                  Chọn chuyến khởi hành
                </span>
                {schedules.length > 1 && (
                  <span className="text-[11px] text-[var(--sr-text-muted)]">
                    Chọn 1 khung giờ
                  </span>
                )}
              </div>
              {schedules.length > 0 ? (
                <div className="relative">
                  <button
                    type="button"
                    aria-haspopup="listbox"
                    aria-expanded={scheduleDropdownOpen}
                    onClick={() => setScheduleDropdownOpen((open) => !open)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border text-left text-xs cursor-pointer transition-colors ${
                      selectedSchedules.length > 0
                        ? "bg-[var(--sr-accent-soft)] border-[var(--sr-accent)] text-[var(--sr-accent)] font-semibold"
                        : "bg-[var(--sr-bg-surface)] border-[var(--sr-border)] text-[var(--sr-text-muted)]"
                    }`}
                  >
                    <span className="truncate">
                      {selectedSchedules.length === 0
                        ? "Chọn chuyến khởi hành..."
                        : selectedSchedules.length === 1
                          ? `${selectedSchedules[0].formatted_date || selectedSchedules[0].departure_date} · ${String(selectedSchedules[0].start_time || "").slice(0, 5)}`
                          : `Đã chọn ${selectedSchedules.length} chuyến (${selectedSchedules
                              .map((s) => `${(s.formatted_date || s.departure_date || "").slice(0, 5)} ${String(s.start_time || "").slice(0, 5)}`)
                              .join(", ")})`}
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {selectedSchedules.length === 1 && (
                        <span className="sr-tabular">Còn {selectedSchedules[0].remaining_slots} chỗ</span>
                      )}
                      <ChevronDown
                        size={14}
                        aria-hidden="true"
                        className={`transition-transform duration-150 ${scheduleDropdownOpen ? "rotate-180" : ""}`}
                      />
                    </span>
                  </button>

                  {scheduleDropdownOpen && (
                    <div
                      role="listbox"
                      aria-multiselectable="false"
                      className="absolute left-0 right-0 top-full mt-1.5 z-30 rounded-xl border border-[var(--sr-border-strong)] bg-[var(--sr-bg-surface)] shadow-lg max-h-60 overflow-y-auto p-1.5 flex flex-col gap-1"
                    >
                      {schedules.map((sch) => {
                        const isActive = selectedSchedules.some((s) => String(s.id) === String(sch.id));
                        return (
                          <button
                            key={sch.id}
                            type="button"
                            role="option"
                            aria-selected={isActive}
                            onClick={() => toggleSchedule(sch)}
                            className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs cursor-pointer transition-colors ${
                              isActive
                                ? "bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] font-semibold"
                                : "text-[var(--sr-text-primary)] hover:bg-[var(--sr-bg-page)]"
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <span
                                className={`inline-flex items-center justify-center w-4 h-4 rounded-full border shrink-0 ${
                                  isActive
                                    ? "bg-[var(--sr-accent)] border-[var(--sr-accent)] text-white"
                                    : "border-[var(--sr-border-strong)] bg-transparent"
                                }`}
                              >
                                {isActive && <Check size={11} aria-hidden="true" />}
                              </span>
                              <span className="truncate">
                                {sch.formatted_date || sch.departure_date} · {String(sch.start_time || "").slice(0, 5)}
                              </span>
                            </span>
                            <span className="sr-tabular shrink-0 text-[11px]">Còn {sch.remaining_slots} chỗ</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="px-3 py-2.5 rounded-lg border border-[var(--sr-border)] text-xs text-[var(--sr-text-muted)]">
                  Chưa có lịch khởi hành còn chỗ từ máy chủ
                </div>
              )}
            </div>

            <div className="flex flex-col gap-2.5">
              {(() => {
                const totalFlashCap =
                  selected?.campaign_item_id && selected?.max_tickets_per_customer
                    ? Math.max(
                        1,
                        Math.min(
                          Number(selected.max_tickets_per_customer),
                          Math.max(1, Number(selected.flash_remaining_slots || selected.max_tickets_per_customer))
                        )
                      )
                    : null;
                const renderSchedules = selectedSchedules.length > 0 ? selectedSchedules : [null];
                const isMulti = selectedSchedules.length > 1;
                return renderSchedules.map((sch) => {
                  const schId = sch?.id;
                  const cnt = schId ? getScheduleCount(schId) : { adults: adultsCount, children: childrenCount };
                  const schGuests = cnt.adults + cnt.children;
                  const schRemaining = Math.max(1, Number(sch?.remaining_slots || 10));
                  const schAdultPrice = Number(
                    selected.campaign_item_id
                      ? tierQuote.currentTier?.price || selected.promo_price || selected.price || 0
                      : sch?.price || selected.price || 0
                  );
                  const schChildPrice = Math.floor(schAdultPrice * 0.7);
                  const canIncrement =
                    schGuests < schRemaining &&
                    (totalFlashCap === null || totalSelectedTickets < totalFlashCap);
                  const maxForThisSchedule =
                    totalFlashCap !== null
                      ? Math.min(schRemaining, schGuests + Math.max(0, totalFlashCap - totalSelectedTickets))
                      : schRemaining;

                  return (
                    <div
                      key={schId || "default"}
                      className="flex flex-col gap-2.5 px-3 py-3 rounded-lg border border-[var(--sr-border)]"
                    >
                      {isMulti && sch && (
                        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--sr-border)]">
                          <span className="text-xs font-semibold text-[var(--sr-accent)]">
                            {sch.formatted_date || sch.departure_date} · {String(sch.start_time || "").slice(0, 5)}
                          </span>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-[var(--sr-text-muted)] sr-tabular">
                              Còn {sch.remaining_slots} chỗ
                            </span>
                            <button
                              type="button"
                              aria-label={`Bỏ chọn chuyến ${sch.formatted_date || sch.departure_date}`}
                              onClick={() => toggleSchedule(sch)}
                              className="p-0.5 rounded text-[var(--sr-text-muted)] hover:text-[var(--sr-urgent-ink)] cursor-pointer"
                            >
                              <X size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-col">
                          <span className="text-xs font-medium">Vé người lớn</span>
                          <span className="text-[11px] text-[var(--sr-text-muted)] sr-tabular">
                            Giá gốc · {money(schAdultPrice)} / vé
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            aria-label="Giảm số vé người lớn"
                            className="sr-btn sr-btn-secondary sr-btn-sm"
                            disabled={cnt.adults <= 1}
                            onClick={() => {
                              if (schId) {
                                updateScheduleCount(schId, "adults", -1, maxForThisSchedule);
                              } else {
                                setPriceChangeConflict(null);
                                setAdultsCount((a) => Math.max(1, a - 1));
                              }
                            }}
                          >
                            <Minus size={13} aria-hidden="true" />
                          </button>
                          <span className="text-sm font-semibold sr-tabular w-4 text-center">{cnt.adults}</span>
                          <button
                            type="button"
                            aria-label="Tăng số vé người lớn"
                            className="sr-btn sr-btn-secondary sr-btn-sm"
                            disabled={!canIncrement}
                            onClick={() => {
                              if (schId) {
                                updateScheduleCount(schId, "adults", 1, maxForThisSchedule);
                              } else {
                                setPriceChangeConflict(null);
                                setAdultsCount((a) => (a + childrenCount < maxForThisSchedule ? a + 1 : a));
                              }
                            }}
                          >
                            <Plus size={13} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {selected?.tour_type === "individual" ? (
                        <div className="border-t border-[var(--sr-border)] pt-2 text-[11px] text-[var(--sr-text-muted)]">
                          Tour cá nhân chỉ áp dụng vé người lớn.
                        </div>
                      ) : (
                        <div className="border-t border-[var(--sr-border)] pt-2.5 flex items-center justify-between gap-2">
                          <div className="flex flex-col">
                            <span className="text-xs font-medium">Vé trẻ em</span>
                            <span className="text-[11px] text-[var(--sr-text-muted)] sr-tabular">
                              70% giá gốc · {money(schChildPrice)} / vé
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              aria-label="Giảm số vé trẻ em"
                              className="sr-btn sr-btn-secondary sr-btn-sm"
                              disabled={cnt.children <= 0}
                              onClick={() => {
                                if (schId) {
                                  updateScheduleCount(schId, "children", -1, maxForThisSchedule);
                                } else {
                                  setPriceChangeConflict(null);
                                  setChildrenCount((c) => Math.max(0, c - 1));
                                }
                              }}
                            >
                              <Minus size={13} aria-hidden="true" />
                            </button>
                            <span className="text-sm font-semibold sr-tabular w-4 text-center">{cnt.children}</span>
                            <button
                              type="button"
                              aria-label="Tăng số vé trẻ em"
                              className="sr-btn sr-btn-secondary sr-btn-sm"
                              disabled={!canIncrement}
                              onClick={() => {
                                if (schId) {
                                  updateScheduleCount(schId, "children", 1, maxForThisSchedule);
                                } else {
                                  setPriceChangeConflict(null);
                                  setChildrenCount((c) => (adultsCount + c < maxForThisSchedule ? c + 1 : c));
                                }
                              }}
                            >
                              <Plus size={13} aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                });
              })()}
              {selected?.campaign_item_id && selected?.max_tickets_per_customer && (
                <span className="text-[11px] text-[var(--sr-text-muted)] px-1">
                  Tối đa {selected.max_tickets_per_customer} vé Flash Sale/khách
                </span>
              )}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[var(--sr-text-muted)]">
                Ưu đãi & Điểm RE-Points
              </span>
              <button
                type="button"
                aria-expanded={voucherPickerOpen}
                onClick={() => setVoucherPickerOpen((o) => !o)}
                className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)] text-xs cursor-pointer transition-colors hover:border-[var(--sr-accent)]"
              >
                <span className="truncate font-medium text-[var(--sr-text-primary)]">
                  {selectedVoucherObj
                    ? `Áp dụng voucher: ${selectedVoucherObj.title || selectedVoucherObj.code}`
                    : "Áp dụng voucher"}
                </span>
                <span className="flex items-center gap-1.5 shrink-0 font-semibold text-[var(--sr-accent)]">
                  {selectedVoucherObj ? (
                    <span>-{money(voucherDiscount)}</span>
                  ) : voucherItems.length > 0 ? (
                    <span>{voucherItems.length} có sẵn</span>
                  ) : null}
                  <ChevronDown
                    size={14}
                    className={`transition-transform ${voucherPickerOpen ? "rotate-180" : ""}`}
                    aria-hidden="true"
                  />
                </span>
              </button>
              {voucherPickerOpen && (
                <div className="flex flex-col gap-1.5 p-2 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] max-h-60 overflow-y-auto">
                  {voucherItems.length === 0 ? (
                    <div className="px-2 py-3 text-center text-[11px] text-[var(--sr-text-muted)]">
                      Bạn chưa có voucher khả dụng. Hãy đổi thưởng bằng RE-Points tại Marketplace.
                    </div>
                  ) : (
                    voucherItems.map(({ v, code, eligible, reason, discountPreview }) => {
                      const isSelected = Boolean(selectedVoucherObj && code === String(selectedVoucherCode));
                      return (
                        <button
                          key={v.id || code}
                          type="button"
                          disabled={!eligible}
                          onClick={() => {
                            setSelectedVoucherCode((prev) => (prev === code ? "" : code));
                            setVoucherPickerOpen(false);
                          }}
                          className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left text-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                            isSelected
                              ? "border-[var(--sr-accent)] bg-[var(--sr-accent-soft)]"
                              : "border-[var(--sr-border)] bg-[var(--sr-bg-page)] hover:border-[var(--sr-accent)] disabled:hover:border-[var(--sr-border)]"
                          }`}
                        >
                          <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-medium text-[var(--sr-text-primary)] truncate">
                                {v.title || v.code}
                              </span>
                              {v.discount_badge && (
                                <span className="shrink-0 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[var(--sr-accent-soft)] text-[var(--sr-accent)]">
                                  {v.discount_badge}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-[var(--sr-text-muted)] truncate">
                              {!eligible
                                ? reason
                                : v.min_order_value && Number(v.min_order_value) > 0
                                  ? `Đơn tối thiểu ${money(v.min_order_value)} · Giảm ${money(discountPreview)}`
                                  : `Giảm ${money(discountPreview)}${v.expires_at ? ` · HSD ${v.expires_at}` : ""}`}
                            </span>
                          </div>
                          <span className="shrink-0 font-semibold text-[var(--sr-accent)]">
                            {isSelected ? "Đang dùng" : "Áp dụng"}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
              <button
                type="button"
                role="switch"
                aria-checked={usePointsDiscount}
                disabled={points < 200}
                onClick={() => setUsePointsDiscount((v) => !v)}
                className="flex items-center justify-between px-3 py-2.5 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)] text-xs cursor-pointer disabled:opacity-50"
              >
                <span>Dùng 200 RE-Points (-40.000 đ)</span>
                <span className="font-semibold text-[var(--sr-accent)]">
                  {usePointsDiscount ? "Đang bật" : "Áp dụng"}
                </span>
              </button>
            </div>

            <div className="flex flex-col gap-2">
              <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
                <span>Họ và tên người đặt</span>
                <input
                  type="text"
                  value={bookingForm.customer_name}
                  onChange={(e) => setBookingForm((f) => ({ ...f, customer_name: e.target.value }))}
                  placeholder="Nguyễn Minh Anh"
                  className="px-3 py-2 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)]"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-[var(--sr-text-muted)]">
                <span>Số điện thoại</span>
                <input
                  type="tel"
                  value={bookingForm.customer_phone}
                  onChange={(e) => setBookingForm((f) => ({ ...f, customer_phone: e.target.value }))}
                  placeholder="0905 xxx xxx"
                  className="px-3 py-2 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-sm text-[var(--sr-text-primary)]"
                />
              </label>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setPaymentMethod("payos")}
                className={`py-2 px-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                  paymentMethod === "payos"
                    ? "bg-[var(--sr-accent-soft)] border-[var(--sr-accent)] text-[var(--sr-accent)] font-semibold"
                    : "border-[var(--sr-border)] text-[var(--sr-text-secondary)]"
                }`}
              >
                PayOS VietQR
              </button>
              <button
                type="button"
                disabled={!vnpayConfig?.available}
                onClick={() => setPaymentMethod("vnpay")}
                title={!vnpayConfig?.available ? "Chưa cấu hình VNPAY Sandbox" : "Thanh toán qua VNPAY Sandbox"}
                className={`py-2 px-1.5 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50 ${
                  paymentMethod === "vnpay"
                    ? "bg-[var(--sr-accent-soft)] border-[var(--sr-accent)] text-[var(--sr-accent)] font-semibold"
                    : "border-[var(--sr-border)] text-[var(--sr-text-secondary)]"
                }`}
              >
                VNPAY
              </button>
              <button
                type="button"
                disabled={!paypalConfig?.available}
                onClick={() => setPaymentMethod("paypal")}
                className={`py-2 px-1.5 rounded-lg border text-xs font-medium cursor-pointer disabled:opacity-50 ${
                  paymentMethod === "paypal"
                    ? "bg-[var(--sr-accent-soft)] border-[var(--sr-accent)] text-[var(--sr-accent)] font-semibold"
                    : "border-[var(--sr-border)] text-[var(--sr-text-secondary)]"
                }`}
              >
                PayPal
              </button>
            </div>

            {livePriceAlert && !priceChangeConflict && (
              <div
                role="status"
                className="rounded-xl border border-[var(--sr-warn)] bg-[var(--sr-warn-soft)] p-3 text-xs text-[var(--sr-warn)] space-y-1"
              >
                <div className="font-semibold">
                  Cảnh báo nhảy bậc giá trực tiếp ({livePriceAlert.tierLabel})
                </div>
                <p className="m-0">
                  Suất ở mức giá cũ ({money(livePriceAlert.oldPrice)}) vừa được đặt hết. Giá hiện tại là{" "}
                  <strong>{money(livePriceAlert.newPrice)}</strong> (còn {livePriceAlert.remainingInTier} suất).
                </p>
              </div>
            )}

            {priceChangeConflict && (
              <div
                role="alert"
                className="rounded-xl border border-[var(--sr-warn)] bg-[var(--sr-warn-soft)] p-3.5 text-xs text-[var(--sr-warn)] space-y-2"
              >
                <div className="font-semibold">Giá Flash Sale vừa thay đổi</div>
                <p className="m-0">{priceChangeConflict.message}</p>
                {Array.isArray(priceChangeConflict.breakdown) && priceChangeConflict.breakdown.length > 0 && (
                  <div className="rounded-lg bg-white/80 p-2 space-y-1 text-[var(--sr-text-primary)]">
                    {priceChangeConflict.breakdown.map((row) => (
                      <div key={row.tier_index} className="flex justify-between sr-tabular">
                        <span>
                          {row.quantity} suất {row.label} ({money(row.unit_price)})
                        </span>
                        <span className="font-semibold">{money(row.subtotal)}</span>
                      </div>
                    ))}
                  </div>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    disabled={submitting}
                    className="sr-btn sr-btn-primary sr-btn-sm"
                    onClick={() => validateAndSubmitBooking(Number(priceChangeConflict.new_total_price))}
                  >
                    Đồng ý đặt với giá mới ({money(priceChangeConflict.new_total_price)})
                  </button>
                  <button
                    type="button"
                    className="sr-btn sr-btn-secondary sr-btn-sm"
                    onClick={() => setPriceChangeConflict(null)}
                  >
                    Hủy
                  </button>
                </div>
              </div>
            )}

            {bookingError && (
              <p className="text-xs text-[var(--sr-urgent-ink)]" role="alert">
                {bookingError}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-3 border-t border-[var(--sr-border)]">
              {selected.campaign_item_id && tierQuote.crossedTiers && (
                <div className="rounded-lg bg-[var(--sr-bg-page)] border border-[var(--sr-border)] p-2.5 text-xs space-y-1">
                  <div className="font-medium text-[var(--sr-text-primary)]">
                    Đơn vượt qua suất còn lại của bậc hiện tại (cộng dồn bậc giá):
                  </div>
                  {tierQuote.breakdown.map((row) => (
                    <div key={row.tier_index} className="flex justify-between text-[var(--sr-text-secondary)] sr-tabular">
                      <span>{row.quantity} suất {row.label} × {money(row.unit_price)}</span>
                      <span>{money(row.subtotal)}</span>
                    </div>
                  ))}
                </div>
              )}
              {!selected.campaign_item_id && totalChildrenCount > 0 && (
                <>
                  <div className="flex justify-between text-xs text-[var(--sr-text-muted)]">
                    <span>Người lớn ({totalAdultsCount} vé)</span>
                    <span className="sr-tabular">{money(adultsSubtotal)}</span>
                  </div>
                  <div className="flex justify-between text-xs text-[var(--sr-text-muted)]">
                    <span>Trẻ em ({totalChildrenCount} vé)</span>
                    <span className="sr-tabular">{money(childrenSubtotal)}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between text-xs text-[var(--sr-text-muted)]">
                <span>
                  Tạm tính ({totalAdultsCount} người lớn{totalChildrenCount > 0 ? `, ${totalChildrenCount} trẻ em` : ""}
                  {selectedSchedules.length > 1 ? ` · ${selectedSchedules.length} chuyến` : ""})
                </span>
                <span className="sr-tabular">{money(subtotal)}</span>
              </div>
              {voucherDiscount > 0 && (
                <div className="flex justify-between text-xs text-[var(--sr-accent)]">
                  <span>Voucher {selectedVoucherCode}</span>
                  <span className="sr-tabular">-{money(voucherDiscount)}</span>
                </div>
              )}
              {pointsDiscount > 0 && (
                <div className="flex justify-between text-xs text-[var(--sr-accent)]">
                  <span>Quy đổi 200 RE-Points</span>
                  <span className="sr-tabular">-{money(pointsDiscount)}</span>
                </div>
              )}
              {["group", "organized"].includes(selected.tour_type) && (
                <div className="rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-2.5 text-xs space-y-2">
                  <label className="flex items-center gap-2 cursor-pointer font-medium text-[var(--sr-text-primary)]">
                    <input
                      type="checkbox"
                      checked={payDeposit}
                      onChange={(e) => setPayDeposit(e.target.checked)}
                    />
                    <span>
                      Đặt cọc trước ({selected.tour_type === "group" ? "30%" : `${depositPercent}%`})
                    </span>
                  </label>
                  {payDeposit && selected.tour_type === "organized" && (
                    <div className="flex items-center gap-2">
                      <span>Mức cọc (30%–50%):</span>
                      <input
                        type="number"
                        min={30}
                        max={50}
                        value={depositPercent}
                        onChange={(e) => setDepositPercent(Math.min(50, Math.max(30, Number(e.target.value) || 30)))}
                        className="w-16 rounded border border-[var(--sr-border)] px-2 py-0.5 text-xs"
                      />
                      <span>%</span>
                    </div>
                  )}
                </div>
              )}

              <label className="flex items-start gap-2 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-2.5 text-xs text-[var(--sr-text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={healthDeclared}
                  onChange={(e) => setHealthDeclared(e.target.checked)}
                  className="mt-0.5"
                />
                <span>
                  Tôi xác nhận tất cả thành viên trong đoàn đủ sức khỏe tham gia trekking (người lớn ký thay trẻ em).
                </span>
              </label>

              <div className="flex items-baseline justify-between pt-2 border-t border-[var(--sr-border)]">
                <span className="text-sm font-semibold">Tổng thanh toán</span>
                <span className="text-xl font-semibold sr-tabular">{money(finalTotal)}</span>
              </div>

              <button
                type="button"
                className="sr-btn sr-btn-primary sr-btn-lg sr-btn-block mt-1"
                disabled={submitting || selectedSchedules.length === 0}
                onClick={() => validateAndSubmitBooking()}
              >
                {submitting ? "Đang xử lý đơn đặt..." : "Xác nhận & Thanh toán"}
              </button>
            </div>
          </aside>
        </div>

        <PayOSPaymentModal
          isOpen={payosOpen}
          paymentData={receipt}
          onClose={() => {
            setPayosOpen(false);
            setReceipt(null);
          }}
          onCancelled={() => {
            setReceipt(null);
            refreshFlashAndTours();
            refreshEcoData?.();
            rewardService.fetchMyVouchers().then((v) => {
              if (Array.isArray(v)) setMyVouchers(v);
            }).catch(() => {});
          }}
          onPaymentSuccess={(paidReceipt) => {
            setReceipt(paidReceipt);
            setPayosOpen(false);
            refreshEcoData?.();
            setView("success");
          }}
        />
        <VendorProfileModal vendor={vendorModalTarget} onClose={() => setVendorModalTarget(null)} />
      </div>
    );
  }

  if (flashOnly) {
    const getDealMetrics = (deal) => {
      const bookedCount = Math.max(
        0,
        Number(deal.campaign_item_id ? deal.flash_sold_quantity : deal.booked_count || 0)
      );
      const maxCap = Math.max(
        1,
        Number(
          deal.campaign_item_id && deal.flash_slot_quantity
            ? deal.flash_slot_quantity
            : deal.max_capacity || 1
        )
      );
      const remaining = Math.max(
        0,
        Number(deal.flash_remaining_slots ?? deal.remaining_slots ?? maxCap - bookedCount)
      );
      const fillPct = Math.min(100, Math.round((bookedCount / maxCap) * 100));
      const isExpired = flashMode === "expired";
      const isSoldOut = remaining <= 0;
      const isLowStock = !isExpired && !isSoldOut && (remaining <= 5 || fillPct >= 75);
      const isReminded = remindedSlots.includes(`${selectedFlashSlot}-${deal.id}`);
      const isDisabled = isExpired || (flashMode !== "remind" && isSoldOut);
      const buttonLabel =
        flashMode === "remind"
          ? isReminded
            ? "Đã nhắc"
            : "Nhắc tôi"
          : isExpired
            ? "Hết giờ"
            : isSoldOut
              ? "Hết suất"
              : "Đặt ngay";
      return {
        bookedCount,
        maxCap,
        remaining,
        fillPct,
        isExpired,
        isSoldOut,
        isLowStock,
        isReminded,
        isDisabled,
        buttonLabel,
      };
    };

    const handleDealAction = (deal) => {
      if (flashMode === "remind") {
        setRemindedSlots((prev) => [...new Set([...prev, `${selectedFlashSlot}-${deal.id}`])]);
        return;
      }
      openBooking(deal, 1);
    };

    return (
      <div className="sr-page">
        {liveFlashToast && (
          <div
            role="status"
            className="fixed bottom-6 right-6 z-50 rounded-2xl border border-[var(--sr-accent)] bg-[var(--sr-text-primary)] px-4 py-3 text-xs font-semibold text-white shadow-xl"
          >
            {liveFlashToast}
          </div>
        )}
        <PageHeader
          title="Flash Sale suất khởi hành"
          subtitle="Giá ưu đãi theo số chỗ trống thực tế từ các đơn vị lữ hành Sơn Trà"
          actions={
            <div className="flex flex-wrap items-center gap-3">
              <div className="sr-tabs" role="tablist" aria-label="Phiên Flash sale">
                {FLASH_SLOTS.slice(0, 3).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    role="tab"
                    aria-selected={selectedFlashSlot === slot}
                    onClick={() => setSelectedFlashSlot(slot)}
                    className={`sr-tab ${selectedFlashSlot === slot ? "is-selected" : ""}`}
                  >
                    Phiên {slot}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <span
                  className={`sr-badge ${
                    flashMode === "book"
                      ? "sr-badge-moss"
                      : flashMode === "remind"
                        ? "sr-badge-warn"
                        : "sr-badge-neutral"
                  }`}
                >
                  {flashMode === "book"
                    ? "Đang diễn ra"
                    : flashMode === "remind"
                      ? "Chưa diễn ra"
                      : "Đã kết thúc"}
                </span>
                <span className="sr-urgent-text text-sm sr-tabular" role="timer" aria-live="off">
                  {slotCountdownLabel}
                </span>
              </div>
            </div>
          }
        />

        {/* Toolbar: Count + Grid/List Layout Switcher */}
        <div className="sr-fs-toolbar">
          <p className="sr-fs-count">
            {loadingList
              ? "Đang tải danh sách suất ưu đãi..."
              : `${visibleTours.length} suất khởi hành trong phiên ${selectedFlashSlot || ""}`}
          </p>
          <div className="sr-fs-view-toggle" role="group" aria-label="Kiểu hiển thị">
            <button
              type="button"
              onClick={() => setFlashLayout("grid")}
              aria-pressed={flashLayout === "grid"}
              className={`sr-fs-view-btn ${flashLayout === "grid" ? "is-active" : ""}`}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              <span>Thẻ</span>
            </button>
            <button
              type="button"
              onClick={() => setFlashLayout("list")}
              aria-pressed={flashLayout === "list"}
              className={`sr-fs-view-btn ${flashLayout === "list" ? "is-active" : ""}`}
            >
              <List size={14} aria-hidden="true" />
              <span>Danh sách</span>
            </button>
          </div>
        </div>

        {/* Flash Sale Cards / List */}
        {loadingList ? (
          <div className={flashLayout === "grid" ? "sr-fs-grid" : "sr-fs-list"} aria-busy="true">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={`fs-skeleton-${idx}`}
                className={flashLayout === "grid" ? "sr-fs-card" : "sr-fs-row-card"}
              >
                <div
                  className={
                    flashLayout === "grid"
                      ? "sr-fs-media animate-pulse bg-stone-200/70"
                      : "sr-fs-row-thumb animate-pulse bg-stone-200/70"
                  }
                />
                <div className="flex flex-1 flex-col gap-2">
                  <div className="h-4 w-3/4 rounded bg-stone-200/70 animate-pulse" />
                  <div className="h-3 w-1/2 rounded bg-stone-200/70 animate-pulse" />
                  <div className="h-2 w-full rounded bg-stone-200/70 animate-pulse mt-1" />
                </div>
              </div>
            ))}
          </div>
        ) : toursError ? (
          <section className="sr-surface p-8 text-center flex flex-col items-center gap-3" role="alert">
            <AlertTriangle size={26} className="text-amber-600" aria-hidden="true" />
            <h2 className="sr-h2">Không thể tải suất Flash Sale</h2>
            <p className="sr-feature-meta m-0">{toursError}</p>
            <button type="button" onClick={loadToursList} className="sr-btn sr-btn-primary sr-btn-sm">
              <RefreshCw size={14} aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </section>
        ) : visibleTours.length === 0 ? (
          <section className="sr-surface p-8 text-center">
            <h2 className="sr-h2">Chưa có suất Flash Sale nào</h2>
            <p className="sr-feature-meta mt-1">Hiện không có tour nào đang mở ưu đãi trong phiên này.</p>
          </section>
        ) : flashLayout === "grid" ? (
          <section className="sr-fs-grid" aria-label="Danh sách suất Flash Sale dạng thẻ">
            {visibleTours.map((deal) => {
              const m = getDealMetrics(deal);
              return (
                <article
                  key={`fs-card-${deal.id}`}
                  className={`sr-fs-card ${m.isExpired || m.isSoldOut ? "is-expired" : ""}`}
                >
                  <div
                    className="sr-fs-media cursor-pointer"
                    onClick={() => chooseTour(deal)}
                  >
                    <img src={deal.cover_image_url} alt={deal.title} />
                    {Number(deal.discount || 0) > 0 && (
                      <span className="sr-fs-badge">-{deal.discount}%</span>
                    )}
                  </div>

                  <div className="sr-fs-body">
                    <h3
                      className="sr-fs-title"
                      onClick={() => chooseTour(deal)}
                      title={deal.title}
                    >
                      {deal.title}
                    </h3>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`sr-fs-type-tag is-${deal.tour_type || "individual"}`}>
                        {deal.tour_type_label}
                      </span>
                    </div>

                    <p className="sr-fs-meta">
                      <span>{deal.distance} km</span>
                      <span>•</span>
                      <span>{deal.difficulty_label || "Trung bình"}</span>
                      {deal.total_reviews > 0 && (
                        <>
                          <span>•</span>
                          <span>★ {deal.avg_rating.toFixed(1)}</span>
                        </>
                      )}
                    </p>

                    <div className="sr-fs-progress-wrap">
                      <div className="sr-fs-progress-head sr-tabular">
                        <span>Đã đặt {m.bookedCount}/{m.maxCap}</span>
                        {m.isLowStock && (
                          <span className="sr-fs-low-stock">Chỉ còn {m.remaining} chỗ</span>
                        )}
                      </div>
                      <div className="sr-fs-progress-track">
                        <div
                          className={`sr-fs-progress-fill ${flashPulse ? "animate-pulse" : ""}`}
                          style={{ width: `${m.fillPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="sr-fs-price-row sr-tabular">
                      <span className={`sr-fs-price-now ${flashPulse ? "animate-pulse" : ""}`}>
                        {money(deal.promo_price)}
                      </span>
                      {Number(deal.price) > Number(deal.promo_price) && (
                        <span className="sr-fs-price-old">{money(deal.price)}</span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={m.isDisabled}
                      onClick={() => handleDealAction(deal)}
                      className={`sr-fs-btn ${flashMode === "remind" ? "is-remind" : ""}`}
                    >
                      {m.buttonLabel}
                    </button>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <section className="sr-fs-list" aria-label="Danh sách suất Flash Sale dạng hàng">
            {visibleTours.map((deal) => {
              const m = getDealMetrics(deal);
              const pillText =
                deal.has_price_tiers && deal.current_tier
                  ? `${deal.current_tier.label}: còn ${deal.current_tier.remaining_in_tier} suất${
                      deal.next_tier ? ` · Bậc kế: ${money(deal.next_tier.price)}` : ""
                    }`
                  : deal.next_departure && deal.next_departure !== "Chưa có lịch"
                    ? `Khởi hành: ${deal.next_departure}`
                    : `${deal.tour_type_label} · Tối đa ${deal.max_capacity} khách`;

              return (
                <article
                  key={`fs-row-${deal.id}`}
                  className={`sr-fs-row-card ${m.isExpired || m.isSoldOut ? "is-expired" : ""}`}
                >
                  <div
                    className="sr-fs-row-thumb cursor-pointer"
                    onClick={() => chooseTour(deal)}
                  >
                    <img src={deal.cover_image_url} alt={deal.title} />
                    {Number(deal.discount || 0) > 0 && (
                      <span className="sr-fs-badge">-{deal.discount}%</span>
                    )}
                  </div>

                  <div className="sr-fs-row-main">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3
                        className="sr-fs-title"
                        onClick={() => chooseTour(deal)}
                        title={deal.title}
                      >
                        {deal.title}
                      </h3>
                      <button
                        type="button"
                        onClick={() => setVendorModalTarget(deal)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[var(--sr-text-secondary)] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                      >
                        <span>{deal.vendor_name}</span>
                        {deal.vendor_verified && (
                          <BadgeCheck size={13} className="text-emerald-600" aria-label="Đã xác minh" />
                        )}
                      </button>
                    </div>

                    <div className="sr-fs-meta">
                      <span className="inline-flex items-center gap-1">
                        <Navigation size={12} aria-hidden="true" />
                        <span>{deal.distance} km</span>
                      </span>
                      <span>•</span>
                      <span className="inline-flex items-center gap-1">
                        <Clock size={12} aria-hidden="true" />
                        <span>{deal.duration_hours} giờ</span>
                      </span>
                      <span>•</span>
                      <span>{deal.difficulty_label || "Trung bình"}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`sr-fs-type-tag is-${deal.tour_type || "individual"}`}>
                        {deal.tour_type_label}
                      </span>
                      <span className="sr-fs-pill">{pillText}</span>
                    </div>

                    <div className="sr-fs-progress-wrap max-w-md">
                      <div className="sr-fs-progress-head sr-tabular">
                        <span>Đã đặt {m.bookedCount}/{m.maxCap}</span>
                        {m.isLowStock && (
                          <span className="sr-fs-low-stock">Chỉ còn {m.remaining} chỗ</span>
                        )}
                      </div>
                      <div className="sr-fs-progress-track">
                        <div
                          className={`sr-fs-progress-fill ${flashPulse ? "animate-pulse" : ""}`}
                          style={{ width: `${m.fillPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="sr-fs-row-aside sr-tabular">
                    <div>
                      <div className={`sr-fs-price-now ${flashPulse ? "animate-pulse" : ""}`}>
                        {money(deal.promo_price)}/người
                      </div>
                      {Number(deal.price) > Number(deal.promo_price) && (
                        <div className="sr-fs-price-old">{money(deal.price)}/người</div>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <span className="text-[11px] text-[var(--sr-text-muted)]">
                        {m.isExpired ? "Đã kết thúc" : slotCountdownLabel}
                      </span>
                      <button
                        type="button"
                        disabled={m.isDisabled}
                        onClick={() => handleDealAction(deal)}
                        className={`sr-fs-row-btn ${flashMode === "remind" ? "is-remind" : ""}`}
                      >
                        {m.buttonLabel}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        )}
        <VendorProfileModal vendor={vendorModalTarget} onClose={() => setVendorModalTarget(null)} />
      </div>
    );
  }

  // Mode: List / Tour Explorer (02 · Khám phá Tour)
  const leadExploreTour = visibleTours[2] || visibleTours[0] || null;
  const secondaryExploreTours = leadExploreTour
    ? visibleTours.filter((t) => t.id !== leadExploreTour.id).slice(0, 2)
    : [];

  return (
    <div className="sr-page">
      <PageHeader
        title="Tuyến trekking tại Sơn Trà"
        subtitle={`${visibleTours.length} hành trình đã xác minh cùng hướng dẫn viên địa phương`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SaasSelect
              label="Phân loại"
              value={tourTypeFilter}
              options={TOUR_TYPE_OPTIONS}
              onChange={setTourTypeFilter}
            />
            <SaasSelect
              label="Độ khó"
              value={filter}
              options={DIFFICULTY_OPTIONS}
              onChange={setFilter}
            />
            <SaasSelect
              label="Sắp xếp"
              value={sortBy}
              options={SORT_OPTIONS}
              onChange={setSortBy}
            />
          </div>
        }
      />

      {/* Asymmetric Photography Showcase */}
      {visibleTours.length > 0 && (
        <section className="sr-photo-showcase" aria-label="Tuyến nổi bật">
          <article
            className="flex flex-col gap-3 cursor-pointer"
            onClick={() => openDetail(leadExploreTour)}
          >
            <img
              src={leadExploreTour.cover_image_url}
              alt={leadExploreTour.title}
              className="sr-photo-lead-img"
            />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="sr-h2">{leadExploreTour.title}</h2>
                <p className="sr-feature-meta">
                  {leadExploreTour.distance} km · {leadExploreTour.duration_hours} giờ · {leadExploreTour.vendor_name} ·{" "}
                  {leadExploreTour.total_reviews > 0
                    ? `★ ${leadExploreTour.avg_rating.toFixed(1)} (${leadExploreTour.total_reviews})`
                    : "Tuyến mới · Đã duyệt BQL"}
                </p>
              </div>
              <div className="text-right shrink-0">
                <div className="font-semibold sr-tabular">{money(leadExploreTour.promo_price)}</div>
                <span className="text-xs font-medium text-[var(--sr-accent)]">Xem chi tiết</span>
              </div>
            </div>
          </article>

          <div className="sr-secondary-list">
            {secondaryExploreTours.map((tour) => (
              <article
                key={`sec-${tour.id}`}
                className="sr-secondary-item"
                onClick={() => openDetail(tour)}
              >
                <img
                  src={tour.cover_image_url}
                  alt={tour.title}
                  className="sr-secondary-thumb"
                />
                <div className="flex flex-col justify-between py-0.5 min-w-0 flex-1">
                  <div>
                    <h3 className="sr-h2 truncate">{tour.title}</h3>
                    <p className="sr-feature-meta">
                      {tour.distance} km · {tour.duration_hours} giờ ·{" "}
                      {tour.total_reviews > 0
                        ? `★ ${tour.avg_rating.toFixed(1)} (${tour.total_reviews})`
                        : "Tuyến mới · Đã duyệt BQL"}{" "}
                      · Còn {tour.remaining_slots} chỗ
                    </p>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold sr-tabular">{money(tour.promo_price)}</span>
                    <span className="text-xs font-medium text-[var(--sr-accent)]">Đặt tuyến</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Vendor-Grouped All-Tours Accordion */}
      <section className="flex flex-col gap-3 pt-5 border-t border-[var(--sr-border)]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="sr-h2 m-0">Tất cả tuyến đang mở đặt chỗ</h2>
          {!loadingTours && !toursError && visibleTours.length > 0 && (
            <span className="text-xs text-[var(--sr-text-muted)]">
              {vendorGroups.length} đơn vị · {visibleTours.length} tuyến · Bấm vào đơn vị để xem các tour
            </span>
          )}
        </div>
        {loadingTours ? (
          <div className="sr-surface" role="status">
            Đang tải danh sách tuyến trekking...
          </div>
        ) : toursError ? (
          <div className="sr-surface flex flex-wrap items-center justify-between gap-3" role="alert">
            <div className="flex items-center gap-2.5 text-sm text-amber-800">
              <AlertTriangle size={18} aria-hidden="true" />
              <span>{toursError}</span>
            </div>
            <button type="button" onClick={loadToursList} className="sr-btn sr-btn-primary sr-btn-sm">
              <RefreshCw size={14} aria-hidden="true" />
              <span>Thử lại</span>
            </button>
          </div>
        ) : visibleTours.length === 0 ? (
          <div className="sr-surface">Không tìm thấy tuyến trekking phù hợp với bộ lọc.</div>
        ) : (
          <div className="flex flex-col gap-3">
            {vendorGroups.map((group) => {
              const isExpanded = expandedVendorKey === group.key;
              return (
                <div
                  key={group.key}
                  className={`rounded-2xl border bg-[var(--sr-surface)] overflow-hidden transition-colors ${
                    isExpanded ? "border-[var(--sr-accent)]" : "border-[var(--sr-border)]"
                  }`}
                >
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedVendorKey((prev) => (prev === group.key ? null : group.key))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        setExpandedVendorKey((prev) => (prev === group.key ? null : group.key));
                      }
                    }}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 hover:bg-[var(--sr-bg-page)] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                      <VendorAvatar
                        logoUrl={group.vendor_logo_url}
                        brandName={group.vendor_name}
                        fallbackText={group.initials}
                        className="w-11 h-11 rounded-xl bg-[var(--sr-accent-soft)] text-[var(--sr-accent)] font-bold text-sm flex items-center justify-center shrink-0 border border-[var(--sr-border)]"
                        imgClassName="w-11 h-11 rounded-xl object-cover border border-[var(--sr-border)] bg-white shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            title="Xem thông tin đơn vị"
                            onClick={(e) => {
                              e.stopPropagation();
                              setVendorModalTarget(group.sampleTour);
                            }}
                            className="text-sm font-semibold text-[var(--sr-text-primary)] hover:text-[var(--sr-accent)] hover:underline truncate bg-transparent border-0 p-0 cursor-pointer text-left"
                          >
                            {group.vendor_name}
                          </button>
                          {group.vendor_verified && (
                            <BadgeCheck
                              size={14}
                              className="text-emerald-600 shrink-0"
                              aria-label="Đã xác minh"
                            />
                          )}
                          <span className="inline-flex items-center rounded-full border border-[var(--sr-border-strong)] bg-[var(--sr-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--sr-accent-ink)]">
                            {group.tours.length} tuyến
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--sr-text-muted)]">
                          {group.vendor_total_reviews > 0 ? (
                            <span className="inline-flex items-center gap-1 font-medium text-[var(--sr-text-secondary)]">
                              <Star size={12} className="text-amber-500 fill-amber-400" aria-hidden="true" />
                              {group.vendor_rating.toFixed(1)} ({group.vendor_total_reviews})
                            </span>
                          ) : (
                            <span>Đối tác đã duyệt</span>
                          )}
                          <span>· Còn {group.totalRemainingSlots} chỗ trống</span>
                          {group.minPrice > 0 && <span>· Từ {money(group.minPrice)}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setVendorModalTarget(group.sampleTour);
                        }}
                        className="sr-btn sr-btn-secondary sr-btn-sm shrink-0"
                      >
                        Hồ sơ đơn vị
                      </button>
                      <span className="sr-hide-mobile text-xs font-medium text-[var(--sr-accent)]">
                        {isExpanded ? "Thu gọn" : `Xem ${group.tours.length} tour`}
                      </span>
                      <span
                        className={`w-7 h-7 rounded-lg border border-[var(--sr-border)] flex items-center justify-center text-[var(--sr-text-secondary)] transition-transform ${
                          isExpanded ? "rotate-180 bg-[var(--sr-accent-soft)]" : ""
                        }`}
                      >
                        <ChevronDown size={15} aria-hidden="true" />
                      </span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="border-t border-[var(--sr-border)] sr-table-wrap rounded-none border-x-0 border-b-0">
                      <table className="sr-table">
                        <caption className="sr-only">
                          Danh sách tuyến trekking của {group.vendor_name}
                        </caption>
                        <thead>
                          <tr>
                            <th scope="col">Tuyến đường</th>
                            <th scope="col">Đánh giá</th>
                            <th scope="col" className="sr-hide-mobile">Độ khó</th>
                            <th scope="col" className="sr-hide-mobile">Cự ly / Thời gian</th>
                            <th scope="col" className="sr-hide-mobile">Trạng thái</th>
                            <th scope="col">Giá / người</th>
                            <th scope="col">Thao tác</th>
                          </tr>
                        </thead>
                        <tbody>
                          {group.tours.map((tour) => (
                            <tr key={tour.id}>
                              <td className="font-medium text-[var(--sr-text-primary)]">
                                <div>{tour.title}</div>
                                <div className="flex flex-wrap items-center gap-1.5 text-xs font-normal text-[var(--sr-text-muted)]">
                                  <span>{tour.tour_type_label}</span>
                                  <span>· Tối đa {tour.max_capacity} khách</span>
                                  <span>· Khởi hành: {tour.next_departure}</span>
                                </div>
                              </td>
                              <td className="sr-tabular text-xs">
                                {tour.total_reviews > 0 ? (
                                  <span className="inline-flex items-center gap-1 font-semibold text-[var(--sr-text-primary)]">
                                    <Star size={13} className="text-amber-500 fill-amber-400" aria-hidden="true" />
                                    <span>{tour.avg_rating.toFixed(1)}</span>
                                    <span className="font-normal text-[var(--sr-text-muted)]">
                                      ({tour.total_reviews})
                                    </span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center rounded-full border border-[var(--sr-border-strong)] bg-[var(--sr-accent-soft)] px-2 py-0.5 text-[11px] font-medium text-[var(--sr-accent-ink)]">
                                    Tuyến mới · Đã duyệt BQL
                                  </span>
                                )}
                              </td>
                              <td className="sr-hide-mobile">{tour.difficulty_label || "Trung bình"}</td>
                              <td className="sr-hide-mobile sr-tabular">
                                {tour.distance} km · {tour.duration_hours} giờ
                              </td>
                              <td className="sr-hide-mobile text-[var(--sr-accent)] font-medium">
                                Còn {tour.remaining_slots} chỗ
                              </td>
                              <td className="font-semibold text-[var(--sr-text-primary)] sr-tabular">
                                {money(tour.promo_price)}
                              </td>
                              <td>
                                <button
                                  type="button"
                                  className="sr-btn sr-btn-secondary sr-btn-sm"
                                  onClick={() => openDetail(tour)}
                                >
                                  Chi tiết
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      <VendorProfileModal vendor={vendorModalTarget} onClose={() => setVendorModalTarget(null)} />
    </div>
  );
}

function CheckpointMapButton({ tour }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [routeMap, setRouteMap] = useState(null);
  const checkpointCount = routeMap?.checkpoints?.length ?? tour?.checkpoints?.length ?? 0;

  useEffect(() => {
    if (!open) return undefined;
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  const showMap = async () => {
    setOpen(true);
    if (routeMap || loading) return;
    setLoading(true);
    setError("");
    try {
      const response = await api.get(`/tours/${tour.id}/route-map/`);
      const data = response.data?.status === "success" ? response.data.data : response.data;
      setRouteMap(data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || "Không thể tải bản đồ tuyến lúc này.");
    } finally {
      setLoading(false);
    }
  };

  const checkpoints = routeMap?.checkpoints || tour?.checkpoints || [];
  const coordinates = routeMap?.coordinates || tour?.route?.coordinates || [];

  return (
    <>
      <button
        type="button"
        className="sr-btn sr-btn-secondary sr-btn-sm"
        onClick={showMap}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <Navigation size={14} aria-hidden="true" />
        <span>{checkpointCount > 0 ? `Bản đồ tuyến (${checkpointCount} trạm)` : "Xem bản đồ tuyến"}</span>
      </button>

      {open &&
        createPortal(
          <div
            className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-[var(--scrim-overlay,rgba(15,23,42,0.5))]"
            role="dialog"
            aria-modal="true"
            aria-labelledby={`route-map-title-${tour.id}`}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setOpen(false);
            }}
          >
            <section className="sr-surface w-full max-w-2xl flex flex-col gap-4 max-h-[88vh] overflow-y-auto shadow-2xl">
              <header className="flex items-center justify-between gap-3">
                <div>
                  <h2 id={`route-map-title-${tour.id}`} className="sr-h2">
                    Bản đồ lộ trình tuyến
                  </h2>
                  <p className="text-xs text-[var(--sr-text-muted)]">{routeMap?.title || tour.title}</p>
                </div>
                <button
                  type="button"
                  aria-label="Đóng bản đồ"
                  className="sr-btn sr-btn-secondary sr-btn-sm"
                  onClick={() => setOpen(false)}
                >
                  <X size={15} aria-hidden="true" />
                </button>
              </header>

              {loading && <div className="text-sm text-[var(--sr-text-muted)]">Đang tải bản đồ...</div>}
              {!loading && error && (
                <div className="text-sm text-[var(--sr-urgent-ink)]" role="alert">
                  {error}
                </div>
              )}
              {!loading && !error && (
                <RouteMapPreview
                  coordinates={coordinates}
                  checkpoints={checkpoints}
                  height="min(50vh, 29rem)"
                  tourTitle={tour.title}
                />
              )}
            </section>
          </div>,
          document.body
        )}
    </>
  );
}
