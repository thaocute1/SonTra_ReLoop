import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Award,
  BadgeCheck,
  Building2,
  Languages,
  Leaf,
  Mail,
  Paperclip,
  Phone,
  Pin,
  Search,
  Send,
  ShieldAlert,
  Star,
  UserCheck,
  X,
} from "lucide-react";
import { api } from "../../../lib/axios";
import { useUserEco } from "../../../context/UserEcoContext";
import { resolveMediaUrl } from "../../../utils/imageUpload";

const normalizeDateParam = (raw) => {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  const dmy = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return trimmed;
};

const formatTripDate = (trip, detail = null) => {
  const formatted =
    detail?.date_formatted ||
    trip?.date_formatted ||
    trip?.scheduled_date_formatted;
  if (formatted) return formatted;
  const raw = trip?.scheduled_date || "";
  const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return ymd ? `${ymd[3]}/${ymd[2]}/${ymd[1]}` : raw;
};

const formatTripCode = (trip) => {
  if (!trip?.tour_id) return "";
  const tourPart = String(trip.tour_id).padStart(2, "0");
  const raw = trip?.scheduled_date || "";
  const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const datePart = ymd ? `${ymd[3]}${ymd[2]}` : "";
  return datePart ? `#ST${tourPart}-${datePart}` : `#ST${tourPart}`;
};

const formatTripRoomTitle = (trip, detail = null) => {
  if (!trip) return "Phòng chat chuyến đi";
  const dateLabel = formatTripDate(trip, detail);
  return dateLabel ? `${trip.tour_title} · ${dateLabel}` : trip.tour_title;
};

const FITNESS_LABELS = {
  beginner: "Mới bắt đầu",
  easy: "Cơ bản",
  moderate: "Trung bình",
  intermediate: "Khá tốt",
  advanced: "Nâng cao",
  experienced: "Có kinh nghiệm",
  athlete: "Thể lực cao",
};

const getInitials = (name, fallback = "ST") =>
  (name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || fallback;

function VendorLogoAvatar({ logoUrl, brandName, sizeClass = "w-12 h-12", iconSize = 20 }) {
  const [imgFailed, setImgFailed] = useState(false);
  const resolved = resolveMediaUrl(logoUrl);

  useEffect(() => {
    setImgFailed(false);
  }, [resolved]);

  if (resolved && !imgFailed) {
    return (
      <img
        src={resolved}
        alt={brandName}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-full object-cover border border-[var(--sr-border)] shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-full bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)] font-bold text-sm flex items-center justify-center shrink-0`}
    >
      <Building2 size={iconSize} aria-hidden="true" />
    </div>
  );
}

function VendorProfileCard({ vendor, fallbackName, fallbackPhone }) {
  const brandName = vendor?.brand_name || fallbackName || "Đơn vị tổ chức";
  const phone = vendor?.phone || fallbackPhone || "Đang cập nhật";
  const rating = Number(vendor?.avg_rating || 0);
  const totalReviews = Number(vendor?.total_reviews || 0);

  return (
    <div className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] p-4 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        <VendorLogoAvatar logoUrl={vendor?.logo_url} brandName={brandName} sizeClass="w-12 h-12" iconSize={20} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <strong className="text-sm text-[var(--sr-text-primary)] truncate">{brandName}</strong>
            {vendor?.is_verified && (
              <BadgeCheck size={14} className="text-[var(--sr-accent)] shrink-0" aria-label="Đơn vị đã xác minh" />
            )}
          </div>
          <p className="text-[11px] font-medium text-[var(--sr-accent-ink)] m-0">
            Đơn vị tạo tour · Tổ chức trải nghiệm
          </p>
          {vendor?.owner_name && (
            <p className="text-[11px] text-[var(--sr-text-muted)] m-0 truncate">
              Đại diện: {vendor.owner_name}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-secondary)]">
          <Star
            size={11}
            className={rating > 0 ? "text-amber-500 fill-amber-400" : "text-stone-400"}
            aria-hidden="true"
          />
          <span>
            {rating > 0
              ? `${rating.toFixed(1)} / 5.0${totalReviews ? ` (${totalReviews} đánh giá)` : ""}`
              : "Chưa có đánh giá"}
          </span>
        </span>
        {Number(vendor?.total_tours || 0) > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-secondary)] sr-tabular">
            {vendor.total_tours} tour hoạt động
          </span>
        )}
        {vendor?.joined_at && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-muted)] sr-tabular">
            Tham gia: {vendor.joined_at}
          </span>
        )}
        {vendor?.business_license_code && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-secondary)] font-mono">
            GPKD: {vendor.business_license_code}
          </span>
        )}
      </div>

      <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--sr-border)] text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[var(--sr-text-muted)]">
            <Phone size={12} aria-hidden="true" />
            <span>Hotline</span>
          </span>
          {phone && phone !== "Đang cập nhật" ? (
            <a
              href={`tel:${phone.replace(/\s+/g, "")}`}
              className="font-semibold text-[var(--sr-accent)] hover:underline sr-tabular"
            >
              {phone}
            </a>
          ) : (
            <span className="text-[var(--sr-text-muted)]">Đang cập nhật</span>
          )}
        </div>
        {vendor?.email && (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--sr-text-muted)] shrink-0">
              <Mail size={12} aria-hidden="true" />
              <span>Email</span>
            </span>
            <a
              href={`mailto:${vendor.email}`}
              className="text-[var(--sr-text-secondary)] hover:underline truncate"
            >
              {vendor.email}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}

function MemberProfileCard({ member }) {
  const name = member?.name || "Thành viên";
  const fitnessText = member?.fitness_level
    ? FITNESS_LABELS[String(member.fitness_level).toLowerCase()] || member.fitness_level
    : null;
  const ecoPoints = Number(member?.total_eco_points || 0);

  return (
    <div className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] p-4 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        {member?.avatar_url ? (
          <img
            src={member.avatar_url}
            alt={name}
            className="w-12 h-12 rounded-full object-cover border border-[var(--sr-border)] shrink-0"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)] font-bold text-sm flex items-center justify-center shrink-0">
            {getInitials(name, "DK")}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <strong className="text-sm text-[var(--sr-text-primary)] block truncate">{name}</strong>
          <p className="text-[11px] font-medium text-[var(--sr-accent-ink)] m-0">
            {member?.role_label || "Du Khách"}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {ecoPoints > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-secondary)] sr-tabular">
            <Leaf size={11} className="text-[var(--sr-accent)]" aria-hidden="true" />
            <span>{ecoPoints.toLocaleString("vi-VN")} RE-Points</span>
          </span>
        )}
        {fitnessText && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-secondary)]">
            Thể lực: {fitnessText}
          </span>
        )}
        {member?.joined_at && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-muted)] sr-tabular">
            Tham gia: {member.joined_at}
          </span>
        )}
      </div>

      {(member?.guests_count || member?.checkin_status) && (
        <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--sr-border)] text-xs">
          {member?.guests_count && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--sr-text-muted)]">Số lượng khách</span>
              <span className="font-semibold text-[var(--sr-text-primary)] sr-tabular">
                {member.guests_count} khách
              </span>
            </div>
          )}
          {member?.checkin_status && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-[var(--sr-text-muted)]">Trạng thái vé</span>
              <span className="font-medium text-[var(--sr-accent-ink)]">{member.checkin_status}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function GuideProfileCard({ guide, fallbackName, fallbackPhone }) {
  const name = guide?.name || fallbackName || "Đang phân công HDV";
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("") || "HD";
  const phone = guide?.phone || fallbackPhone || "Đang cập nhật";
  const languages = Array.isArray(guide?.languages) ? guide.languages : [];
  const hasAssigned = Boolean(guide?.is_assigned_guide);
  const expYears = Number(guide?.experience_years || 0);
  const rating = Number(guide?.avg_rating || 0);

  return (
    <div className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] p-3.5 flex flex-col gap-3">
      <div className="flex items-center gap-3">
        {guide?.avatar_url ? (
          <img
            src={guide.avatar_url}
            alt={name}
            className="w-11 h-11 rounded-full object-cover border border-[var(--sr-border)] shrink-0"
          />
        ) : (
          <div className="w-11 h-11 rounded-full bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)] font-bold text-sm flex items-center justify-center shrink-0">
            {initials}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <strong className="text-sm text-[var(--sr-text-primary)] truncate">{name}</strong>
            {hasAssigned && (
              <BadgeCheck size={14} className="text-[var(--sr-accent)] shrink-0" aria-label="HDV đã xác minh" />
            )}
          </div>
          <p className="text-[11px] font-medium text-[var(--sr-accent-ink)] m-0">
            {guide?.role_label || (hasAssigned ? "Hướng Dẫn Viên Phụ Trách" : "Điều Hành Đơn Vị")}
          </p>
          {guide?.brand && (
            <p className="text-[11px] text-[var(--sr-text-muted)] m-0 truncate">{guide.brand}</p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 text-[11px]">
        {hasAssigned && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-secondary)]">
            <Star
              size={11}
              className={rating > 0 ? "text-amber-500 fill-amber-400" : "text-stone-400"}
              aria-hidden="true"
            />
            <span>
              {rating > 0
                ? `${rating.toFixed(1)} / 5.0${guide?.total_reviews ? ` (${guide.total_reviews})` : ""}`
                : "HDV mới"}
            </span>
          </span>
        )}
        {expYears > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-secondary)] sr-tabular">
            <Award size={11} className="text-[var(--sr-accent)]" aria-hidden="true" />
            <span>{expYears} năm KN</span>
          </span>
        )}
        {guide?.license_number && (
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--sr-border)] bg-[var(--sr-bg-page)] px-2 py-0.5 text-[var(--sr-text-secondary)] font-mono">
            Thẻ: {guide.license_number}
          </span>
        )}
      </div>

      {Array.isArray(guide?.top_tags) && guide.top_tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {guide.top_tags.map((item) => (
            <span
              key={item.tag}
              className="rounded-full border border-[var(--sr-border-strong)] bg-[var(--sr-accent-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--sr-accent-ink)]"
            >
              {item.tag} ({item.count})
            </span>
          ))}
        </div>
      )}

      {languages.length > 0 && (
        <div className="flex items-start gap-2 text-xs text-[var(--sr-text-secondary)]">
          <Languages size={13} className="text-[var(--sr-accent)] mt-0.5 shrink-0" aria-hidden="true" />
          <span>Ngôn ngữ: {languages.join(", ")}</span>
        </div>
      )}

      <div className="flex flex-col gap-1.5 pt-2 border-t border-[var(--sr-border)] text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[var(--sr-text-muted)]">
            <Phone size={12} aria-hidden="true" />
            <span>Điện thoại</span>
          </span>
          {phone && phone !== "Đang cập nhật" ? (
            <a
              href={`tel:${phone.replace(/\s+/g, "")}`}
              className="font-semibold text-[var(--sr-accent)] hover:underline sr-tabular"
            >
              {phone}
            </a>
          ) : (
            <span className="text-[var(--sr-text-muted)]">Đang cập nhật</span>
          )}
        </div>
        {guide?.email && (
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[var(--sr-text-muted)] shrink-0">
              <Mail size={12} aria-hidden="true" />
              <span>Email</span>
            </span>
            <a
              href={`mailto:${guide.email}`}
              className="text-[var(--sr-text-secondary)] hover:underline truncate"
            >
              {guide.email}
            </a>
          </div>
        )}
      </div>

      {!hasAssigned && (
        <p className="text-[11px] text-[var(--sr-text-muted)] m-0 leading-relaxed">
          Đơn vị tổ chức chưa gắn hướng dẫn viên riêng cho ngày này — bạn đang kết nối trực tiếp với điều hành viên phụ trách tuyến.
        </p>
      )}
    </div>
  );
}

export const UserTripChatPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const targetTourId = searchParams.get("tour_id");
  const targetDate = normalizeDateParam(searchParams.get("date"));

  const { user } = useUserEco();
  const currentUserId = user?.id || null;
  const currentUserName = user?.name || user?.email?.split("@")[0] || "Du khách";

  const [trips, setTrips] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState(null);
  const [messages, setMessages] = useState([]);
  const [tripDetail, setTripDetail] = useState(null);
  const [loadingTrips, setLoadingTrips] = useState(true);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [inputMessage, setInputMessage] = useState("");
  const [guideModalOpen, setGuideModalOpen] = useState(false);
  const [profileModal, setProfileModal] = useState(null);
  const messagesContainerRef = useRef(null);

  const openVendorProfile = () => {
    if (!selectedTrip) return;
    setProfileModal({
      type: "vendor",
      title: "Thông tin đơn vị tổ chức",
      vendor: tripDetail?.vendor || {
        brand_name: tripDetail?.vendor_name || "Đơn vị tổ chức",
        phone: tripDetail?.vendor_phone,
      },
    });
  };

  const openBqlProfile = () => {
    if (!tripDetail?.bql) return;
    setProfileModal({
      type: "bql",
      title: tripDetail.bql.role_label || "Trực Ban Kiểm Lâm",
      bql: tripDetail.bql,
    });
  };

  const openCustomerProfile = (member) => {
    if (!member) return;
    setProfileModal({
      type: "user",
      title: "Thông tin thành viên",
      member,
    });
  };

  const openSenderProfile = (msg) => {
    if (!msg) return;
    if (msg.sender_role === "bql") {
      openBqlProfile();
      return;
    }
    if (
      msg.sender_role === "vendor" ||
      (tripDetail?.vendor?.user_id &&
        msg.sender_id &&
        tripDetail.vendor.user_id === msg.sender_id &&
        tripDetail?.guide?.user_id !== msg.sender_id)
    ) {
      openVendorProfile();
      return;
    }
    if (msg.sender_role === "guide") {
      if (
        tripDetail?.vendor &&
        msg.sender_id &&
        tripDetail.vendor.user_id === msg.sender_id &&
        !tripDetail?.guide?.is_assigned_guide
      ) {
        openVendorProfile();
      } else {
        setGuideModalOpen(true);
      }
      return;
    }
    const matchedCustomer = Array.isArray(tripDetail?.customers)
      ? tripDetail.customers.find(
          (c) => c.customer_id && msg.sender_id && c.customer_id === msg.sender_id
        )
      : null;
    openCustomerProfile(
      matchedCustomer || {
        name: msg.sender_name || "Thành viên",
        avatar_url: msg.sender_avatar_url,
        role_label: msg.sender_role_label || "Du Khách",
      }
    );
  };

  const scrollToBottom = () => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  };

  const fetchUserTrips = async (isInitial = false) => {
    if (isInitial) setLoadingTrips(true);
    try {
      const res = await api.get("/tours/inbox/trips/", {
        params: { customer_id: currentUserId, email: user?.email },
      });
      if (res.data && res.data.status === "success") {
        const list = res.data.data || [];
        setTrips(list);
        if (list.length > 0) {
          if (targetTourId) {
            const matched = list.find(
              (t) =>
                String(t.tour_id) === String(targetTourId) &&
                (!targetDate || t.scheduled_date === targetDate)
            );
            if (matched) {
              setSelectedTrip(matched);
              return;
            }
          }
          if (!selectedTrip || isInitial) {
            setSelectedTrip(list[0]);
          }
        }
      }
    } catch {
      // Keep UI usable when offline
    } finally {
      if (isInitial) setLoadingTrips(false);
    }
  };

  const fetchMessages = async (trip, showSpinner = false) => {
    if (!trip) return;
    if (showSpinner) setLoadingMessages(true);
    try {
      const res = await api.get("/tours/inbox/messages/", {
        params: { tour_id: trip.tour_id, date: trip.scheduled_date },
      });
      if (res.data && res.data.status === "success") {
        setMessages(res.data.data.messages || []);
        setTripDetail(res.data.data.trip || null);
      }
    } catch {
      // Ignore polling error
    } finally {
      if (showSpinner) setLoadingMessages(false);
    }
  };

  useEffect(() => {
    fetchUserTrips(true);
  }, [currentUserId]);

  useEffect(() => {
    if (selectedTrip) fetchMessages(selectedTrip, true);
  }, [selectedTrip]);

  useEffect(() => {
    if (!selectedTrip) return undefined;
    const interval = window.setInterval(() => fetchMessages(selectedTrip, false), 5000);
    return () => window.clearInterval(interval);
  }, [selectedTrip]);

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSendMessage = async (event) => {
    if (event) event.preventDefault();
    if (!inputMessage.trim() || !selectedTrip || sending) return;

    const textToSend = inputMessage.trim();
    setSendError("");
    setInputMessage("");
    setSending(true);

    const optimisticMsg = {
      id: Date.now(),
      sender_id: currentUserId || 9999,
      sender_name: currentUserName,
      sender_role_label: "Du khách",
      content: textToSend,
      time_formatted: new Date().toLocaleTimeString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      is_me: true,
    };
    setMessages((prev) => [...prev, optimisticMsg]);

    try {
      const res = await api.post("/tours/inbox/messages/", {
        tour_id: selectedTrip.tour_id,
        scheduled_date: selectedTrip.scheduled_date,
        content: textToSend,
        message_type: "text",
        sender_id: currentUserId,
      });
      if (res.data && res.data.status === "success") {
        fetchMessages(selectedTrip, false);
        fetchUserTrips(false);
      } else {
        setMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
        setInputMessage(textToSend);
        setSendError(res.data?.message || "Không thể gửi tin nhắn. Vui lòng thử lại.");
      }
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticMsg.id));
      setInputMessage(textToSend);
      setSendError(err?.response?.data?.message || "Gửi tin nhắn thất bại. Vui lòng kiểm tra kết nối và thử lại.");
    } finally {
      setSending(false);
    }
  };

  const filteredTrips = trips.filter((t) => {
    const keyword = searchTerm.trim().toLowerCase();
    if (!keyword) return true;
    return [
      t.tour_title,
      formatTripDate(t),
      t.scheduled_date,
      formatTripCode(t),
    ].some((field) => (field || "").toLowerCase().includes(keyword));
  });

  const selectedTripCode = selectedTrip ? formatTripCode(selectedTrip) : "";
  const selectedMemberCount = selectedTrip
    ? Number(tripDetail?.total_members ?? selectedTrip?.participants_count ?? selectedTrip?.total_guests ?? 0)
    : 0;
  const selectedGuideName = selectedTrip
    ? tripDetail?.guide?.name || selectedTrip?.guide_name || ""
    : "";

  return (
    <div className="sr-chat-shell">
      {/* Left Rail: Channels & Booked Trips */}
      <aside className="sr-chat-rail flex flex-col gap-5" aria-label="Danh sách phòng chat">
        <div className="flex items-center gap-2 px-2.5 h-9 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] text-[var(--sr-text-muted)]">
          <Search size={13} aria-hidden="true" />
          <input
            type="text"
            aria-label="Tìm kênh hoặc chuyến đi"
            placeholder="Tìm kênh, chuyến đi"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-transparent border-0 text-xs text-[var(--sr-text-primary)] outline-none"
          />
        </div>

        <div className="flex flex-col gap-1">
          <span className="px-2 text-xs font-medium text-[var(--sr-text-muted)]">
            Phòng chat chuyến đi
          </span>
          {loadingTrips ? (
            <span className="px-2 py-2 text-xs text-[var(--sr-text-muted)]">Đang tải...</span>
          ) : filteredTrips.length === 0 ? (
            <div className="px-2 py-2 flex flex-col gap-2">
              <span className="text-xs text-[var(--sr-text-muted)]">
                Bạn chưa tham gia phòng chat chuyến đi nào.
              </span>
              <button
                type="button"
                className="sr-btn sr-btn-secondary sr-btn-sm"
                onClick={() => navigate("/dashboard/trekking")}
              >
                Đặt chuyến ngay
              </button>
            </div>
          ) : (
            filteredTrips.map((trip) => {
              const isSelected =
                selectedTrip?.tour_id === trip.tour_id &&
                selectedTrip?.scheduled_date === trip.scheduled_date;
              const tripCode = formatTripCode(trip);
              const memberCount = Number(trip.participants_count ?? trip.total_guests ?? 0);
              return (
                <button
                  key={`${trip.tour_id}-${trip.scheduled_date}`}
                  type="button"
                  onClick={() => setSelectedTrip(trip)}
                  className={`flex flex-col items-start gap-0.5 px-2.5 py-2 rounded-lg border-0 text-left cursor-pointer ${
                    isSelected
                      ? "bg-[var(--sr-bg-subtle)] text-[var(--sr-text-primary)] font-semibold"
                      : "bg-transparent text-[var(--sr-text-secondary)] hover:bg-[var(--sr-bg-hover)]"
                  }`}
                >
                  <span className="text-xs truncate w-full">{formatTripRoomTitle(trip)}</span>
                  <span className="text-[var(--text-xs)] text-[var(--sr-text-muted)] sr-tabular truncate w-full">
                    {[tripCode, memberCount > 0 ? `${memberCount} thành viên` : ""]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Center Column: Conversation Stream */}
      <section className="sr-chat-stream-wrap" aria-label="Luồng hội thoại">
        <header className="px-6 h-14 flex items-center justify-between border-b border-[var(--sr-border)]">
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-[var(--sr-text-primary)] m-0 truncate">
              {selectedTrip
                ? formatTripRoomTitle(selectedTrip, tripDetail)
                : "Phòng chat chuyến đi"}
            </h1>
            <p className="text-xs text-[var(--sr-text-muted)] m-0 truncate sr-tabular">
              {selectedTrip
                ? [
                    selectedTripCode,
                    selectedMemberCount > 0 ? `${selectedMemberCount} thành viên` : "",
                    selectedGuideName
                      ? `HDV: ${selectedGuideName}`
                      : "Kênh trao đổi cùng hướng dẫn viên",
                  ]
                    .filter(Boolean)
                    .join(" · ")
                : "Chọn một chuyến đi bên trái để xem tin nhắn đoàn"}
            </p>
          </div>
          {selectedTrip && (
            <div className="flex items-center gap-2 shrink-0">
              {(tripDetail?.vendor || tripDetail?.vendor_name) && (
                <button
                  type="button"
                  className="sr-btn sr-btn-secondary sr-btn-sm"
                  onClick={openVendorProfile}
                >
                  <Building2 size={14} aria-hidden="true" />
                  <span className="hidden sm:inline">Đơn vị tổ chức</span>
                </button>
              )}
              <button
                type="button"
                className="sr-btn sr-btn-secondary sr-btn-sm"
                onClick={() => setGuideModalOpen(true)}
              >
                <UserCheck size={14} aria-hidden="true" />
                <span>Thông tin HDV</span>
              </button>
              <button
                type="button"
                className="sr-btn sr-btn-ghost sr-btn-sm"
                onClick={() => navigate(`/dashboard/trekking/${selectedTrip.tour_id}`)}
              >
                Xem tuyến
              </button>
            </div>
          )}
        </header>

        <div ref={messagesContainerRef} className="sr-chat-messages">
          <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-[var(--sr-bg-page)] text-xs text-[var(--sr-text-secondary)]">
            <Pin size={14} className="text-[var(--sr-accent)] shrink-0" aria-hidden="true" />
            <span>
              Vui lòng có mặt tại điểm tập kết trước giờ khởi hành 15 phút và mang theo giày bám tốt.
            </span>
          </div>

          {loadingMessages ? (
            <div className="text-xs text-[var(--sr-text-muted)]">Đang tải tin nhắn...</div>
          ) : messages.length === 0 ? (
            <div className="text-sm text-[var(--sr-text-muted)] py-8 text-center">
              Chưa có tin nhắn nào trong phòng chat này. Hãy gửi lời chào tới đoàn và hướng dẫn viên.
            </div>
          ) : (
            messages.map((msg) => (
              <div key={msg.id} className="flex gap-3 items-start">
                <button
                  type="button"
                  onClick={() => openSenderProfile(msg)}
                  aria-label={`Xem thông tin ${msg.sender_name || "thành viên"}`}
                  className="w-8 h-8 rounded-full bg-[var(--sr-bg-subtle)] text-[var(--sr-accent)] text-xs font-semibold flex items-center justify-center shrink-0 border-0 p-0 cursor-pointer overflow-hidden hover:ring-2 hover:ring-[var(--sr-accent)]/40"
                >
                  {msg.sender_avatar_url ? (
                    <img
                      src={msg.sender_avatar_url}
                      alt={msg.sender_name || "Thành viên"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(msg.sender_name, "ST")
                  )}
                </button>
                <div className="flex flex-col gap-1 min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <button
                      type="button"
                      onClick={() => openSenderProfile(msg)}
                      className="text-xs font-semibold text-[var(--sr-text-primary)] bg-transparent border-0 p-0 cursor-pointer hover:text-[var(--sr-accent)] hover:underline text-left"
                    >
                      {msg.sender_name || "Thành viên"}
                    </button>
                    {msg.sender_role_label && msg.sender_role !== "customer" && (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[var(--sr-accent-soft)] text-[var(--sr-accent-ink)]">
                        {msg.sender_role_label}
                      </span>
                    )}
                    <span className="text-[var(--text-xs)] text-[var(--sr-text-muted)] sr-tabular">
                      {msg.time_formatted || ""}
                    </span>
                  </div>
                  <p className="text-sm text-[var(--sr-text-secondary)] m-0 leading-relaxed">
                    {msg.content}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>

        {sendError && (
          <div role="alert" className="px-4 py-2 text-xs text-[var(--sr-urgent-ink)] bg-[var(--sr-urgent-soft)] border-t border-[var(--sr-border)]">
            {sendError}
          </div>
        )}
        <form className="sr-chat-composer" onSubmit={handleSendMessage}>
          <div className="flex items-center gap-2 flex-1 h-10 px-3 rounded-lg border border-[var(--sr-border)] bg-[var(--sr-bg-page)]">
            <input
              type="text"
              aria-label="Nhập tin nhắn"
              placeholder={
                selectedTrip
                  ? `Nhắn tin tới đoàn ${formatTripRoomTitle(selectedTrip, tripDetail)}`
                  : "Chọn chuyến đi để bắt đầu trò chuyện"
              }
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              disabled={!selectedTrip || sending}
              className="w-full bg-transparent border-0 text-sm text-[var(--sr-text-primary)] outline-none"
            />
            <Paperclip size={15} className="text-[var(--sr-text-muted)] shrink-0" aria-hidden="true" />
          </div>
          <button
            type="submit"
            className="sr-btn sr-btn-primary"
            disabled={!selectedTrip || !inputMessage.trim() || sending}
          >
            <Send size={14} aria-hidden="true" />
            <span>Gửi</span>
          </button>
        </form>
      </section>

      {/* Right Column: Trip & Guide Summary */}
      <aside className="sr-chat-info-rail hidden lg:flex flex-col gap-5" aria-label="Thông tin đoàn">
        <div>
          <h2 className="text-xs font-semibold text-[var(--sr-text-primary)] m-0 mb-2">
            Thông tin chuyến đi
          </h2>
          {selectedTrip ? (
            <div className="flex flex-col gap-1 pb-4 border-b border-[var(--sr-border)]">
              <div className="text-sm font-semibold text-[var(--sr-text-primary)]">
                {selectedTrip.tour_title}
              </div>
              {tripDetail?.vendor_name && (
                <div className="text-xs text-[var(--sr-text-secondary)]">
                  Đơn vị:{" "}
                  <button
                    type="button"
                    onClick={openVendorProfile}
                    className="font-semibold text-[var(--sr-accent-ink)] bg-transparent border-0 p-0 cursor-pointer hover:underline text-left"
                  >
                    {tripDetail.vendor_name}
                  </button>
                </div>
              )}
              {tripDetail?.tour_type_label && (
                <div className="text-xs text-[var(--sr-text-muted)]">
                  Phân loại: {tripDetail.tour_type_label}
                  {tripDetail?.difficulty_label ? ` · ${tripDetail.difficulty_label}` : ""}
                </div>
              )}
              {tripDetail?.meeting_point && (
                <div className="text-xs text-[var(--sr-text-muted)]">
                  Điểm tập trung: {tripDetail.meeting_point}
                </div>
              )}
              <div className="text-xs text-[var(--sr-text-secondary)] sr-tabular">
                Khởi hành: {tripDetail?.date_formatted || selectedTrip.date_formatted || selectedTrip.scheduled_date}
                {tripDetail?.time_slot ? ` (${tripDetail.time_slot})` : ""}
              </div>
              {tripDetail?.total_members && (
                <div className="text-xs text-[var(--sr-text-muted)] sr-tabular">
                  Thành viên phòng chat: {tripDetail.total_members} người
                  {tripDetail?.total_guests ? ` (${tripDetail.total_guests} khách)` : ""}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-[var(--sr-text-muted)] m-0">
              Chọn một phòng chat để xem lịch trình và thông tin hướng dẫn viên.
            </p>
          )}
        </div>

        {selectedTrip && Array.isArray(tripDetail?.customers) && tripDetail.customers.length > 0 && (
          <div className="flex flex-col gap-2 pb-3 border-b border-[var(--sr-border)]">
            <h2 className="text-xs font-semibold text-[var(--sr-text-primary)] m-0">
              Thành viên tham gia ({tripDetail.customers.length})
            </h2>
            <ul className="m-0 list-none p-0 flex flex-col gap-1.5 max-h-48 overflow-y-auto pr-1">
              {tripDetail.customers.map((member) => (
                <li
                  key={member.id}
                  className="flex items-center justify-between text-xs text-[var(--sr-text-secondary)]"
                >
                  <button
                    type="button"
                    onClick={() => openCustomerProfile(member)}
                    className="truncate bg-transparent border-0 p-0 text-left text-xs text-[var(--sr-text-secondary)] hover:text-[var(--sr-accent)] hover:underline cursor-pointer"
                  >
                    {member.name}
                  </button>
                  <span className="text-[11px] text-[var(--sr-text-muted)] sr-tabular shrink-0 ml-2">
                    {member.guests_count || 1} khách
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {selectedTrip && (tripDetail?.vendor || tripDetail?.vendor_name) && (
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold text-[var(--sr-text-primary)] m-0">
              Đơn vị tạo tour
            </h2>
            <button
              type="button"
              onClick={openVendorProfile}
              className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] p-3 flex items-center gap-3 text-left cursor-pointer hover:border-[var(--sr-accent)]/50 transition-colors"
            >
              <VendorLogoAvatar
                logoUrl={tripDetail?.vendor?.logo_url}
                brandName={tripDetail?.vendor?.brand_name || tripDetail?.vendor_name || "Đơn vị tổ chức"}
                sizeClass="w-10 h-10"
                iconSize={18}
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <strong className="text-xs font-semibold text-[var(--sr-text-primary)] truncate">
                    {tripDetail?.vendor?.brand_name || tripDetail?.vendor_name || "Đơn vị tổ chức"}
                  </strong>
                  {tripDetail?.vendor?.is_verified && (
                    <BadgeCheck size={13} className="text-[var(--sr-accent)] shrink-0" aria-label="Đơn vị đã xác minh" />
                  )}
                </div>
                <div className="flex items-center gap-2 text-[11px] text-[var(--sr-text-muted)] mt-0.5">
                  {Number(tripDetail?.vendor?.avg_rating || 0) > 0 && (
                    <span className="inline-flex items-center gap-0.5 sr-tabular">
                      <Star size={10} className="text-amber-500 fill-amber-400" aria-hidden="true" />
                      {Number(tripDetail.vendor.avg_rating).toFixed(1)}
                    </span>
                  )}
                  <span className="text-[var(--sr-accent-ink)] font-medium">Xem hồ sơ ›</span>
                </div>
              </div>
            </button>
          </div>
        )}

        {selectedTrip && (
          <div className="flex flex-col gap-2">
            <h2 className="text-xs font-semibold text-[var(--sr-text-primary)] m-0">
              Hướng dẫn viên phụ trách
            </h2>
            <GuideProfileCard
              guide={tripDetail?.guide}
              fallbackName={selectedTrip.guide_name}
              fallbackPhone={selectedTrip.guide_phone}
            />
          </div>
        )}

        {selectedTrip && tripDetail?.bql && (
          <button
            type="button"
            onClick={openBqlProfile}
            className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] p-3 flex flex-col gap-1 text-xs text-left cursor-pointer hover:border-[var(--sr-accent)]/50 transition-colors"
          >
            <div className="flex items-center gap-1.5 font-semibold text-[var(--sr-text-primary)]">
              <ShieldAlert size={13} className="text-[var(--sr-accent)]" aria-hidden="true" />
              <span>{tripDetail.bql.role_label || "Trực Ban Kiểm Lâm"}</span>
            </div>
            <span className="text-[var(--sr-text-secondary)]">{tripDetail.bql.name}</span>
            {tripDetail.bql.sos_hotline && (
              <span className="text-[11px] text-[var(--sr-text-muted)] sr-tabular">
                SOS: {tripDetail.bql.sos_hotline}
              </span>
            )}
          </button>
        )}
      </aside>

      {/* Modal xem chi tiết HDV (hỗ trợ cả mobile / tablet khi cột phải bị ẩn) */}
      {guideModalOpen && selectedTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="guide-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setGuideModalOpen(false);
          }}
        >
          <div className="sr-surface w-full max-w-md flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 id="guide-modal-title" className="sr-h2 m-0">
                  Thông tin hướng dẫn viên
                </h2>
                <p className="text-xs text-[var(--sr-text-muted)] m-0">
                  {selectedTrip.tour_title} · {tripDetail?.date_formatted || selectedTrip.scheduled_date}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng thông tin hướng dẫn viên"
                className="sr-btn sr-btn-secondary sr-btn-sm"
                onClick={() => setGuideModalOpen(false)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            <GuideProfileCard
              guide={tripDetail?.guide}
              fallbackName={selectedTrip.guide_name}
              fallbackPhone={selectedTrip.guide_phone}
            />

            {tripDetail?.bql && (
              <div className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-page)] p-3 flex flex-col gap-1 text-xs">
                <strong className="text-[var(--sr-text-primary)]">
                  {tripDetail.bql.role_label || "Trực Ban Kiểm Lâm"}
                </strong>
                <span className="text-[var(--sr-text-secondary)]">{tripDetail.bql.name}</span>
                {tripDetail.bql.sos_hotline && (
                  <span className="text-[var(--sr-text-muted)] sr-tabular">
                    Hotline SOS: {tripDetail.bql.sos_hotline}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal xem thông tin Vendor / Thành viên / BQL khi bấm vào tên */}
      {profileModal && selectedTrip && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setProfileModal(null);
          }}
        >
          <div className="sr-surface w-full max-w-md flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 id="profile-modal-title" className="sr-h2 m-0">
                  {profileModal.title}
                </h2>
                <p className="text-xs text-[var(--sr-text-muted)] m-0">
                  {selectedTrip.tour_title} · {tripDetail?.date_formatted || selectedTrip.scheduled_date}
                </p>
              </div>
              <button
                type="button"
                aria-label="Đóng thông tin"
                className="sr-btn sr-btn-secondary sr-btn-sm"
                onClick={() => setProfileModal(null)}
              >
                <X size={15} aria-hidden="true" />
              </button>
            </div>

            {profileModal.type === "vendor" && (
              <VendorProfileCard
                vendor={profileModal.vendor}
                fallbackName={tripDetail?.vendor_name}
                fallbackPhone={tripDetail?.vendor_phone}
              />
            )}

            {profileModal.type === "user" && (
              <MemberProfileCard member={profileModal.member} />
            )}

            {profileModal.type === "bql" && profileModal.bql && (
              <div className="rounded-xl border border-[var(--sr-border)] bg-[var(--sr-bg-surface)] p-4 flex flex-col gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <ShieldAlert size={18} className="text-[var(--sr-accent)] shrink-0" aria-hidden="true" />
                  <div>
                    <strong className="text-sm text-[var(--sr-text-primary)] block">
                      {profileModal.bql.name}
                    </strong>
                    <span className="text-[11px] font-medium text-[var(--sr-accent-ink)]">
                      {profileModal.bql.role_label || "Trực Ban Kiểm Lâm"}
                    </span>
                  </div>
                </div>
                {profileModal.bql.hotline && (
                  <div className="flex items-center justify-between pt-2 border-t border-[var(--sr-border)]">
                    <span className="text-[var(--sr-text-muted)]">Hotline trực ban</span>
                    <span className="font-semibold text-[var(--sr-text-primary)] sr-tabular">
                      {profileModal.bql.hotline}
                    </span>
                  </div>
                )}
                {profileModal.bql.sos_hotline && (
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--sr-text-muted)]">Hotline SOS</span>
                    <span className="font-semibold text-[var(--sr-urgent-ink)] sr-tabular">
                      {profileModal.bql.sos_hotline}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserTripChatPage;
