import { useState, useEffect, useCallback, useRef } from "react";
import {
  Heart,
  MessageCircle,
  Send,
  Trash2,
  Pencil,
  X,
  Check,
  AlertCircle,
  Users,
  Loader2,
  Search,
  Image as ImageIcon,
  ImageOff,
  MoreVertical,
  Flag,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../api/client";

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

async function fetchPosts(params) {
  const { data } = await api.get("/posts", { params });
  if (!Array.isArray(data?.posts) || !Number.isInteger(data.total) || data.total < 0) {
    throw new Error("Unexpected community feed response");
  }
  return data;
}

function formatRelativeTime(dateStr) {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = Math.floor((now - date) / 1000);
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

function validateImageUrl(rawValue) {
  const trimmed = (rawValue || "").trim();
  if (!trimmed) {
    return { valid: true, normalized: null, error: null };
  }
  if (trimmed.length > 500) {
    return {
      valid: false,
      normalized: null,
      error: "Image URL must be 500 characters or fewer.",
    };
  }
  if (/\s/.test(trimmed)) {
    return {
      valid: false,
      normalized: null,
      error: "Image URL must not contain spaces.",
    };
  }
  try {
    const parsed = new URL(trimmed);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname) {
      return {
        valid: false,
        normalized: null,
        error: "Image URL must start with http:// or https://.",
      };
    }
    return { valid: true, normalized: trimmed, error: null };
  } catch {
    return {
      valid: false,
      normalized: null,
      error: "Enter a valid http:// or https:// image URL.",
    };
  }
}

function AvatarOrInitials({ user, size = "md" }) {
  const sizes = { sm: "w-7 h-7 text-xs", md: "w-10 h-10 text-sm", lg: "w-12 h-12 text-base" };
  const cls = sizes[size] ?? sizes.md;
  const [failedAvatarUrl, setFailedAvatarUrl] = useState(null);

  if (user?.profile_image && failedAvatarUrl !== user.profile_image) {
    return (
      <img
        src={user.profile_image}
        alt={user.full_name}
        onError={() => setFailedAvatarUrl(user.profile_image)}
        className={`${cls} rounded-full object-cover ring-2 ring-slate-100 shrink-0`}
      />
    );
  }
  return (
    <div
      className={`${cls} rounded-full bg-slate-200 flex items-center justify-center font-semibold text-slate-600 ring-2 ring-slate-100 shrink-0`}
    >
      {getInitials(user?.full_name)}
    </div>
  );
}

function PostImage({ src, alt = "Post attachment" }) {
  const [failedSrc, setFailedSrc] = useState(null);

  if (!src) return null;

  if (failedSrc === src) {
    return (
      <div
        data-testid="post-image-fallback"
        className="flex items-center gap-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-500"
      >
        <ImageOff size={16} className="shrink-0 text-slate-400" />
        <div className="min-w-0">
          <p className="font-medium text-slate-600">Image unavailable</p>
          <p className="truncate text-[11px] text-slate-400">{src}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
      <img
        src={src}
        alt={alt}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className="max-h-96 w-full object-cover"
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Toast
// ---------------------------------------------------------------------------

function Toast({ message, type = "success", onClose }) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [onClose]);

  const colors =
    type === "error"
      ? "bg-red-50 border-red-200 text-red-800"
      : "bg-green-50 border-green-200 text-green-800";

  return (
    <div
      className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl border shadow-md text-sm font-medium ${colors}`}
    >
      {type === "error" ? <AlertCircle size={16} /> : <Check size={16} />}
      <span>{message}</span>
      <button onClick={onClose} className="ml-1 opacity-60 hover:opacity-100" aria-label="Dismiss toast">
        <X size={14} />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Post Composer (P3-10, FR-COMM-1)
// ---------------------------------------------------------------------------

function PostComposer({ currentUser, onPostCreated }) {
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [showImageInput, setShowImageInput] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const MAX = 2000;

  const urlCheck = validateImageUrl(imageUrl);
  const remaining = MAX - content.length;
  const isOverLimit = remaining < 0;

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed) return;
    if (!urlCheck.valid) {
      setError(urlCheck.error);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const payload = { content: trimmed };
      if (urlCheck.normalized) {
        payload.image_url = urlCheck.normalized;
      }
      const res = await api.post("/posts", payload);
      setContent("");
      setImageUrl("");
      setShowImageInput(false);
      onPostCreated(res.data);
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Failed to create post");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4">
      <div className="flex gap-3">
        <AvatarOrInitials user={currentUser} size="md" />
        <form onSubmit={handleSubmit} className="flex-1 space-y-3">
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Share something with your campus..."
            rows={3}
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:bg-white transition"
          />

          {showImageInput && (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <ImageIcon
                    size={15}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                  />
                  <input
                    type="url"
                    value={imageUrl}
                    onChange={(e) => {
                      setImageUrl(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="Optional image URL (https://...)"
                    aria-label="Post image URL"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:bg-white transition"
                  />
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                      aria-label="Clear image URL"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              </div>
              {imageUrl.trim() && !urlCheck.valid && (
                <p className="text-xs text-red-600 flex items-center gap-1">
                  <AlertCircle size={12} /> {urlCheck.error}
                </p>
              )}
              {urlCheck.valid && urlCheck.normalized && (
                <PostImage src={urlCheck.normalized} alt="New post image preview" />
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  if (showImageInput) {
                    setImageUrl("");
                    setShowImageInput(false);
                  } else {
                    setShowImageInput(true);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                  showImageInput
                    ? "bg-slate-100 text-slate-800"
                    : "text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                }`}
              >
                <ImageIcon size={14} />
                <span>{showImageInput ? "Remove image" : "Add image URL"}</span>
              </button>
              <span
                className={`text-xs font-medium ${
                  isOverLimit ? "text-red-500" : remaining < 100 ? "text-amber-500" : "text-slate-400"
                }`}
              >
                {remaining.toLocaleString()} left
              </span>
            </div>
            <button
              type="submit"
              disabled={submitting || !content.trim() || isOverLimit || !urlCheck.valid}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-1.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
            >
              {submitting ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Send size={14} />
              )}
              Post
            </button>
          </div>
          {error && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <AlertCircle size={12} /> {error}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Comment Item (P3-12)
// ---------------------------------------------------------------------------

function CommentItem({ comment, currentUserId, onDelete, onError }) {
  const isOwn = comment.author.id === currentUserId;
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (!window.confirm("Delete this comment?")) return;
    setDeleting(true);
    try {
      await api.delete(`/posts/comments/${comment.id}`);
      onDelete(comment.id);
    } catch {
      onError?.("Failed to delete comment");
      setDeleting(false);
    }
  }

  return (
    <div className="flex gap-2 group">
      <AvatarOrInitials user={comment.author} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              {comment.author.full_name}
            </span>
            <span className="text-[10px] text-slate-400 shrink-0">
              {formatRelativeTime(comment.created_at)}
            </span>
          </div>
          <p className="text-sm text-slate-700 mt-0.5 break-words">{comment.content}</p>
        </div>
      </div>
      {isOwn && (
        <button
          onClick={handleDelete}
          disabled={deleting}
          className="self-center opacity-0 group-hover:opacity-100 focus:opacity-100 p-1 text-slate-400 hover:text-red-500 transition"
          title="Delete comment"
          aria-label="Delete comment"
        >
          {deleting ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Comment Section (P3-12)
// ---------------------------------------------------------------------------

function CommentSection({ postId, commentCount, currentUser, onError }) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [total, setTotal] = useState(commentCount);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [newComment, setNewComment] = useState("");
  const [error, setError] = useState(null);
  const inputRef = useRef(null);

  const loadComments = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.get(`/posts/${postId}/comments`);
      setComments(res.data.comments);
      setTotal(res.data.total);
    } catch {
      setError("Failed to load comments");
    } finally {
      setLoading(false);
    }
  }, [postId]);

  function handleToggle() {
    if (!open) {
      setOpen(true);
      loadComments();
    } else {
      setOpen(false);
    }
  }

  async function handleAddComment(e) {
    e.preventDefault();
    const trimmed = newComment.trim();
    if (!trimmed) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await api.post(`/posts/${postId}/comments`, { content: trimmed });
      setComments((prev) => [...prev, res.data]);
      setTotal((t) => t + 1);
      setNewComment("");
    } catch (err) {
      setError(err.response?.data?.detail || "Failed to add comment");
    } finally {
      setSubmitting(false);
    }
  }

  function handleDeleteComment(commentId) {
    setComments((prev) => prev.filter((c) => c.id !== commentId));
    setTotal((t) => t - 1);
  }

  return (
    <div>
      <button
        onClick={handleToggle}
        className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-700 font-medium transition"
      >
        <MessageCircle size={15} />
        <span>
          {total} {total === 1 ? "comment" : "comments"}
        </span>
      </button>

      {open && (
        <div className="mt-3 space-y-3 border-t border-slate-100 pt-3">
          {loading ? (
            <div className="space-y-2">
              {[1, 2].map((i) => (
                <div key={i} className="flex gap-2 animate-pulse">
                  <div className="w-7 h-7 rounded-full bg-slate-200 shrink-0" />
                  <div className="flex-1 h-12 rounded-xl bg-slate-100" />
                </div>
              ))}
            </div>
          ) : error ? (
            <p className="text-xs text-red-500">{error}</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-slate-400 italic">No comments yet. Be the first!</p>
          ) : (
            <div className="space-y-2">
              {comments.map((c) => (
                <CommentItem
                  key={c.id}
                  comment={c}
                  currentUserId={currentUser.id}
                  onDelete={handleDeleteComment}
                  onError={onError}
                />
              ))}
            </div>
          )}

          <form onSubmit={handleAddComment} className="flex gap-2 mt-2">
            <AvatarOrInitials user={currentUser} size="sm" />
            <div className="flex-1 flex gap-2">
              <input
                ref={inputRef}
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add a comment..."
                maxLength={500}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:bg-white transition"
              />
              <button
                type="submit"
                disabled={submitting || !newComment.trim()}
                aria-label="Send comment"
                className="rounded-xl bg-slate-950 px-3 py-1.5 text-white hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed transition"
              >
                {submitting ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Send size={14} />
                )}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Report Modal & Delete Confirm Dialog (Community Post Actions)
// ---------------------------------------------------------------------------

const REPORT_REASONS = [
  { value: "spam", label: "Spam", desc: "Commercial advertising, repetitive or nonsensical content" },
  { value: "harassment", label: "Harassment or bullying", desc: "Targeting, insulting, or intimidating individuals" },
  { value: "inappropriate", label: "Inappropriate content", desc: "Sexually suggestive, violent, or graphic material" },
  { value: "hate_speech", label: "Hate speech", desc: "Attacking protected characteristics or identity groups" },
  { value: "misinformation", label: "Misinformation", desc: "False campus information, fabricated notices or rumors" },
  { value: "other", label: "Other", desc: "Issue not covered above" },
];

function ReportModal({ post, isOpen, onClose, onSuccess }) {
  const [reason, setReason] = useState("spam");
  const [details, setDetails] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen) return null;

  async function handleSubmit(e) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await api.post("/reports", {
        post_id: post.id,
        reason,
        details: details.trim() || undefined,
      });
      onSuccess?.();
      onClose();
    } catch (err) {
      const msg = err.response?.data?.detail || "Failed to submit report. Please try again.";
      setError(msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2 text-red-600 font-bold text-base" id="report-modal-title">
            <Flag size={18} />
            <span>Report Post</span>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
            aria-label="Close dialog"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <p className="text-xs text-slate-500">
            Reports are reviewed anonymously by campus administrators. Choose the reason that best describes the issue.
          </p>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 p-3 text-xs text-red-700 border border-red-200">
              <AlertCircle size={15} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Reason for reporting
            </label>
            <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
              {REPORT_REASONS.map((r) => (
                <label
                  key={r.value}
                  className={`flex items-start gap-2.5 p-2 rounded-xl border text-xs cursor-pointer transition ${
                    reason === r.value
                      ? "border-red-400 bg-red-50/50 text-slate-900"
                      : "border-slate-200 hover:bg-slate-50 text-slate-700"
                  }`}
                >
                  <input
                    type="radio"
                    name="report_reason"
                    value={r.value}
                    checked={reason === r.value}
                    onChange={(e) => setReason(e.target.value)}
                    className="mt-0.5 text-red-600 focus:ring-red-500"
                  />
                  <div>
                    <span className="font-semibold block">{r.label}</span>
                    <span className="text-[11px] text-slate-400">{r.desc}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="report-details" className="block text-xs font-semibold text-slate-700 mb-1">
              Additional details <span className="text-slate-400 font-normal">(optional)</span>
            </label>
            <textarea
              id="report-details"
              value={details}
              onChange={(e) => setDetails(e.target.value)}
              placeholder="Provide any additional context for administrators..."
              maxLength={500}
              rows={3}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-slate-400 transition"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50 transition"
            >
              {submitting ? (
                <>
                  <Loader2 size={13} className="animate-spin" /> Submitting...
                </>
              ) : (
                <>
                  <Flag size={13} /> Submit Report
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function DeleteConfirmDialog({ isOpen, onClose, onConfirm, deleting }) {
  if (!isOpen) return null;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="delete-dialog-title"
      aria-describedby="delete-dialog-desc"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-100 text-red-600">
            <Trash2 size={20} />
          </div>
          <div>
            <h3 id="delete-dialog-title" className="text-sm font-bold text-slate-900">
              Delete Post?
            </h3>
            <p id="delete-dialog-desc" className="text-xs text-slate-500 mt-0.5">
              This action cannot be undone. Your post and its comments will be permanently removed.
            </p>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50 transition"
          >
            {deleting ? (
              <>
                <Loader2 size={13} className="animate-spin" /> Deleting...
              </>
            ) : (
              "Delete"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Post Card (P3-11, P3-13)
// ---------------------------------------------------------------------------

function PostCard({ post, currentUser, onDelete, onUpdate, onToast }) {
  const isOwn = post.author.id === currentUser.id;
  const isAdmin = currentUser.role === "admin";
  const [liked, setLiked] = useState(post.is_liked);
  const [likeCount, setLikeCount] = useState(post.like_count);
  const [liking, setLiking] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(post.content);
  const [editImageUrl, setEditImageUrl] = useState(post.image_url || "");
  const [editError, setEditError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Actions menu, report dialog & delete confirm
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [hasReported, setHasReported] = useState(post.is_reported || false);
  const menuRef = useRef(null);

  // Close three-dot menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    function handleClickOutside(e) {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [menuOpen]);

  const editUrlCheck = validateImageUrl(editImageUrl);

  async function handleLike() {
    if (liking) return;
    const prevLiked = liked;
    const prevCount = likeCount;
    setLiked(!liked);
    setLikeCount(liked ? likeCount - 1 : likeCount + 1);
    setLiking(true);
    try {
      const res = await api.post(`/posts/${post.id}/like`);
      setLiked(res.data.liked);
      setLikeCount(res.data.like_count);
    } catch {
      setLiked(prevLiked);
      setLikeCount(prevCount);
      onToast?.("Failed to update like", "error");
    } finally {
      setLiking(false);
    }
  }

  async function handleSaveEdit() {
    const trimmed = editContent.trim();
    if (!trimmed) return;
    if (!editUrlCheck.valid) {
      setEditError(editUrlCheck.error);
      return;
    }
    const currentImageUrl = post.image_url || null;
    if (trimmed === post.content && editUrlCheck.normalized === currentImageUrl) {
      setEditing(false);
      return;
    }

    setSaving(true);
    setEditError(null);
    try {
      const res = await api.patch(`/posts/${post.id}`, {
        content: trimmed,
        image_url: editUrlCheck.normalized,
      });
      onUpdate(res.data);
      setEditing(false);
      onToast?.("Post updated");
    } catch (err) {
      const detail = err.response?.data?.detail;
      setEditError(typeof detail === "string" ? detail : "Failed to save post");
    } finally {
      setSaving(false);
    }
  }

  async function confirmDelete() {
    setDeleting(true);
    try {
      await api.delete(`/posts/${post.id}`);
      onDelete(post.id);
      setDeleteModalOpen(false);
    } catch {
      onToast?.("Failed to delete post", "error");
      setDeleting(false);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex gap-3 items-start">
          <AvatarOrInitials user={post.author} size="md" />
          <div>
            <p className="text-sm font-semibold text-slate-800 leading-tight">
              {post.author.full_name}
            </p>
            <p className="text-xs text-slate-400">
              @{post.author.username}
              {post.author.course && ` · ${post.author.course}`}
            </p>
            <p className="text-xs text-slate-400 mt-0.5">
              {formatRelativeTime(post.created_at)}
              {post.updated_at !== post.created_at && (
                <span className="italic ml-1">(edited)</span>
              )}
            </p>
          </div>
        </div>

        {/* Post Actions Menu & Direct Shortcuts */}
        {!editing && (
          <div className="flex items-center gap-1 shrink-0 relative" ref={menuRef}>
            {/* Direct Edit / Delete buttons for post owner */}
            {isOwn && (
              <>
                <button
                  onClick={() => {
                    setEditContent(post.content);
                    setEditImageUrl(post.image_url || "");
                    setEditError(null);
                    setEditing(true);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                  title="Edit post"
                  aria-label="Edit post"
                >
                  <Pencil size={14} />
                </button>
                <button
                  onClick={() => setDeleteModalOpen(true)}
                  disabled={deleting}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition"
                  title="Delete post"
                  aria-label="Delete post"
                >
                  {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                </button>
              </>
            )}

            {/* Admin Delete shortcut if not own post */}
            {!isOwn && isAdmin && (
              <button
                onClick={() => setDeleteModalOpen(true)}
                disabled={deleting}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-50 transition"
                title="Admin: Delete post"
                aria-label="Delete post"
              >
                {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              </button>
            )}

            {/* Three-dot menu button */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              title="Post options"
              aria-label="Post options"
              aria-haspopup="true"
              aria-expanded={menuOpen}
            >
              <MoreVertical size={15} />
            </button>

            {/* Dropdown popup */}
            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 top-full mt-1 w-44 rounded-xl border border-slate-200 bg-white shadow-xl py-1 z-30 animate-in fade-in zoom-in-95 duration-100"
              >
                {/* Report post (only for peer posts) */}
                {!isOwn && (
                  <button
                    role="menuitem"
                    disabled={hasReported}
                    onClick={() => {
                      setMenuOpen(false);
                      if (!hasReported) setReportModalOpen(true);
                    }}
                    className={`w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-left transition ${
                      hasReported
                        ? "text-slate-400 cursor-not-allowed bg-slate-50"
                        : "text-slate-700 hover:bg-red-50 hover:text-red-600"
                    }`}
                  >
                    <Flag size={14} className={hasReported ? "text-slate-400" : "text-red-500"} />
                    <span>{hasReported ? "Already reported" : "Report post"}</span>
                  </button>
                )}

                {/* Edit own post */}
                {isOwn && (
                  <button
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setEditContent(post.content);
                      setEditImageUrl(post.image_url || "");
                      setEditError(null);
                      setEditing(true);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition text-left"
                  >
                    <Pencil size={14} className="text-slate-500" />
                    <span>Edit post</span>
                  </button>
                )}

                {/* Delete option (own post or admin) */}
                {(isOwn || isAdmin) && (
                  <button
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      setDeleteModalOpen(true);
                    }}
                    className="w-full flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 transition text-left"
                  >
                    <Trash2 size={14} className="text-red-500" />
                    <span>{isOwn ? "Delete post" : "Admin: Delete post"}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete confirmation dialog */}
      <DeleteConfirmDialog
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={confirmDelete}
        deleting={deleting}
      />

      {/* Report dialog */}
      <ReportModal
        post={post}
        isOpen={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        onSuccess={() => {
          setHasReported(true);
          onToast?.("Thank you. Post has been reported for administrator review.");
        }}
      />

      {/* Content / Edit mode */}
      {editing ? (
        <div className="space-y-2.5">
          <textarea
            value={editContent}
            onChange={(e) => setEditContent(e.target.value)}
            rows={4}
            maxLength={2000}
            className="w-full resize-none rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:bg-white transition"
          />
          <div className="relative">
            <ImageIcon
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="url"
              value={editImageUrl}
              onChange={(e) => {
                setEditImageUrl(e.target.value);
                if (editError) setEditError(null);
              }}
              placeholder="Optional image URL (https://...)"
              aria-label="Edit post image URL"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-8 py-1.5 text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:bg-white transition"
            />
            {editImageUrl && (
              <button
                type="button"
                onClick={() => setEditImageUrl("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Clear edited image URL"
              >
                <X size={14} />
              </button>
            )}
          </div>
          {(editError || (editImageUrl.trim() && !editUrlCheck.valid)) && (
            <p className="text-xs text-red-600 flex items-center gap-1">
              <AlertCircle size={12} /> {editError || editUrlCheck.error}
            </p>
          )}
          <div className="flex gap-2 justify-end">
            <button
              onClick={() => setEditing(false)}
              className="inline-flex items-center gap-1 px-3 py-1 text-xs rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 transition"
            >
              <X size={12} /> Cancel
            </button>
            <button
              onClick={handleSaveEdit}
              disabled={saving || !editContent.trim() || !editUrlCheck.valid}
              className="inline-flex items-center gap-1 px-3 py-1 text-xs rounded-lg bg-slate-950 text-white hover:bg-slate-800 disabled:opacity-50 transition"
            >
              {saving ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
              Save
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap break-words">
            {post.content}
          </p>
          <PostImage src={post.image_url} alt={`Attachment by ${post.author.full_name}`} />
        </div>
      )}

      {/* Actions row */}
      <div className="flex items-center gap-4 pt-1 border-t border-slate-50">
        <button
          onClick={handleLike}
          disabled={liking}
          aria-label={liked ? "Unlike post" : "Like post"}
          className={`flex items-center gap-1.5 text-xs font-medium transition ${
            liked
              ? "text-red-500 hover:text-red-600"
              : "text-slate-400 hover:text-slate-600"
          }`}
        >
          <Heart
            size={15}
            fill={liked ? "currentColor" : "none"}
            className={liking ? "animate-pulse" : ""}
          />
          <span>{likeCount}</span>
        </button>

        <CommentSection
          postId={post.id}
          commentCount={post.comment_count}
          currentUser={currentUser}
          onError={(msg) => onToast?.(msg, "error")}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Post Skeleton
// ---------------------------------------------------------------------------

function PostSkeleton() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-4 space-y-3 animate-pulse">
      <div className="flex gap-3">
        <div className="w-10 h-10 rounded-full bg-slate-200 shrink-0" />
        <div className="flex-1 space-y-1.5">
          <div className="h-3.5 w-32 rounded bg-slate-200" />
          <div className="h-3 w-24 rounded bg-slate-100" />
        </div>
      </div>
      <div className="space-y-1.5">
        <div className="h-3.5 rounded bg-slate-100" />
        <div className="h-3.5 w-5/6 rounded bg-slate-100" />
        <div className="h-3.5 w-4/6 rounded bg-slate-100" />
      </div>
      <div className="flex gap-4 pt-1">
        <div className="h-4 w-12 rounded bg-slate-100" />
        <div className="h-4 w-16 rounded bg-slate-100" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Community Page (P3-09, FR-COMM-4)
// ---------------------------------------------------------------------------

export default function Community() {
  const { user: currentUser } = useAuth();

  const [posts, setPosts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [reloadTick, setReloadTick] = useState(0);

  const LIMIT = 10;
  const hasMore = posts.length < total;
  const isSearching = Boolean(debouncedSearch);

  // Debounce search input (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Fetch posts on initial mount, debounced search change, or retry
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const params = { skip: 0, limit: LIMIT };
        if (debouncedSearch) {
          params.search = debouncedSearch;
        }
        const { posts, total } = await fetchPosts(params);
        if (!cancelled) {
          setPosts(posts);
          setTotal(total);
        }
      } catch {
        if (!cancelled) setError("Failed to load community posts. Please try again.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [debouncedSearch, reloadTick]);

  async function handleLoadMore() {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const params = { skip: posts.length, limit: LIMIT };
      if (debouncedSearch) {
        params.search = debouncedSearch;
      }
      const data = await fetchPosts(params);
      setPosts((prev) => [...prev, ...data.posts]);
      setTotal(data.total);
    } catch {
      showToast("Failed to load more posts", "error");
    } finally {
      setLoadingMore(false);
    }
  }

  function handlePostCreated(newPost) {
    if (!debouncedSearch || newPost.content.toLowerCase().includes(debouncedSearch.toLowerCase())) {
      setPosts((prev) => [newPost, ...prev]);
      setTotal((t) => t + 1);
    } else {
      setSearchQuery("");
      setDebouncedSearch("");
    }
    showToast("Post shared successfully!");
  }

  function handlePostDeleted(postId) {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
    setTotal((t) => t - 1);
    showToast("Post deleted");
  }

  function handlePostUpdated(updatedPost) {
    setPosts((prev) => prev.map((p) => (p.id === updatedPost.id ? updatedPost : p)));
  }

  function handleClearSearch() {
    setSearchQuery("");
    setDebouncedSearch("");
  }

  function showToast(message, type = "success") {
    setToast({ message, type });
  }

  return (
    <div className="min-h-screen bg-[#f7f8fc]">
      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {/* Page header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800">Community</h1>
            <p className="text-sm text-slate-500">Share updates and interact with your campus</p>
          </div>
          {!loading && !error && (
            <span className="text-xs text-slate-400 font-medium">
              {total} {total === 1 ? "post" : "posts"}
            </span>
          )}
        </div>

        {/* Keyword search bar (FR-COMM-4) */}
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search community posts by keyword..."
            aria-label="Search community posts"
            className="w-full rounded-2xl border border-slate-200 bg-white pl-10 pr-10 py-2.5 text-sm text-slate-800 placeholder-slate-400 shadow-sm focus:outline-none focus:ring-2 focus:ring-slate-300 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={handleClearSearch}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Post composer */}
        {currentUser && (
          <PostComposer currentUser={currentUser} onPostCreated={handlePostCreated} />
        )}

        {/* Feed */}
        {loading ? (
          <div className="space-y-4" aria-label="Loading posts">
            {[1, 2, 3].map((i) => (
              <PostSkeleton key={i} />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-4 flex items-center gap-3 text-red-700">
            <AlertCircle size={18} className="shrink-0" />
            <div>
              <p className="font-medium text-sm">{error}</p>
              <button
                onClick={() => setReloadTick((t) => t + 1)}
                className="text-xs underline mt-0.5 font-medium"
              >
                Retry
              </button>
            </div>
          </div>
        ) : posts.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-12 text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-slate-100 flex items-center justify-center mx-auto">
              {isSearching ? (
                <Search size={24} className="text-slate-400" />
              ) : (
                <Users size={24} className="text-slate-400" />
              )}
            </div>
            <p className="text-slate-600 font-medium">
              {isSearching ? `No posts matching "${debouncedSearch}"` : "No posts yet"}
            </p>
            <p className="text-sm text-slate-400">
              {isSearching
                ? "Try a different keyword or clear the search filter."
                : "Be the first to share something with the campus!"}
            </p>
            {isSearching && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition"
              >
                <X size={14} /> Clear search
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  currentUser={currentUser}
                  onDelete={handlePostDeleted}
                  onUpdate={handlePostUpdated}
                  onToast={showToast}
                />
              ))}
            </div>

            {hasMore && (
              <div className="text-center pt-2">
                <button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  className="inline-flex items-center gap-2 px-5 py-2 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-600 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50 shadow-sm transition"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 size={14} className="animate-spin" /> Loading...
                    </>
                  ) : (
                    `Load more (${total - posts.length} remaining)`
                  )}
                </button>
              </div>
            )}

            {!hasMore && posts.length > 0 && (
              <p className="text-center text-xs text-slate-400 py-2">
                You&apos;ve reached the end of the feed ✓
              </p>
            )}
          </>
        )}
      </div>

      {/* Toast */}
      {toast && (
        <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />
      )}
    </div>
  );
}
