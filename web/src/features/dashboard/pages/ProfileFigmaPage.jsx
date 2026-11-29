import React, { useEffect, useState } from "react";
import { Award, ChevronRight, Clock3, LogOut, Plus, Settings, Ticket, TrendingUp } from "lucide-react";
import { useOutletContext } from "react-router-dom";
import authService from "../../auth/api/authService";
import ProfileEditModal from "../components/ProfileEditModal";
import MyTrekkingBookingsModal from "../components/MyTrekkingBookingsModal";
import CertificateModal from "../components/CertificateModal";
import rewardService from "../../../services/rewardService";
import { useUserEco } from "../../../context/UserEcoContext";

function calculateAge(dateOfBirth) {
  if (!dateOfBirth) return null;
  const birthDate = new Date(`${dateOfBirth}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return null;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  if (today.getMonth() < birthDate.getMonth() ||
      (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export default function ProfileFigmaPage() {
  const outlet = useOutletContext() || {};
  const { totalKm, totalTrashKg } = useUserEco();
  const [user, setUser] = useState(() => outlet.currentUser || JSON.parse(localStorage.getItem("user_info") || "null"));
  const [editOpen, setEditOpen] = useState(false);
  const [bookingsOpen, setBookingsOpen] = useState(false);
  const [certsOpen, setCertsOpen] = useState(false);
  const [vouchersOpen, setVouchersOpen] = useState(false);
  const [vouchers, setVouchers] = useState([]);
  const [vouchersLoading, setVouchersLoading] = useState(false);
  const [badges, setBadges] = useState([]);

  useEffect(() => {
    authService.getProfile().then((data) => {
      if (!data) return;
      setUser(data);
      outlet.setCurrentUser?.(data);
      if (data.total_eco_points !== undefined) outlet.updateUserPoints?.(data.total_eco_points);
    }).catch(() => {});
    rewardService.fetchMyBadges().then((items) => {
      if (Array.isArray(items)) setBadges(items);
    });
  }, []);

  const name = user?.name || user?.full_name || user?.email?.split("@")[0] || "Phương Thảo";
  const age = calculateAge(user?.date_of_birth);
  const initials = user?.avatarText || name.split(" ").map((part) => part[0]).slice(-2).join("").toUpperCase();
  const points = user?.total_eco_points ?? outlet.userPoints ?? 450;
  const logout = () => { authService.logout(); window.location.href = "/login"; };
  const updated = (next) => { setUser(next); outlet.setCurrentUser?.(next); };
  const openVouchers = async () => {
    setVouchersOpen(true);
    setVouchersLoading(true);
    const data = await rewardService.fetchMyVouchers();
    setVouchers(Array.isArray(data) ? data : []);
    setVouchersLoading(false);
  };

  return <div className="figma-screen figma-profile-screen">
    <main className="figma-screen-content figma-profile-layout">
      <section className="figma-profile-card">
        <div className="figma-profile-avatar">{user?.avatar_url ? <img src={user.avatar_url} alt="" /> : initials}</div>
        <h2>{name}</h2>
        <div className="figma-health-summary" aria-label="Thông tin sức khỏe">
          <p><b>Ngày sinh:</b> {user?.date_of_birth ? new Date(`${user.date_of_birth}T00:00:00`).toLocaleDateString("vi-VN") : "Chưa cập nhật"}{age !== null ? ` (${age} tuổi)` : ""}</p>
          <p><b>Chiều cao:</b> {user?.height_cm ? `${user.height_cm} cm` : "Chưa cập nhật"}</p>
          <p><b>Cân nặng:</b> {user?.weight_kg ? `${user.weight_kg} kg` : "Chưa cập nhật"}</p>
          <p><b>Thể lực:</b> {{ fit: "Khỏe", normal: "Bình thường", low_fitness: "Yếu" }[user?.fitness_level] || "Chưa cập nhật"}</p>
        </div>
        <span>Xanh Enthusiast</span>
        <button type="button" onClick={() => setEditOpen(true)}>Chỉnh sửa hồ sơ</button>
      </section>

      <section className="figma-profile-main">
        <div className="figma-profile-stats">
          <article><b>{totalKm} km</b><span>Chiều dài trekking</span></article>
          <article><b>{totalTrashKg} kg</b><span>Rác nhựa đã thu gom</span></article>
          <article><b>{points}</b><span>RE-Points hiện có</span></article>
        </div>
        <h2>Bộ sưu tập huy hiệu</h2>
        <div className="figma-badges">
          {badges.length > 0 ? badges.slice(0, 6).map((b) => (
            <article key={b.id} title={b.badge_description}>
              <span className={b.unlocked ? "" : "locked"}>
                {b.unlocked ? <Award /> : <Plus />}
              </span>
              <small>{b.unlocked ? b.badge_name : `${b.badge_name} (Chưa mở)`}</small>
            </article>
          )) : (
            <article><span className="locked"><Plus /></span><small>Hoàn thành nhiệm vụ để mở khóa huy hiệu</small></article>
          )}
        </div>
        <nav className="figma-profile-links">
          <button type="button" onClick={() => setBookingsOpen(true)}><Clock3 /><span>Lịch sử chuyến đi</span><ChevronRight /></button>
          <button type="button" onClick={() => setCertsOpen(true)}><Award /><span>Chứng nhận điện tử</span><ChevronRight /></button>
          <button type="button" onClick={openVouchers}><Ticket /><span>Voucher của tôi</span><ChevronRight /></button>
          <button type="button" onClick={() => setEditOpen(true)}><Settings /><span>Cài đặt tài khoản</span><ChevronRight /></button>
          <button type="button" className="logout" onClick={logout}><LogOut /><span>Đăng xuất</span></button>
        </nav>
      </section>
    </main>
    <ProfileEditModal isOpen={editOpen} onClose={() => setEditOpen(false)} currentUser={user} onProfileUpdated={updated} />
    <MyTrekkingBookingsModal isOpen={bookingsOpen} onClose={() => setBookingsOpen(false)} />
    <CertificateModal isOpen={certsOpen} onClose={() => setCertsOpen(false)} />
    {vouchersOpen && <div className="figma-simple-modal" role="dialog" aria-modal="true" aria-labelledby="voucher-dialog-title" onClick={() => setVouchersOpen(false)}>
      <section onClick={(event) => event.stopPropagation()}>
        <header><h2 id="voucher-dialog-title">Voucher của tôi</h2><button type="button" aria-label="Đóng" onClick={() => setVouchersOpen(false)}>×</button></header>
        {vouchersLoading ? <p>Đang tải voucher...</p> : vouchers.length ? <div className="figma-owned-vouchers">{vouchers.map((voucher) => <article key={voucher.id}><span>{voucher.discount_badge || "Voucher"}</span><div><h3>{voucher.title}</h3><p>Mã: <b>{voucher.code}</b> · {voucher.status === "unused" ? "Chưa sử dụng" : voucher.status}</p>{voucher.expires_at && <small>Hạn dùng: {voucher.expires_at}</small>}</div></article>)}</div> : <p>Bạn chưa có voucher nào. Hãy đổi thưởng bằng RE-Points tại Marketplace.</p>}
      </section>
    </div>}
  </div>;
}
