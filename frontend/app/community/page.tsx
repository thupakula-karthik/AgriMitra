
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CSSProperties } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "../../lib/supabase/client";

interface FarmerProfile {
  user_id: string;
  full_name: string;
  village: string;
  district: string;
  crops_grown: string[];
  avatar_url?: string | null;
}

interface CommunityPost {
  id: string;
  user_id: string;
  author_name: string;
  content: string;
  image_path: string | null;
  category: string;
  created_at: string;
}

interface CommunityLike {
  id: string;
  post_id: string;
  user_id: string;
}

interface CommunityComment {
  id: string;
  post_id: string;
  user_id: string;
  author_name: string;
  parent_comment_id: string | null;
  content: string;
  created_at: string;
}

interface CommunityExpert {
  user_id: string;
  display_title: string;
  active: boolean;
}

interface CommunityNotification {
  id: string;
  actor_id: string | null;
  recipient_id: string;
  post_id: string | null;
  comment_id: string | null;
  notification_type: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

interface CommunityFollow {
  id: string;
  follower_id: string;
  following_id: string;
}

interface ExpertAnswer {
  id: string;
  post_id: string;
  user_id: string;
  answer: string;
  created_at: string;
}

const categories = [
  "All Categories",
  "Questions",
  "Crop Problems",
  "Farming Tips",
  "Success Stories",
];

const styles: Record<string, CSSProperties> = {
  page: {
    minHeight: "100vh",
    background: "#f3f7f1",
    color: "#243326",
    padding: "24px 14px 60px",
    fontFamily: "Arial, sans-serif",
  },
  container: {
    maxWidth: "900px",
    width: "100%",
    margin: "0 auto",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "12px",
    marginBottom: "22px",
  },
  logo: {
    color: "#176b36",
    fontSize: "26px",
    fontWeight: 800,
    margin: 0,
  },
  card: {
    background: "white",
    borderRadius: "14px",
    padding: "18px",
    marginBottom: "18px",
    boxShadow: "0 2px 12px rgba(0,0,0,0.05)",
    border: "1px solid #e4ece2",
    minWidth: 0,
  },
  input: {
    width: "100%",
    padding: "12px",
    border: "1px solid #d5dfd2",
    borderRadius: "9px",
    fontSize: "15px",
    boxSizing: "border-box",
    background: "white",
    color: "#243326",
    minWidth: 0,
  },
  button: {
    background: "#176b36",
    color: "white",
    border: "none",
    borderRadius: "8px",
    padding: "10px 15px",
    cursor: "pointer",
    fontWeight: 700,
  },
  secondary: {
    background: "#edf5eb",
    color: "#176b36",
    border: "1px solid #d6e7d2",
    borderRadius: "8px",
    padding: "9px 13px",
    cursor: "pointer",
    fontWeight: 600,
  },
  muted: {
    color: "#718071",
    fontSize: "13px",
  },
  image: {
    width: "100%",
    maxHeight: "430px",
    objectFit: "contain",
    borderRadius: "10px",
    background: "#f4f6f3",
    marginTop: "12px",
  },
  avatar: {
    width: "46px",
    height: "46px",
    borderRadius: "50%",
    objectFit: "cover",
    background: "#e5efe2",
    border: "2px solid #d6e7d2",
    flexShrink: 0,
  },
  avatarLarge: {
    width: "100px",
    height: "100px",
    borderRadius: "50%",
    objectFit: "cover",
    background: "#e5efe2",
    border: "3px solid #d6e7d2",
  },
  row: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    flexWrap: "wrap",
    minWidth: 0,
  },
};

export default function CommunityPage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();

  const [userId, setUserId] = useState("");
  const [profile, setProfile] = useState<FarmerProfile | null>(null);
  const [allProfiles, setAllProfiles] = useState<FarmerProfile[]>([]);

  const [profileName, setProfileName] = useState("");
  const [village, setVillage] = useState("");
  const [district, setDistrict] = useState("");
  const [cropsText, setCropsText] = useState("");
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState("");
  const [showProfile, setShowProfile] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [likes, setLikes] = useState<CommunityLike[]>([]);
  const [comments, setComments] = useState<CommunityComment[]>([]);
  const [experts, setExperts] = useState<CommunityExpert[]>([]);
  const [notifications, setNotifications] = useState<CommunityNotification[]>([]);
  const [follows, setFollows] = useState<CommunityFollow[]>([]);
  const [expertAnswers, setExpertAnswers] = useState<ExpertAnswer[]>([]);

  const [showNotifications, setShowNotifications] = useState(false);
  const [markingAllRead, setMarkingAllRead] = useState(false);
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);

  const [content, setContent] = useState("");
  const [category, setCategory] = useState("Questions");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All Categories");
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [replyInputs, setReplyInputs] = useState<Record<string, string>>({});
  const [answerInputs, setAnswerInputs] = useState<Record<string, string>>({});
  const [replyingTo, setReplyingTo] = useState<string | null>(null);

  const [editingPost, setEditingPost] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [editCategory, setEditCategory] = useState("Questions");

  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isExpert = experts.some(
    (expert) => expert.user_id === userId && expert.active
  );

  const loadCommunity = useCallback(async () => {
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      router.replace("/login");
      return;
    }

    setUserId(user.id);

    const [
      postsResult,
      likesResult,
      commentsResult,
      profileResult,
      expertsResult,
      notificationsResult,
      followsResult,
      answersResult,
      allProfilesResult,
    ] = await Promise.all([
      supabase
        .from("community_posts")
        .select("*")
        .order("created_at", { ascending: false }),

      supabase.from("community_likes").select("*"),

      supabase
        .from("community_comments")
        .select("*")
        .order("created_at", { ascending: true }),

      supabase
        .from("community_profiles")
        .select("*")
        .eq("user_id", user.id)
        .maybeSingle(),

      supabase
        .from("community_experts")
        .select("*")
        .eq("active", true),

      supabase
        .from("community_notifications")
        .select("*")
        .eq("recipient_id", user.id)
        .order("created_at", { ascending: false })
        .limit(30),

      supabase.from("community_follows").select("*"),

      supabase
        .from("community_expert_answers")
        .select("*")
        .order("created_at", { ascending: true }),

      supabase.from("community_profiles").select("*"),
    ]);

    const results = [
      postsResult,
      likesResult,
      commentsResult,
      profileResult,
      expertsResult,
      notificationsResult,
      followsResult,
      answersResult,
      allProfilesResult,
    ];

    for (const result of results) {
      if (result.error) throw new Error(result.error.message);
    }

    setPosts((postsResult.data || []) as CommunityPost[]);
    setLikes((likesResult.data || []) as CommunityLike[]);
    setComments((commentsResult.data || []) as CommunityComment[]);
    setExperts((expertsResult.data || []) as CommunityExpert[]);
    setNotifications(
      (notificationsResult.data || []) as CommunityNotification[]
    );
    setFollows((followsResult.data || []) as CommunityFollow[]);
    setExpertAnswers((answersResult.data || []) as ExpertAnswer[]);
    setAllProfiles((allProfilesResult.data || []) as FarmerProfile[]);

    let farmerProfile = profileResult.data as FarmerProfile | null;

    if (!farmerProfile) {
      const { data: oldProfile } = await supabase
        .from("profiles")
        .select("full_name, village, district")
        .eq("id", user.id)
        .maybeSingle();

      farmerProfile = {
        user_id: user.id,
        full_name:
          oldProfile?.full_name ||
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "Farmer",
        village: oldProfile?.village || "",
        district: oldProfile?.district || "",
        crops_grown: [],
        avatar_url: null,
      };
    }

    setProfile(farmerProfile);
    setProfileName(farmerProfile.full_name || "Farmer");
    setVillage(farmerProfile.village || "");
    setDistrict(farmerProfile.district || "");
    setCropsText((farmerProfile.crops_grown || []).join(", "));
  }, [router, supabase]);

  useEffect(() => {
    let active = true;

    async function start() {
      try {
        await loadCommunity();
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load community."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void start();

    return () => {
      active = false;
    };
  }, [loadCommunity]);

  // Scroll to the post opened from a notification.
  useEffect(() => {
    if (!selectedPostId || loading) return;

    const element = document.getElementById(`post-${selectedPostId}`);

    if (element) {
      element.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [selectedPostId, loading, posts]);

  // Supabase Realtime
  useEffect(() => {
    if (!userId) return;

    const tables = [
      "community_posts",
      "community_likes",
      "community_comments",
      "community_notifications",
      "community_follows",
      "community_expert_answers",
    ];

    let channel = supabase.channel(`agrimitra-advanced-${userId}`);

    tables.forEach((table) => {
      channel = channel.on(
        "postgres_changes",
        { event: "*", schema: "public", table },
        () => {
          loadCommunity().catch((err) => setError(err.message));
        }
      );
    });

    channel.subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, supabase, loadCommunity]);

  function handleAvatarChange(file: File | null) {
    setAvatarFile(null);
    setAvatarPreview("");
    setError("");

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP profile photo.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Profile photo must be 5 MB or less.");
      return;
    }

    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  async function saveProfile() {
    if (!userId || !profileName.trim()) {
      setError("Please enter your name.");
      return;
    }

    setSavingProfile(true);
    setError("");
    setMessage("");

    try {
      let avatarPath = profile?.avatar_url || null;

      if (avatarFile) {
        const extension =
          avatarFile.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/${Date.now()}.${extension}`;

        const { data, error: uploadError } = await supabase.storage
          .from("community-avatars")
          .upload(path, avatarFile, {
            upsert: false,
            contentType: avatarFile.type,
          });

        if (uploadError) throw new Error(uploadError.message);
        avatarPath = data.path;
      }

      const crops = cropsText
        .split(",")
        .map((crop) => crop.trim())
        .filter(Boolean);

      const updatedProfile = {
        user_id: userId,
        full_name: profileName.trim(),
        village: village.trim(),
        district: district.trim(),
        crops_grown: crops,
        avatar_url: avatarPath,
        updated_at: new Date().toISOString(),
      };

      const { error: saveError } = await supabase
        .from("community_profiles")
        .upsert(updatedProfile);

      if (saveError) throw new Error(saveError.message);

      setProfile(updatedProfile);
      setAvatarFile(null);
      setAvatarPreview("");
      setShowProfile(false);
      setMessage("Your farmer profile has been saved.");
      await loadCommunity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to save profile."
      );
    } finally {
      setSavingProfile(false);
    }
  }

  function handleImageChange(file: File | null) {
    setSelectedImage(null);
    setImagePreview("");
    setError("");

    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Choose a JPG, PNG, or WEBP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be 5 MB or less.");
      return;
    }

    setSelectedImage(file);
    setImagePreview(URL.createObjectURL(file));
  }

  async function createPost() {
    if (!content.trim() && !selectedImage) {
      setError("Write something or select an image before posting.");
      return;
    }

    setPosting(true);
    setError("");
    setMessage("");

    let uploadedPath: string | null = null;

    try {
      if (selectedImage) {
        const extension =
          selectedImage.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/${Date.now()}.${extension}`;

        const { data, error: uploadError } = await supabase.storage
          .from("community-images")
          .upload(path, selectedImage, {
            upsert: false,
            contentType: selectedImage.type,
          });

        if (uploadError) throw new Error(uploadError.message);
        uploadedPath = data.path;
      }

      const { error: insertError } = await supabase
        .from("community_posts")
        .insert({
          user_id: userId,
          author_name: profile?.full_name || "Farmer",
          content: content.trim(),
          image_path: uploadedPath,
          category,
        });

      if (insertError) throw new Error(insertError.message);

      setContent("");
      setCategory("Questions");
      setSelectedImage(null);
      setImagePreview("");
      await loadCommunity();
      setMessage("Your post has been published!");
    } catch (err) {
      if (uploadedPath) {
        await supabase.storage
          .from("community-images")
          .remove([uploadedPath]);
      }

      setError(
        err instanceof Error ? err.message : "Unable to publish post."
      );
    } finally {
      setPosting(false);
    }
  }

  async function toggleLike(postId: string) {
    if (busyId) return;

    setBusyId(postId);
    setError("");

    const existing = likes.find(
      (like) => like.post_id === postId && like.user_id === userId
    );

    try {
      if (existing) {
        const { error: deleteError } = await supabase
          .from("community_likes")
          .delete()
          .eq("post_id", postId)
          .eq("user_id", userId);

        if (deleteError) throw new Error(deleteError.message);
      } else {
        const { error: insertError } = await supabase
          .from("community_likes")
          .insert({ post_id: postId, user_id: userId });

        if (insertError) throw new Error(insertError.message);
      }

      await loadCommunity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update like."
      );
    } finally {
      setBusyId("");
    }
  }

  async function addComment(
    postId: string,
    parentId: string | null = null
  ) {
    const text = parentId
      ? replyInputs[parentId]?.trim()
      : commentInputs[postId]?.trim();

    if (!text || !userId) return;

    setBusyId(parentId || postId);
    setError("");

    try {
      const { error: insertError } = await supabase
        .from("community_comments")
        .insert({
          post_id: postId,
          user_id: userId,
          author_name: profile?.full_name || "Farmer",
          parent_comment_id: parentId,
          content: text,
        });

      if (insertError) throw new Error(insertError.message);

      if (parentId) {
        setReplyInputs((previous) => ({
          ...previous,
          [parentId]: "",
        }));
        setReplyingTo(null);
      } else {
        setCommentInputs((previous) => ({
          ...previous,
          [postId]: "",
        }));
      }

      await loadCommunity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to add comment."
      );
    } finally {
      setBusyId("");
    }
  }

  async function deletePost(post: CommunityPost) {
    if (post.user_id !== userId) return;
    if (!window.confirm("Delete this post permanently?")) return;

    setBusyId(post.id);
    setError("");

    try {
      const { error: deleteError } = await supabase
        .from("community_posts")
        .delete()
        .eq("id", post.id)
        .eq("user_id", userId);

      if (deleteError) throw new Error(deleteError.message);

      if (post.image_path) {
        await supabase.storage
          .from("community-images")
          .remove([post.image_path]);
      }

      await loadCommunity();
      setMessage("Your post has been deleted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete post."
      );
    } finally {
      setBusyId("");
    }
  }

  function startEditing(post: CommunityPost) {
    setEditingPost(post.id);
    setEditContent(post.content);
    setEditCategory(post.category);
  }

  async function savePostEdit(post: CommunityPost) {
    if (!editContent.trim() && !post.image_path) {
      setError("A post must contain text or an image.");
      return;
    }

    setBusyId(post.id);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from("community_posts")
        .update({
          content: editContent.trim(),
          category: editCategory,
        })
        .eq("id", post.id)
        .eq("user_id", userId);

      if (updateError) throw new Error(updateError.message);

      setEditingPost(null);
      await loadCommunity();
      setMessage("Your post has been updated.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to edit post."
      );
    } finally {
      setBusyId("");
    }
  }

  async function deleteComment(comment: CommunityComment) {
    if (comment.user_id !== userId) return;
    if (!window.confirm("Delete this comment?")) return;

    setBusyId(comment.id);
    setError("");

    try {
      const { error: deleteError } = await supabase
        .from("community_comments")
        .delete()
        .eq("id", comment.id)
        .eq("user_id", userId);

      if (deleteError) throw new Error(deleteError.message);
      await loadCommunity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete comment."
      );
    } finally {
      setBusyId("");
    }
  }

  async function toggleFollow(targetUserId: string) {
    if (!targetUserId || targetUserId === userId || busyId) return;

    setBusyId(targetUserId);
    setError("");

    const existing = follows.find(
      (item) =>
        item.follower_id === userId &&
        item.following_id === targetUserId
    );

    try {
      if (existing) {
        const { error: deleteError } = await supabase
          .from("community_follows")
          .delete()
          .eq("follower_id", userId)
          .eq("following_id", targetUserId);

        if (deleteError) throw new Error(deleteError.message);
      } else {
        const { error: insertError } = await supabase
          .from("community_follows")
          .insert({
            follower_id: userId,
            following_id: targetUserId,
          });

        if (insertError) throw new Error(insertError.message);
      }

      await loadCommunity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update follow."
      );
    } finally {
      setBusyId("");
    }
  }

  async function submitExpertAnswer(postId: string) {
    const answer = answerInputs[postId]?.trim();

    if (!isExpert) {
      setError("Only verified experts can submit expert answers.");
      return;
    }

    if (!answer) {
      setError("Please write an expert answer.");
      return;
    }

    setBusyId(postId);
    setError("");

    try {
      const { error: insertError } = await supabase
        .from("community_expert_answers")
        .insert({
          post_id: postId,
          user_id: userId,
          answer,
        });

      if (insertError) throw new Error(insertError.message);

      setAnswerInputs((previous) => ({
        ...previous,
        [postId]: "",
      }));

      await loadCommunity();
      setMessage("Your expert answer has been published.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to publish expert answer."
      );
    } finally {
      setBusyId("");
    }
  }

  async function deleteExpertAnswer(answer: ExpertAnswer) {
    if (answer.user_id !== userId) return;
    if (!window.confirm("Delete your expert answer?")) return;

    setBusyId(answer.id);

    try {
      const { error: deleteError } = await supabase
        .from("community_expert_answers")
        .delete()
        .eq("id", answer.id)
        .eq("user_id", userId);

      if (deleteError) throw new Error(deleteError.message);
      await loadCommunity();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to delete answer."
      );
    } finally {
      setBusyId("");
    }
  }

  async function reportPost(postId: string) {
    const reason = window.prompt(
      "Why are you reporting this post?\n\n1. Spam\n2. False or misleading information\n3. Abusive content\n4. Other\n\nEnter your reason:"
    );

    if (!reason?.trim()) return;

    setBusyId(postId);
    setError("");
    setMessage("");

    try {
      const { error: reportError } = await supabase
        .from("community_reports")
        .insert({
          post_id: postId,
          reporter_id: userId,
          reason: reason.trim(),
        });

      if (reportError) {
        if (reportError.code === "23505") {
          throw new Error("You have already reported this post.");
        }

        throw new Error(reportError.message);
      }

      setMessage("Thank you. Your report has been submitted.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to report post."
      );
    } finally {
      setBusyId("");
    }
  }

  // Mark one notification as read and open its related post.
  async function markNotificationRead(
    notification: CommunityNotification
  ) {
    setError("");
    setShowNotifications(false);

    if (!notification.is_read) {
      const { error: updateError } = await supabase
        .from("community_notifications")
        .update({ is_read: true })
        .eq("id", notification.id)
        .eq("recipient_id", userId);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setNotifications((previous) =>
        previous.map((item) =>
          item.id === notification.id
            ? { ...item, is_read: true }
            : item
        )
      );
    }

    if (notification.post_id) {
      const postExists = posts.some(
        (post) => post.id === notification.post_id
      );

      if (postExists) {
        setSelectedPostId(notification.post_id);
      } else {
        setError("The related post may have been deleted.");
      }
    }
  }

  // Mark all notifications belonging to this farmer as read.
  async function markAllNotificationsRead() {
    if (!userId || unreadCount === 0 || markingAllRead) return;

    setMarkingAllRead(true);
    setError("");

    try {
      const { error: updateError } = await supabase
        .from("community_notifications")
        .update({ is_read: true })
        .eq("recipient_id", userId)
        .eq("is_read", false);

      if (updateError) throw new Error(updateError.message);

      setNotifications((previous) =>
        previous.map((item) => ({
          ...item,
          is_read: true,
        }))
      );

      setMessage("All notifications have been marked as read.");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to mark notifications as read."
      );
    } finally {
      setMarkingAllRead(false);
    }
  }

  const unreadCount = notifications.filter(
    (item) => !item.is_read
  ).length;

  const filteredPosts = posts.filter((post) => {
    const term = search.trim().toLowerCase();

    const matchesCategory =
      categoryFilter === "All Categories" ||
      post.category === categoryFilter;

    const matchesSearch =
      !term ||
      post.content.toLowerCase().includes(term) ||
      post.author_name.toLowerCase().includes(term) ||
      post.category.toLowerCase().includes(term);

    return matchesCategory && matchesSearch;
  });

  function getAvatarUrl(targetUserId: string) {
    const farmer = allProfiles.find(
      (item) => item.user_id === targetUserId
    );

    if (!farmer?.avatar_url) return "";

    return supabase.storage
      .from("community-avatars")
      .getPublicUrl(farmer.avatar_url).data.publicUrl;
  }

  function getFarmerName(targetUserId: string) {
    return (
      allProfiles.find((item) => item.user_id === targetUserId)
        ?.full_name ||
      experts.find((item) => item.user_id === targetUserId)
        ?.display_title ||
      "Farmer"
    );
  }

  function getFollowCounts(targetUserId: string) {
    return {
      followers: follows.filter(
        (item) => item.following_id === targetUserId
      ).length,
      following: follows.filter(
        (item) => item.follower_id === targetUserId
      ).length,
    };
  }

  function isFollowing(targetUserId: string) {
    return follows.some(
      (item) =>
        item.follower_id === userId &&
        item.following_id === targetUserId
    );
  }

  if (loading) {
    return (
      <main style={styles.page}>
        <div style={styles.container}>Loading AgriConnect...</div>
      </main>
    );
  }

  return (
    <main style={styles.page}>
      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        button,
        input,
        textarea,
        select {
          max-width: 100%;
        }

        html {
          scroll-behavior: smooth;
        }

        @media (max-width: 600px) {
          .agri-action-row {
            display: flex !important;
            flex-direction: column !important;
            align-items: stretch !important;
          }

          .agri-action-row button {
            width: 100%;
          }

          .agri-comment-row {
            flex-direction: column !important;
          }

          .agri-comment-row button {
            width: 100%;
          }

          .agri-card {
            padding: 14px !important;
          }
        }
      `}</style>

      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <h1 style={styles.logo}>🌱 AgriConnect</h1>
            <p style={styles.muted}>
              Farmers helping farmers grow together
            </p>
          </div>

          <div
            className="agri-action-row"
            style={{
              display: "flex",
              gap: "8px",
              flexWrap: "wrap",
            }}
          >
            <button
              style={styles.secondary}
              onClick={() => setShowProfile(!showProfile)}
            >
              👨‍🌾 My Farmer Profile
            </button>

            <button
              style={styles.secondary}
              onClick={() => setShowNotifications(!showNotifications)}
            >
              🔔 Notifications{" "}
              {unreadCount > 0 ? `(${unreadCount})` : ""}
            </button>

            <button
              style={styles.secondary}
              onClick={() => router.push("/dashboard")}
            >
              ← Dashboard
            </button>
          </div>
        </header>

        {error && (
          <div
            style={{
              ...styles.card,
              color: "#a32121",
              background: "#fff1f0",
            }}
          >
            {error}
          </div>
        )}

        {message && (
          <div
            style={{
              ...styles.card,
              color: "#176b36",
              background: "#edf8ed",
            }}
          >
            {message}
          </div>
        )}

        {showProfile && (
          <section className="agri-card" style={styles.card}>
            <h2 style={{ marginTop: 0 }}>👨‍🌾 Farmer Profile</h2>
            <p style={styles.muted}>
              Tell the community a little about your farm.
            </p>

            <div style={{ ...styles.row, marginBottom: "16px" }}>
              <img
                src={
                  avatarPreview ||
                  getAvatarUrl(userId) ||
                  "https://placehold.co/100x100/e5efe2/176b36?text=Farmer"
                }
                alt="Farmer profile"
                style={styles.avatarLarge}
              />

              <div>
                <label
                  style={{
                    ...styles.secondary,
                    display: "inline-block",
                  }}
                >
                  📷 Choose profile photo
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={(event) =>
                      handleAvatarChange(
                        event.target.files?.[0] || null
                      )
                    }
                  />
                </label>

                <p style={styles.muted}>
                  JPG, PNG or WEBP · Maximum 5 MB
                </p>
              </div>
            </div>

            <label>Full name</label>
            <input
              style={styles.input}
              value={profileName}
              onChange={(event) =>
                setProfileName(event.target.value)
              }
              placeholder="Your name"
            />

            <label style={{ display: "block", marginTop: "12px" }}>
              Village
            </label>
            <input
              style={styles.input}
              value={village}
              onChange={(event) => setVillage(event.target.value)}
              placeholder="Your village"
            />

            <label style={{ display: "block", marginTop: "12px" }}>
              District
            </label>
            <input
              style={styles.input}
              value={district}
              onChange={(event) => setDistrict(event.target.value)}
              placeholder="Your district"
            />

            <label style={{ display: "block", marginTop: "12px" }}>
              Crops grown (comma-separated)
            </label>
            <input
              style={styles.input}
              value={cropsText}
              onChange={(event) => setCropsText(event.target.value)}
              placeholder="Rice, Cotton, Chilli, Maize, Groundnut"
            />

            <button
              style={{ ...styles.button, marginTop: "15px" }}
              disabled={savingProfile}
              onClick={saveProfile}
            >
              {savingProfile ? "Saving..." : "Save Farmer Profile"}
            </button>
          </section>
        )}

        {showNotifications && (
          <section className="agri-card" style={styles.card}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <h2 style={{ marginTop: 0 }}>🔔 Notifications</h2>

              {unreadCount > 0 && (
                <button
                  style={styles.secondary}
                  disabled={markingAllRead}
                  onClick={markAllNotificationsRead}
                >
                  {markingAllRead
                    ? "Updating..."
                    : "✓ Mark All as Read"}
                </button>
              )}
            </div>

            {notifications.length === 0 ? (
              <p style={styles.muted}>
                You have no notifications yet.
              </p>
            ) : (
              notifications.map((notification) => (
                <button
                  key={notification.id}
                  onClick={() => markNotificationRead(notification)}
                  style={{
                    display: "block",
                    width: "100%",
                    textAlign: "left",
                    padding: "12px",
                    marginBottom: "8px",
                    border: "1px solid #e4ece2",
                    borderRadius: "9px",
                    background: notification.is_read
                      ? "white"
                      : "#edf8ed",
                    color: "#243326",
                    cursor: "pointer",
                  }}
                >
                  <strong>
                    {notification.notification_type === "like"
                      ? "❤️ "
                      : notification.notification_type === "reply"
                        ? "↩️ "
                        : "💬 "}
                    {notification.message}
                  </strong>

                  <div style={styles.muted}>
                    {new Date(
                      notification.created_at
                    ).toLocaleString()}

                    {notification.is_read
                      ? " · Read"
                      : " · New — click to open post"}
                  </div>
                </button>
              ))
            )}
          </section>
        )}

        <section className="agri-card" style={styles.card}>
          <div style={styles.row}>
            <img
              src={
                getAvatarUrl(userId) ||
                "https://placehold.co/100x100/e5efe2/176b36?text=Farmer"
              }
              alt="Your profile"
              style={styles.avatar}
            />

            <div>
              <h2 style={{ margin: 0 }}>
                Welcome, {profile?.full_name || "Farmer"}! 🌾
              </h2>

              {isExpert && (
                <p
                  style={{
                    color: "#176b36",
                    fontWeight: 700,
                    fontSize: "13px",
                    margin: "5px 0",
                  }}
                >
                  ✓ Verified Agriculture Expert
                </p>
              )}

              <p style={styles.muted}>
                {profile?.village || profile?.district
                  ? `${profile.village}${
                      profile.village && profile.district ? ", " : ""
                    }${profile.district}`
                  : "Add your village and district in your farmer profile."}
              </p>
            </div>
          </div>

          {profile?.crops_grown?.length ? (
            <p style={styles.muted}>
              🌿 Crops: {profile.crops_grown.join(", ")}
            </p>
          ) : null}

          <div style={{ ...styles.row, marginTop: "10px" }}>
            <span style={styles.muted}>
              Followers: {getFollowCounts(userId).followers}
            </span>

            <span style={styles.muted}>
              Following: {getFollowCounts(userId).following}
            </span>
          </div>
        </section>

        <section className="agri-card" style={styles.card}>
          <h2 style={{ marginTop: 0 }}>
            Share with the farming community
          </h2>

          <select
            style={styles.input}
            value={category}
            onChange={(event) => setCategory(event.target.value)}
          >
            {categories
              .filter((item) => item !== "All Categories")
              .map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
          </select>

          <textarea
            style={{
              ...styles.input,
              minHeight: "110px",
              resize: "vertical",
              marginTop: "12px",
            }}
            placeholder="Ask a question, share farming knowledge, or tell us about your crop..."
            value={content}
            onChange={(event) => setContent(event.target.value)}
          />

          {imagePreview && (
            <div>
              <img
                src={imagePreview}
                alt="Selected crop preview"
                style={styles.image}
              />

              <button
                style={{
                  ...styles.secondary,
                  marginTop: "8px",
                }}
                onClick={() => {
                  setSelectedImage(null);
                  setImagePreview("");
                }}
              >
                Remove image
              </button>
            </div>
          )}

          <div
            className="agri-action-row"
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "12px",
              flexWrap: "wrap",
              marginTop: "14px",
            }}
          >
            <label
              style={{
                ...styles.secondary,
                display: "inline-block",
              }}
            >
              📷 Add crop image

              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                hidden
                onChange={(event) =>
                  handleImageChange(event.target.files?.[0] || null)
                }
              />
            </label>

            <button
              style={styles.button}
              disabled={posting}
              onClick={createPost}
            >
              {posting ? "Publishing..." : "Publish Post"}
            </button>
          </div>

          <p style={styles.muted}>
            JPG, PNG or WEBP · Maximum 5 MB
          </p>
        </section>

        <section className="agri-card" style={styles.card}>
          <h2 style={{ marginTop: 0 }}>
            🌾 Farmer Community Feed
          </h2>

          <input
            style={styles.input}
            placeholder="Search posts, categories or farmers..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />

          <select
            style={{ ...styles.input, marginTop: "10px" }}
            value={categoryFilter}
            onChange={(event) =>
              setCategoryFilter(event.target.value)
            }
          >
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </section>

        {filteredPosts.length === 0 && (
          <section style={styles.card}>
            <p style={{ textAlign: "center" }}>
              {posts.length === 0
                ? "No posts yet. Be the first farmer to share something!"
                : "No posts match your search or category."}
            </p>
          </section>
        )}

        {filteredPosts.map((post) => {
          const postLikes = likes.filter(
            (like) => like.post_id === post.id
          );

          const likedByMe = postLikes.some(
            (like) => like.user_id === userId
          );

          const postComments = comments.filter(
            (comment) => comment.post_id === post.id
          );

          const rootComments = postComments.filter(
            (comment) => !comment.parent_comment_id
          );

          const expert = experts.find(
            (item) => item.user_id === post.user_id
          );

          const answers = expertAnswers.filter(
            (answer) => answer.post_id === post.id
          );

          const authorAvatar = getAvatarUrl(post.user_id);
          const authorCounts = getFollowCounts(post.user_id);

          const imageUrl = post.image_path
            ? supabase.storage
                .from("community-images")
                .getPublicUrl(post.image_path).data.publicUrl
            : null;

          const isHighlighted = selectedPostId === post.id;

          return (
            <article
              key={post.id}
              id={`post-${post.id}`}
              className="agri-card"
              style={{
                ...styles.card,
                border: isHighlighted
                  ? "2px solid #176b36"
                  : "1px solid #e4ece2",
                boxShadow: isHighlighted
                  ? "0 0 0 3px rgba(23,107,54,0.12)"
                  : styles.card.boxShadow,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  gap: "12px",
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    ...styles.row,
                    alignItems: "flex-start",
                  }}
                >
                  <img
                    src={
                      authorAvatar ||
                      "https://placehold.co/100x100/e5efe2/176b36?text=Farmer"
                    }
                    alt="Author profile"
                    style={styles.avatar}
                  />

                  <div>
                    <strong>👨‍🌾 {post.author_name}</strong>

                    {expert && (
                      <div
                        style={{
                          color: "#176b36",
                          fontSize: "12px",
                          fontWeight: 700,
                          marginTop: "4px",
                        }}
                      >
                        ✓ Verified {expert.display_title}
                      </div>
                    )}

                    <p style={styles.muted}>
                      {new Date(post.created_at).toLocaleString()}
                    </p>

                    <p style={styles.muted}>
                      {authorCounts.followers} followers ·{" "}
                      {authorCounts.following} following
                    </p>
                  </div>
                </div>

                {post.user_id !== userId && (
                  <button
                    style={styles.secondary}
                    disabled={busyId === post.user_id}
                    onClick={() => toggleFollow(post.user_id)}
                  >
                    {isFollowing(post.user_id)
                      ? "✓ Following"
                      : "+ Follow"}
                  </button>
                )}

                {post.user_id === userId && (
                  <div
                    style={{
                      display: "flex",
                      gap: "6px",
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      style={styles.secondary}
                      onClick={() => startEditing(post)}
                    >
                      ✏️ Edit
                    </button>

                    <button
                      style={{
                        ...styles.secondary,
                        color: "#a32121",
                      }}
                      disabled={busyId === post.id}
                      onClick={() => deletePost(post)}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>

              <span
                style={{
                  display: "inline-block",
                  background: "#edf5eb",
                  color: "#176b36",
                  padding: "5px 10px",
                  borderRadius: "20px",
                  fontSize: "12px",
                  fontWeight: 700,
                  marginTop: "10px",
                }}
              >
                {post.category}
              </span>

              {editingPost === post.id ? (
                <div style={{ marginTop: "12px" }}>
                  <select
                    style={styles.input}
                    value={editCategory}
                    onChange={(event) =>
                      setEditCategory(event.target.value)
                    }
                  >
                    {categories
                      .filter(
                        (item) => item !== "All Categories"
                      )
                      .map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                  </select>

                  <textarea
                    style={{
                      ...styles.input,
                      minHeight: "100px",
                      marginTop: "8px",
                    }}
                    value={editContent}
                    onChange={(event) =>
                      setEditContent(event.target.value)
                    }
                  />

                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      marginTop: "8px",
                      flexWrap: "wrap",
                    }}
                  >
                    <button
                      style={styles.button}
                      disabled={busyId === post.id}
                      onClick={() => savePostEdit(post)}
                    >
                      Save Changes
                    </button>

                    <button
                      style={styles.secondary}
                      onClick={() => setEditingPost(null)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {post.content && (
                    <p
                      style={{
                        whiteSpace: "pre-wrap",
                        lineHeight: 1.6,
                      }}
                    >
                      {post.content}
                    </p>
                  )}

                  {imageUrl && (
                    <img
                      src={imageUrl}
                      alt="Farmer shared crop"
                      style={styles.image}
                    />
                  )}
                </>
              )}

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "12px",
                  borderTop: "1px solid #edf0eb",
                  borderBottom: "1px solid #edf0eb",
                  padding: "12px 0",
                  marginTop: "14px",
                  flexWrap: "wrap",
                }}
              >
                <button
                  style={styles.secondary}
                  disabled={busyId === post.id}
                  onClick={() => toggleLike(post.id)}
                >
                  {likedByMe ? "❤️ Liked" : "🤍 Like"} (
                  {postLikes.length})
                </button>

                <span style={styles.muted}>
                  💬 {postComments.length} comments
                </span>

                {post.user_id !== userId && (
                  <button
                    style={{
                      ...styles.secondary,
                      color: "#a32121",
                    }}
                    disabled={busyId === post.id}
                    onClick={() => reportPost(post.id)}
                  >
                    🚩 Report
                  </button>
                )}
              </div>

              {post.category === "Questions" && (
                <section
                  style={{
                    marginTop: "16px",
                    padding: "14px",
                    borderRadius: "10px",
                    background: "#f0f7ed",
                    border: "1px solid #dcebd7",
                  }}
                >
                  <h3
                    style={{
                      margin: "0 0 10px",
                      color: "#176b36",
                    }}
                  >
                    🎓 Verified Expert Answers
                  </h3>

                  {answers.length === 0 ? (
                    <p style={styles.muted}>
                      No expert answers yet.
                    </p>
                  ) : (
                    answers.map((answer) => {
                      const answerExpert = experts.find(
                        (item) => item.user_id === answer.user_id
                      );

                      return (
                        <div
                          key={answer.id}
                          style={{
                            background: "white",
                            padding: "12px",
                            borderRadius: "8px",
                            marginBottom: "9px",
                          }}
                        >
                          <strong>
                            ✓ {getFarmerName(answer.user_id)}
                            {answerExpert
                              ? ` · ${answerExpert.display_title}`
                              : " · Verified Expert"}
                          </strong>

                          <p
                            style={{
                              whiteSpace: "pre-wrap",
                              lineHeight: 1.5,
                            }}
                          >
                            {answer.answer}
                          </p>

                          <p style={styles.muted}>
                            {new Date(
                              answer.created_at
                            ).toLocaleString()}
                          </p>

                          {answer.user_id === userId && (
                            <button
                              style={{
                                ...styles.secondary,
                                color: "#a32121",
                              }}
                              onClick={() =>
                                deleteExpertAnswer(answer)
                              }
                            >
                              Delete answer
                            </button>
                          )}
                        </div>
                      );
                    })
                  )}

                  {isExpert ? (
                    <div style={{ marginTop: "10px" }}>
                      <textarea
                        style={{
                          ...styles.input,
                          minHeight: "85px",
                        }}
                        placeholder="Write your verified expert answer..."
                        value={answerInputs[post.id] || ""}
                        onChange={(event) =>
                          setAnswerInputs((previous) => ({
                            ...previous,
                            [post.id]: event.target.value,
                          }))
                        }
                      />

                      <button
                        style={{
                          ...styles.button,
                          marginTop: "8px",
                        }}
                        disabled={busyId === post.id}
                        onClick={() =>
                          submitExpertAnswer(post.id)
                        }
                      >
                        Publish Expert Answer
                      </button>
                    </div>
                  ) : (
                    <p style={styles.muted}>
                      Only verified agriculture experts can
                      publish answers here.
                    </p>
                  )}
                </section>
              )}

              <div
                className="agri-comment-row"
                style={{
                  display: "flex",
                  gap: "8px",
                  marginTop: "14px",
                }}
              >
                <input
                  style={styles.input}
                  placeholder="Write a comment..."
                  value={commentInputs[post.id] || ""}
                  onChange={(event) =>
                    setCommentInputs((previous) => ({
                      ...previous,
                      [post.id]: event.target.value,
                    }))
                  }
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      void addComment(post.id);
                    }
                  }}
                />

                <button
                  style={styles.button}
                  onClick={() => addComment(post.id)}
                  disabled={busyId === post.id}
                >
                  Send
                </button>
              </div>

              {rootComments.map((comment) => {
                const replies = postComments.filter(
                  (reply) =>
                    reply.parent_comment_id === comment.id
                );

                return (
                  <div
                    key={comment.id}
                    style={{
                      background: "#f7faf5",
                      borderRadius: "9px",
                      padding: "12px",
                      marginTop: "12px",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: "8px",
                      }}
                    >
                      <strong>{comment.author_name}</strong>

                      {comment.user_id === userId && (
                        <button
                          style={{
                            border: "none",
                            background: "transparent",
                            color: "#a32121",
                            cursor: "pointer",
                          }}
                          onClick={() =>
                            deleteComment(comment)
                          }
                        >
                          Delete
                        </button>
                      )}
                    </div>

                    <p
                      style={{
                        margin: "7px 0",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      {comment.content}
                    </p>

                    <button
                      style={{
                        border: "none",
                        background: "transparent",
                        color: "#176b36",
                        cursor: "pointer",
                        padding: 0,
                        fontWeight: 700,
                      }}
                      onClick={() =>
                        setReplyingTo(
                          replyingTo === comment.id
                            ? null
                            : comment.id
                        )
                      }
                    >
                      Reply
                    </button>

                    {replyingTo === comment.id && (
                      <div
                        className="agri-comment-row"
                        style={{
                          display: "flex",
                          gap: "8px",
                          marginTop: "10px",
                        }}
                      >
                        <input
                          style={styles.input}
                          placeholder="Write a reply..."
                          value={replyInputs[comment.id] || ""}
                          onChange={(event) =>
                            setReplyInputs((previous) => ({
                              ...previous,
                              [comment.id]: event.target.value,
                            }))
                          }
                        />

                        <button
                          style={styles.button}
                          onClick={() =>
                            addComment(post.id, comment.id)
                          }
                          disabled={busyId === comment.id}
                        >
                          Send
                        </button>
                      </div>
                    )}

                    {replies.map((reply) => (
                      <div
                        key={reply.id}
                        style={{
                          marginTop: "12px",
                          marginLeft: "14px",
                          paddingLeft: "12px",
                          borderLeft: "3px solid #c9dfc5",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            gap: "8px",
                          }}
                        >
                          <strong>{reply.author_name}</strong>

                          {reply.user_id === userId && (
                            <button
                              style={{
                                border: "none",
                                background: "transparent",
                                color: "#a32121",
                                cursor: "pointer",
                              }}
                              onClick={() =>
                                deleteComment(reply)
                              }
                            >
                              Delete
                            </button>
                          )}
                        </div>

                        <p style={{ margin: "6px 0" }}>
                          {reply.content}
                        </p>
                      </div>
                    ))}
                  </div>
                );
              })}
            </article>
          );
        })}

        <p
          style={{
            ...styles.muted,
            textAlign: "center",
            marginTop: "25px",
          }}
        >
          AgriConnect • Identify. Learn. Connect. Grow. 🌱
        </p>
      </div>
    </main>
  );
}
