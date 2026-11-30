import { supabase } from "../lib/supabase";

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
const BACKEND_ORIGIN = API_BASE.replace(/\/api\/v\d+\/?$/i, "").replace(/\/$/, "");

export function resolveMediaUrl(url) {
  if (!url || typeof url !== "string") return "";
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^(https?:|data:|blob:)/i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("/")) return `${BACKEND_ORIGIN}${trimmed}`;
  return trimmed;
}

export function validateImageFile(file) {
  if (!file) return "Chưa chọn tệp ảnh.";
  if (!String(file.type || "").startsWith("image/")) {
    return "Vui lòng chọn tệp ảnh hợp lệ (JPG, PNG, WebP).";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "Ảnh không được vượt quá 8 MB.";
  }
  return null;
}

/**
 * Thử tải ảnh lên Supabase Storage. Trả về public URL nếu thành công,
 * hoặc null nếu chưa cấu hình bucket để caller fallback sang backend upload.
 */
export async function uploadImageToSupabase(file, folder = "community") {
  if (!supabase || !file) return null;
  const buckets = ["community-images", "public", "uploads"];
  const ext = (file.name?.split(".").pop() || "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;

  for (const bucket of buckets) {
    try {
      const { error } = await supabase.storage.from(bucket).upload(path, file, {
        cacheControl: "3600",
        upsert: false,
      });
      if (!error) {
        const { data } = supabase.storage.from(bucket).getPublicUrl(path);
        if (data?.publicUrl) return data.publicUrl;
      }
    } catch {
      // Thử bucket tiếp theo hoặc fallback về backend
    }
  }
  return null;
}
