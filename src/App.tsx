import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import { GoogleGenAI } from "@google/genai";
import { FileText, Video, Upload, Download, Play, Plus, Search, User, Mail, Lock, Eye, EyeOff, X, Sun, Moon, Bookmark, Settings, History, CheckCircle, Sparkles, Image as ImageIcon, Linkedin, Github, Globe, GraduationCap, Briefcase, Target, Heart, Edit3, Save, Check } from "lucide-react";
import Layout from "./components/Layout";
import { User as UserType, Note, Video as VideoType, Stats, RecentActivity, Profile } from "./types";

const API_URL = ""; // Relative to the same host

export default function App() {
  const [user, setUser] = useState<UserType | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [activePage, setActivePage] = useState("dashboard");
  const [isLogin, setIsLogin] = useState(true);
  const [loading, setLoading] = useState(true);
  const [theme, setTheme] = useState<"dark" | "light">((localStorage.getItem("theme") as "dark" | "light") || "dark");

  // Auth States
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");

  // Data States
  const [notes, setNotes] = useState<Note[]>([]);
  const [videos, setVideos] = useState<VideoType[]>([]);
  const [stats, setStats] = useState<Stats>({ notes: 0, videos: 0, bookmarks: 0 });
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [bookmarkedItems, setBookmarkedItems] = useState<{ notes: Note[], videos: VideoType[] }>({ notes: [], videos: [] });
  const [adminStats, setAdminStats] = useState<{ users: number, notes: number, videos: number, bookmarks: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  // Upload States
  const [uploadTitle, setUploadTitle] = useState("");
  const [uploadCategory, setUploadCategory] = useState("");
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadType, setUploadType] = useState<"note" | "video">("note");
  const [uploading, setUploading] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const lastSyncedProgress = useRef<number>(0);

  // Preview States
  const [previewNote, setPreviewNote] = useState<Note | null>(null);
  const [previewVideo, setPreviewVideo] = useState<VideoType | null>(null);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [summarizing, setSummarizing] = useState(false);
  const [updatingProfile, setUpdatingProfile] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState<Partial<Profile>>({});
  const [backgroundFile, setBackgroundFile] = useState<File | null>(null);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, [token]);

  useEffect(() => {
    if (theme === "light") {
      document.documentElement.classList.add("light");
    } else {
      document.documentElement.classList.remove("light");
    }
    localStorage.setItem("theme", theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === "dark" ? "light" : "dark");
  };

  useEffect(() => {
    if (user && token) {
      fetchData();
    }
  }, [user, token]);

  const fetchData = async () => {
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [notesRes, videosRes, statsRes, activityRes, bookmarksRes, profileRes] = await Promise.all([
        fetch(`${API_URL}/api/get-notes`, { headers }),
        fetch(`${API_URL}/api/get-videos`, { headers }),
        fetch(`${API_URL}/api/stats`, { headers }),
        fetch(`${API_URL}/api/recent-activity`, { headers }),
        fetch(`${API_URL}/api/get-bookmarks`, { headers }),
        fetch(`${API_URL}/api/get-profile`, { headers }),
      ]);

      if (notesRes.ok) setNotes(await notesRes.json());
      if (videosRes.ok) setVideos(await videosRes.json());
      if (statsRes.ok) setStats(await statsRes.json());
      if (activityRes.ok) setRecentActivity(await activityRes.json());
      if (bookmarksRes.ok) setBookmarkedItems(await bookmarksRes.json());
      if (profileRes.ok) {
        const profileData = await profileRes.json();
        setProfile(profileData);
        setProfileForm(profileData);
      }

      if (user?.role === "admin") {
        const adminStatsRes = await fetch(`${API_URL}/api/admin/stats`, { headers });
        if (adminStatsRes.ok) setAdminStats(await adminStatsRes.json());
      }
    } catch (err) {
      console.error("Error fetching data:", err);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setUpdatingProfile(true);
    const formData = new FormData();
    Object.entries(profileForm).forEach(([key, value]) => {
      if (value !== null && value !== undefined) {
        formData.append(key, value.toString());
      }
    });
    if (uploadFile) formData.append("profile", uploadFile);
    if (backgroundFile) formData.append("background", backgroundFile);

    try {
      const res = await fetch(`${API_URL}/api/update-profile`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (res.ok) {
        const updatedUser = await res.json();
        setUser(updatedUser);
        localStorage.setItem("user", JSON.stringify(updatedUser));
        setUploadFile(null);
        setBackgroundFile(null);
        setIsEditingProfile(false);
        fetchData();
      }
    } catch (err) {
      console.error("Profile update error:", err);
    } finally {
      setUpdatingProfile(false);
    }
  };

  const handleDeleteContent = async (id: number, type: "note" | "video") => {
    if (!window.confirm(`Are you sure you want to delete this ${type}?`)) return;
    try {
      const res = await fetch(`${API_URL}/api/admin/content/${type}/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) fetchData();
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  const toggleBookmark = async (content_id: number, type: "note" | "video") => {
    try {
      const res = await fetch(`${API_URL}/api/bookmark`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({ content_id, type }),
      });
      if (res.ok) fetchData();
    } catch (err) {
      console.error("Bookmark error:", err);
    }
  };

  const updateProgress = async (content_id: number, type: "note" | "video", progress_percentage: number) => {
    // Optimistic local update
    if (type === "video") {
      setVideos(prev => prev.map(v => v.id === content_id ? { ...v, progress_percentage } : v));
      if (previewVideo && previewVideo.id === content_id) {
        setPreviewVideo(prev => prev ? { ...prev, progress_percentage } : null);
      }
    }

    try {
      await fetch(`${API_URL}/api/update-progress`, {
        method: "POST",
        headers: { 
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({ content_id, type, progress_percentage }),
      });
      fetchData();
    } catch (err) {
      console.error("Progress update error:", err);
    }
  };

  const generateSummary = async (note_id: number) => {
    const note = notes.find(n => n.id === note_id);
    if (!note) return;

    setSummarizing(true);
    setAiSummary(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
      
      const prompt = `Generate a short, professional summary (max 3 sentences) for a study note titled "${note.title}" in the category "${note.category}". Make it sound like an AI analysis of the content.`;
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: prompt,
      });

      setAiSummary(response.text || "No summary generated.");
    } catch (err) {
      console.error("AI Summary Error:", err);
      setAiSummary("AI service unavailable. Please check your API key in settings.");
    } finally {
      setSummarizing(false);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    const endpoint = isLogin ? "/api/login" : "/api/register";
    const body = isLogin ? { email, password } : { username, email, password };

    try {
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (res.ok) {
        if (isLogin) {
          localStorage.setItem("token", data.token);
          localStorage.setItem("user", JSON.stringify(data.user));
          setToken(data.token);
          setUser(data.user);
        } else {
          setIsLogin(true);
          setError("Registration successful! Please login.");
        }
      } else {
        setError(data.error || "Something went wrong");
      }
    } catch (err) {
      setError("Connection error");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
    setActivePage("dashboard");
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);

    const formData = new FormData();
    formData.append("title", uploadTitle);
    formData.append("category", uploadCategory);
    formData.append(uploadType, uploadFile);

    try {
      const res = await fetch(`${API_URL}/api/upload-${uploadType}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (res.ok) {
        setUploadTitle("");
        setUploadCategory("");
        setUploadFile(null);
        fetchData();
        setActivePage(uploadType === "note" ? "notes" : "videos");
      }
    } catch (err) {
      console.error("Upload error:", err);
    } finally {
      setUploading(false);
    }
  };

  if (loading) return null;

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden">
        <div className="animated-bg">
          <div className="blob" style={{ top: "10%", left: "20%" }}></div>
          <div className="blob" style={{ bottom: "10%", right: "20%", animationDelay: "-5s" }}></div>
        </div>

        {/* Theme Toggle for Login Screen */}
        <button
          onClick={toggleTheme}
          className="absolute top-8 right-8 p-3 glass rounded-full text-muted hover:text-foreground transition-all z-20"
        >
          {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
        </button>

        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-full max-w-md glass p-8 rounded-3xl neon-glow z-10"
        >
          <div className="text-center mb-8">
            <h1 className="text-4xl font-bold tracking-tighter">
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">FFC</span>
              <span className="ml-2">StudyHub</span>
            </h1>
            <p className="text-muted mt-2">Learn. Build. Master.</p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {!isLogin && (
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
                <input
                  type="text"
                  placeholder="Username"
                  required
                  className="w-full input-field pl-10"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            )}
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
              <input
                type="email"
                placeholder="Email Address"
                required
                className="w-full input-field pl-10"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Password"
                required
                className="w-full input-field pl-10"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground"
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>

            {error && <p className="text-red-400 text-sm text-center">{error}</p>}

            <button type="submit" className="w-full btn-primary py-3 text-lg">
              {isLogin ? "Login" : "Sign Up"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <button
              onClick={() => setIsLogin(!isLogin)}
              className="text-muted hover:text-foreground transition-all text-sm"
            >
              {isLogin ? "Don't have an account? Sign Up" : "Already have an account? Login"}
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  const renderDashboard = () => (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Welcome back, {user?.username}! 👋</h1>
          <p className="text-muted mt-1">Ready to continue your learning journey?</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <p className="text-sm text-muted">Current Date</p>
            <p className="font-medium">{new Date().toLocaleDateString()}</p>
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          { label: "Total Notes", value: stats.notes, icon: FileText, color: "text-blue-400", bg: "bg-blue-400/10" },
          { label: "Total Videos", value: stats.videos, icon: Video, color: "text-purple-400", bg: "bg-purple-400/10" },
          { label: "Bookmarked", value: stats.bookmarks, icon: Bookmark, color: "text-cyan-400", bg: "bg-cyan-400/10" },
        ].map((stat, i) => (
          <motion.div
            key={i}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className="subtle-card p-6 rounded-2xl flex items-center gap-4"
          >
            <div className={`p-4 rounded-xl ${stat.bg} ${stat.color}`}>
              <stat.icon size={24} />
            </div>
            <div>
              <p className="text-muted text-sm">{stat.label}</p>
              <p className="text-2xl font-bold">{stat.value}</p>
            </div>
          </motion.div>
        ))}
      </div>

      {user?.role === "admin" && adminStats && (
        <div className="space-y-6">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Settings size={20} className="text-primary" />
            Admin Overview
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {[
              { label: "Platform Users", value: adminStats.users, icon: User, color: "text-green-400", bg: "bg-green-400/10" },
              { label: "Total Notes", value: adminStats.notes, icon: FileText, color: "text-blue-400", bg: "bg-blue-400/10" },
              { label: "Total Videos", value: adminStats.videos, icon: Video, color: "text-purple-400", bg: "bg-purple-400/10" },
              { label: "Total Bookmarks", value: adminStats.bookmarks, icon: Bookmark, color: "text-cyan-400", bg: "bg-cyan-400/10" },
            ].map((stat, i) => (
              <div key={i} className="subtle-card p-6 rounded-2xl flex flex-col items-center text-center">
                <div className={`p-3 rounded-full mb-3 ${stat.bg} ${stat.color}`}>
                  <stat.icon size={20} />
                </div>
                <p className="text-muted text-xs uppercase tracking-widest font-bold">{stat.label}</p>
                <p className="text-2xl font-bold mt-1">{stat.value}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Recent Activity */}
        <div className="subtle-card p-6 rounded-2xl">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <History size={20} className="text-primary" />
              Recent Activity
            </h2>
          </div>
          <div className="space-y-4">
            {recentActivity.length > 0 ? (
              recentActivity.map((activity, i) => (
                <div key={i} className="flex items-center justify-between p-3 rounded-xl hover:bg-primary/5 transition-all group">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg ${activity.type === "note" ? "bg-blue-400/10 text-blue-400" : "bg-purple-400/10 text-purple-400"}`}>
                      {activity.type === "note" ? <FileText size={18} /> : <Video size={18} />}
                    </div>
                    <div>
                      <p className="font-medium group-hover:text-primary transition-all">{activity.title}</p>
                      <p className="text-xs text-muted">{activity.category} • {new Date(activity.last_viewed).toLocaleDateString()}</p>
                    </div>
                  </div>
                  {activity.type === "video" && (
                    <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div className="h-full bg-primary" style={{ width: `${activity.progress_percentage}%` }}></div>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <p className="text-center text-muted py-8 italic">No recent activity yet.</p>
            )}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="subtle-card p-6 rounded-2xl">
          <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
            <Plus size={20} className="text-primary" />
            Quick Actions
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {user?.role === "admin" && (
              <button
                onClick={() => setActivePage("upload")}
                className="p-4 rounded-xl border border-dashed border-primary/30 hover:border-primary hover:bg-primary/5 transition-all text-center group"
              >
                <Upload className="mx-auto mb-2 text-muted group-hover:text-primary" size={24} />
                <p className="font-medium">Upload Content</p>
              </button>
            )}
            <button
              onClick={() => setActivePage("notes")}
              className="p-4 rounded-xl border border-dashed border-primary/30 hover:border-primary hover:bg-primary/5 transition-all text-center group"
            >
              <FileText className="mx-auto mb-2 text-muted group-hover:text-primary" size={24} />
              <p className="font-medium">View Notes</p>
            </button>
            <button
              onClick={() => setActivePage("videos")}
              className="p-4 rounded-xl border border-dashed border-primary/30 hover:border-primary hover:bg-primary/5 transition-all text-center group"
            >
              <Video className="mx-auto mb-2 text-muted group-hover:text-primary" size={24} />
              <p className="font-medium">View Videos</p>
            </button>
            {user?.role !== "admin" && (
              <button
                onClick={() => setActivePage("bookmarks")}
                className="p-4 rounded-xl border border-dashed border-primary/30 hover:border-primary hover:bg-primary/5 transition-all text-center group"
              >
                <Bookmark className="mx-auto mb-2 text-muted group-hover:text-primary" size={24} />
                <p className="font-medium">Bookmarks</p>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  const renderNotes = () => {
    const filteredNotes = notes.filter(n => 
      (selectedCategory === "All" || n.category === selectedCategory) &&
      (n.title.toLowerCase().includes(searchQuery.toLowerCase()) || n.category.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const categories = ["All", ...new Set(notes.map(n => n.category))];

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">Study Notes</h2>
          <div className="flex items-center gap-3 overflow-x-auto pb-2 md:pb-0">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                  selectedCategory === cat ? "bg-primary text-white neon-glow" : "subtle-card text-muted hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredNotes.map((note) => (
            <motion.div
              key={note.id}
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => {
                setPreviewNote(note);
                updateProgress(note.id, "note", 100);
              }}
              className="subtle-card p-5 rounded-2xl group hover:border-primary/50 transition-all cursor-pointer"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="p-3 rounded-xl bg-blue-400/10 text-blue-400">
                  <FileText size={24} />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleBookmark(note.id, "note");
                    }}
                    className={`p-2 rounded-lg transition-all ${note.is_bookmarked ? "text-cyan-400 bg-cyan-400/10" : "text-muted hover:text-foreground hover:bg-white/5"}`}
                  >
                    <Bookmark size={18} fill={note.is_bookmarked ? "currentColor" : "none"} />
                  </button>
                  <div className="p-2 text-muted group-hover:text-primary transition-all">
                    <Eye size={18} />
                  </div>
                </div>
              </div>
              <h3 className="font-bold text-lg mb-1 group-hover:text-primary transition-all">{note.title}</h3>
              <p className="text-muted text-sm mb-4">{note.category} • {new Date(note.upload_date).toLocaleDateString()}</p>
              <div className="flex items-center gap-2">
                <a
                  href={`/uploads/notes/${note.filename}`}
                  download
                  className="flex-1 btn-primary py-2 text-sm flex items-center justify-center gap-2"
                >
                  <Download size={16} /> Download
                </a>
                <button
                  onClick={(e) => { e.stopPropagation(); generateSummary(note.id); }}
                  className="p-2 subtle-card text-primary hover:bg-primary/10 rounded-xl transition-all"
                  title="AI Summary"
                >
                  <Sparkles size={18} />
                </button>
                {user?.role === "admin" && (
                  <button
                    onClick={(e) => { e.stopPropagation(); handleDeleteContent(note.id, "note"); }}
                    className="p-2 subtle-card text-red-400 hover:bg-red-400/10 rounded-xl transition-all"
                    title="Delete Note"
                  >
                    <X size={18} />
                  </button>
                )}
              </div>
            </motion.div>
          ))}
        </div>
        {filteredNotes.length === 0 && (
          <div className="text-center py-20 subtle-card rounded-3xl">
            <Search size={48} className="mx-auto text-muted mb-4 opacity-20" />
            <p className="text-muted">No notes found matching your criteria.</p>
          </div>
        )}
      </div>
    );
  };

  const renderVideos = () => {
    const filteredVideos = videos.filter(v => 
      (selectedCategory === "All" || v.category === selectedCategory) &&
      (v.title.toLowerCase().includes(searchQuery.toLowerCase()) || v.category.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const categories = ["All", ...new Set(videos.map(v => v.category))];

    return (
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <h2 className="text-2xl font-bold">Educational Videos</h2>
          <div className="flex items-center gap-3 overflow-x-auto pb-2 md:pb-0">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
                  selectedCategory === cat ? "bg-primary text-white neon-glow" : "subtle-card text-muted hover:text-foreground"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredVideos.map((video) => (
            <motion.div
              key={video.id}
              layout
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              onClick={() => {
                setPreviewVideo(video);
                updateProgress(video.id, "video", 10);
              }}
              className="subtle-card overflow-hidden rounded-2xl group hover:border-accent/50 transition-all cursor-pointer"
            >
              <div className="aspect-video bg-black/40 relative group-hover:bg-black/20 transition-all flex items-center justify-center">
                <Video size={48} className="text-muted opacity-20" />
                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all">
                  <div className="w-16 h-16 rounded-full bg-accent text-white flex items-center justify-center neon-glow-accent">
                    <Play size={32} fill="currentColor" />
                  </div>
                </div>
                {video.progress_percentage && video.progress_percentage > 0 && (
                  <div className="absolute bottom-0 left-0 right-0 h-1.5 bg-white/10">
                    <div className="h-full bg-accent neon-glow-accent" style={{ width: `${video.progress_percentage}%` }}></div>
                  </div>
                )}
              </div>
              <div className="p-5">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <h3 className="font-bold text-lg group-hover:text-accent transition-all">{video.title}</h3>
                    <p className="text-muted text-sm">{video.category} • {new Date(video.upload_date).toLocaleDateString()}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleBookmark(video.id, "video");
                      }}
                      className={`p-2 rounded-lg transition-all ${video.is_bookmarked ? "text-cyan-400 bg-cyan-400/10" : "text-muted hover:text-foreground hover:bg-white/5"}`}
                    >
                      <Bookmark size={18} fill={video.is_bookmarked ? "currentColor" : "none"} />
                    </button>
                    <div className="p-2 text-muted group-hover:text-accent transition-all">
                      <Eye size={18} />
                    </div>
                    {user?.role === "admin" && (
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteContent(video.id, "video"); }}
                        className="p-2 text-red-400 hover:bg-red-400/10 rounded-lg transition-all"
                        title="Delete Video"
                      >
                        <X size={18} />
                      </button>
                    )}
                  </div>
                </div>
                {video.progress_percentage === 100 && (
                  <div className="flex items-center gap-1 text-green-400 text-xs font-bold mt-2">
                    <CheckCircle size={14} /> Completed
                  </div>
                )}
              </div>
            </motion.div>
          ))}
        </div>
        {filteredVideos.length === 0 && (
          <div className="text-center py-20 subtle-card rounded-3xl">
            <Search size={48} className="mx-auto text-muted mb-4 opacity-20" />
            <p className="text-muted">No videos found matching your criteria.</p>
          </div>
        )}
      </div>
    );
  };

  const renderBookmarks = () => (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-bold">My Bookmarks</h2>
          <p className="text-muted">Your saved study materials and lectures.</p>
        </div>
      </div>

      <div className="space-y-12">
        {bookmarkedItems.notes.length > 0 && (
          <div className="space-y-6">
            <h3 className="text-xl font-bold flex items-center gap-2">
              <FileText size={20} className="text-blue-400" /> Bookmarked Notes
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {bookmarkedItems.notes.map((note) => (
                <div key={note.id} className="subtle-card p-5 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-blue-400/10 text-blue-400">
                      <FileText size={20} />
                    </div>
                    <div>
                      <h4 className="font-bold">{note.title}</h4>
                      <p className="text-xs text-muted">{note.category}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleBookmark(note.id, "note")}
                    className="p-2 text-cyan-400 bg-cyan-400/10 rounded-lg"
                  >
                    <Bookmark size={18} fill="currentColor" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {bookmarkedItems.videos.length > 0 && (
          <div className="space-y-6">
            <h3 className="text-xl font-bold flex items-center gap-2">
              <Video size={20} className="text-purple-400" /> Bookmarked Videos
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {bookmarkedItems.videos.map((video) => (
                <div key={video.id} className="subtle-card p-5 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className="p-3 rounded-xl bg-purple-400/10 text-purple-400">
                      <Video size={20} />
                    </div>
                    <div>
                      <h4 className="font-bold">{video.title}</h4>
                      <p className="text-xs text-muted">{video.category}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => toggleBookmark(video.id, "video")}
                    className="p-2 text-cyan-400 bg-cyan-400/10 rounded-lg"
                  >
                    <Bookmark size={18} fill="currentColor" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {bookmarkedItems.notes.length === 0 && bookmarkedItems.videos.length === 0 && (
          <div className="text-center py-20 subtle-card rounded-3xl">
            <Bookmark size={48} className="mx-auto text-muted mb-4 opacity-20" />
            <p className="text-muted">You haven't bookmarked anything yet.</p>
          </div>
        )}
      </div>
    </div>
  );

  const renderProfile = () => {
    const isProfileComplete = () => {
      if (!profile) return 0;
      const fields = ['full_name', 'bio', 'headline', 'skills', 'education', 'experience', 'interests', 'goals', 'linkedin', 'github', 'portfolio'];
      const completed = fields.filter(f => profile[f as keyof Profile]).length;
      return Math.round((completed / fields.length) * 100);
    };

    if (isEditingProfile) {
      return (
        <div className="max-w-4xl mx-auto space-y-8 pb-20">
          <div className="flex items-center justify-between">
            <h2 className="text-3xl font-bold">Edit Profile</h2>
            <button
              onClick={() => setIsEditingProfile(false)}
              className="p-2 glass rounded-full text-muted hover:text-foreground transition-all"
            >
              <X size={24} />
            </button>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-8">
            <div className="subtle-card p-8 rounded-3xl space-y-6">
              <h3 className="text-xl font-bold flex items-center gap-2">
                <ImageIcon size={20} className="text-purple-400" />
                Profile Media
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <label className="text-sm font-medium text-muted ml-1">Profile Photo</label>
                  <div className="flex items-center gap-4">
                    <div className="w-20 h-20 rounded-full bg-muted overflow-hidden border border-white/10">
                      {uploadFile ? (
                        <img src={URL.createObjectURL(uploadFile)} className="w-full h-full object-cover" />
                      ) : user?.profile_image ? (
                        <img src={`${API_URL}/uploads/profiles/${user.profile_image}`} className="w-full h-full object-cover" />
                      ) : (
                        <User size={40} className="m-auto text-muted" />
                      )}
                    </div>
                    <label className="px-4 py-2 glass rounded-xl cursor-pointer text-sm font-bold hover:bg-white/5 transition-all">
                      <input type="file" className="hidden" accept="image/*" onChange={(e) => setUploadFile(e.target.files?.[0] || null)} />
                      Change Photo
                    </label>
                  </div>
                </div>
                <div className="space-y-4">
                  <label className="text-sm font-medium text-muted ml-1">Cover Photo</label>
                  <div className="flex items-center gap-4">
                    <div className="w-32 h-20 rounded-xl bg-muted overflow-hidden border border-white/10">
                      {backgroundFile ? (
                        <img src={URL.createObjectURL(backgroundFile)} className="w-full h-full object-cover" />
                      ) : profile?.background_image ? (
                        <img src={`${API_URL}/uploads/profiles/${profile.background_image}`} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-r from-primary/20 to-accent/20" />
                      )}
                    </div>
                    <label className="px-4 py-2 glass rounded-xl cursor-pointer text-sm font-bold hover:bg-white/5 transition-all">
                      <input type="file" className="hidden" accept="image/*" onChange={(e) => setBackgroundFile(e.target.files?.[0] || null)} />
                      Change Cover
                    </label>
                  </div>
                </div>
              </div>
            </div>

            <div className="subtle-card p-8 rounded-3xl space-y-6">
              <h3 className="text-xl font-bold flex items-center gap-2">
                <User size={20} className="text-primary" />
                Basic Information
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Full Name</label>
                  <input
                    type="text"
                    className="w-full input-field"
                    placeholder="e.g. John Doe"
                    value={profileForm.full_name || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Username</label>
                  <input
                    type="text"
                    className="w-full input-field"
                    placeholder="Username"
                    value={profileForm.username || user?.username || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, username: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Headline</label>
                  <input
                    type="text"
                    className="w-full input-field"
                    placeholder="e.g. Aspiring Web Developer | AI Enthusiast"
                    value={profileForm.headline || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, headline: e.target.value })}
                  />
                </div>
                <div className="md:col-span-2 space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Short Bio</label>
                  <textarea
                    className="w-full input-field min-h-[100px] py-3"
                    placeholder="Tell us a bit about yourself..."
                    value={profileForm.bio || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="subtle-card p-8 rounded-3xl space-y-6">
              <h3 className="text-xl font-bold flex items-center gap-2">
                <Briefcase size={20} className="text-accent" />
                Professional Details
              </h3>
              <div className="space-y-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Skills (comma separated)</label>
                  <input
                    type="text"
                    className="w-full input-field"
                    placeholder="e.g. React, Node.js, Python, Tailwind"
                    value={profileForm.skills || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, skills: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Education</label>
                  <textarea
                    className="w-full input-field min-h-[80px] py-3"
                    placeholder="Your educational background..."
                    value={profileForm.education || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, education: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Experience</label>
                  <textarea
                    className="w-full input-field min-h-[80px] py-3"
                    placeholder="Your work or project experience..."
                    value={profileForm.experience || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, experience: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="subtle-card p-8 rounded-3xl space-y-6">
              <h3 className="text-xl font-bold flex items-center gap-2">
                <Heart size={20} className="text-red-400" />
                Personality & Goals
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Interests</label>
                  <input
                    type="text"
                    className="w-full input-field"
                    placeholder="e.g. Coding, AI, Design"
                    value={profileForm.interests || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, interests: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Goals</label>
                  <input
                    type="text"
                    className="w-full input-field"
                    placeholder="e.g. Become a Full Stack Developer"
                    value={profileForm.goals || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, goals: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="subtle-card p-8 rounded-3xl space-y-6">
              <h3 className="text-xl font-bold flex items-center gap-2">
                <Globe size={20} className="text-cyan-400" />
                Social Links
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">LinkedIn URL</label>
                  <input
                    type="url"
                    className="w-full input-field"
                    placeholder="https://linkedin.com/in/..."
                    value={profileForm.linkedin || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, linkedin: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">GitHub URL</label>
                  <input
                    type="url"
                    className="w-full input-field"
                    placeholder="https://github.com/..."
                    value={profileForm.github || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, github: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted ml-1">Portfolio Website</label>
                  <input
                    type="url"
                    className="w-full input-field"
                    placeholder="https://yourportfolio.com"
                    value={profileForm.portfolio || ""}
                    onChange={(e) => setProfileForm({ ...profileForm, portfolio: e.target.value })}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-4">
              <button
                type="button"
                onClick={() => setIsEditingProfile(false)}
                className="px-8 py-3 subtle-card rounded-xl font-bold hover:bg-white/5 transition-all"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingProfile}
                className="px-8 py-3 btn-primary rounded-xl font-bold flex items-center gap-2 disabled:opacity-50"
              >
                {updatingProfile ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                ) : (
                  <Save size={20} />
                )}
                Save Profile
              </button>
            </div>
          </form>
        </div>
      );
    }

    return (
      <div className="max-w-5xl mx-auto space-y-8 pb-20">
        {/* Profile Header */}
        <div className="subtle-card rounded-3xl overflow-hidden">
          <div className="h-48 relative group/bg">
            {profile?.background_image ? (
              <img
                src={`${API_URL}/uploads/profiles/${profile.background_image}`}
                alt="Background"
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-primary/20 via-accent/20 to-primary/20"></div>
            )}
            <div className="absolute inset-0 backdrop-blur-[2px] opacity-0 group-hover/bg:opacity-100 transition-all bg-black/20 flex items-center justify-center">
              <label className="px-4 py-2 glass rounded-xl cursor-pointer font-bold flex items-center gap-2 hover:bg-white/10 transition-all">
                <input
                  type="file"
                  className="hidden"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) setBackgroundFile(file);
                  }}
                />
                <ImageIcon size={18} />
                Change Cover
              </label>
            </div>
            
            <div className="absolute -bottom-16 left-8 flex items-end gap-6">
              <div className="relative group">
                <div className="w-40 h-40 rounded-full border-8 border-[#0a0a0a] bg-muted overflow-hidden shadow-2xl relative">
                  {user?.profile_image ? (
                    <img
                      src={`${API_URL}/uploads/profiles/${user.profile_image}`}
                      alt="Profile"
                      className="w-full h-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <User size={80} className="text-muted m-auto" />
                  )}
                </div>
                <label className="absolute bottom-2 right-2 p-2 bg-primary text-white rounded-full cursor-pointer shadow-lg hover:scale-110 transition-all">
                  <input
                    type="file"
                    className="hidden"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) setUploadFile(file);
                    }}
                  />
                  <ImageIcon size={18} />
                </label>
              </div>
              <div className="mb-4">
                <h1 className="text-4xl font-bold tracking-tight">{profile?.full_name || user?.username}</h1>
                <p className="text-xl text-muted font-medium">{profile?.headline || "Learning Enthusiast"}</p>
              </div>
            </div>
            <button
              onClick={() => setIsEditingProfile(true)}
              className="absolute bottom-6 right-8 px-6 py-2.5 glass rounded-xl font-bold flex items-center gap-2 hover:bg-primary/20 hover:text-primary transition-all"
            >
              <Edit3 size={18} />
              Edit Profile
            </button>
          </div>
          <div className="pt-20 pb-8 px-8 flex flex-wrap items-center justify-between gap-6">
            <div className="flex flex-col gap-2">
              {(uploadFile || backgroundFile) && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {uploadFile && (
                    <div className="px-3 py-1 bg-primary/20 text-primary text-xs font-bold rounded-full flex items-center gap-2">
                      New Profile Photo <button onClick={() => setUploadFile(null)}><X size={12} /></button>
                    </div>
                  )}
                  {backgroundFile && (
                    <div className="px-3 py-1 bg-accent/20 text-accent text-xs font-bold rounded-full flex items-center gap-2">
                      New Cover Photo <button onClick={() => setBackgroundFile(null)}><X size={12} /></button>
                    </div>
                  )}
                  <button 
                    onClick={handleSaveProfile}
                    disabled={updatingProfile}
                    className="px-4 py-1 bg-green-500 text-white text-xs font-bold rounded-full hover:bg-green-600 transition-all disabled:opacity-50"
                  >
                    {updatingProfile ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              )}
              <div className="flex gap-8">
                <div className="text-center">
                  <p className="text-2xl font-bold">{stats.notes}</p>
                  <p className="text-xs text-muted uppercase tracking-widest">Notes</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{stats.videos}</p>
                  <p className="text-xs text-muted uppercase tracking-widest">Videos</p>
                </div>
                <div className="text-center">
                  <p className="text-2xl font-bold">{stats.bookmarks}</p>
                  <p className="text-xs text-muted uppercase tracking-widest">Bookmarks</p>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              {profile?.linkedin && (
                <a href={profile.linkedin} target="_blank" rel="noopener noreferrer" className="p-3 glass rounded-xl text-muted hover:text-primary transition-all">
                  <Linkedin size={20} />
                </a>
              )}
              {profile?.github && (
                <a href={profile.github} target="_blank" rel="noopener noreferrer" className="p-3 glass rounded-xl text-muted hover:text-foreground transition-all">
                  <Github size={20} />
                </a>
              )}
              {profile?.portfolio && (
                <a href={profile.portfolio} target="_blank" rel="noopener noreferrer" className="p-3 glass rounded-xl text-muted hover:text-accent transition-all">
                  <Globe size={20} />
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column */}
          <div className="lg:col-span-2 space-y-8">
            {/* About */}
            <div className="subtle-card p-8 rounded-3xl">
              <h2 className="text-2xl font-bold mb-4 flex items-center gap-2">
                <User size={24} className="text-primary" />
                About Me
              </h2>
              <p className="text-muted leading-relaxed whitespace-pre-wrap">
                {profile?.bio || "No bio added yet. Tell the community about yourself!"}
              </p>
            </div>

            {/* Experience & Education */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="subtle-card p-8 rounded-3xl">
                <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                  <Briefcase size={24} className="text-accent" />
                  Experience
                </h2>
                <div className="space-y-4">
                  {profile?.experience ? (
                    <p className="text-muted whitespace-pre-wrap">{profile.experience}</p>
                  ) : (
                    <p className="text-muted italic">No experience listed.</p>
                  )}
                </div>
              </div>
              <div className="subtle-card p-8 rounded-3xl">
                <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
                  <GraduationCap size={24} className="text-cyan-400" />
                  Education
                </h2>
                <div className="space-y-4">
                  {profile?.education ? (
                    <p className="text-muted whitespace-pre-wrap">{profile.education}</p>
                  ) : (
                    <p className="text-muted italic">No education listed.</p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column */}
          <div className="space-y-8">
            {/* Profile Completion */}
            <div className="subtle-card p-6 rounded-3xl">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-bold">Profile Strength</h3>
                <span className="text-primary font-bold">{isProfileComplete()}%</span>
              </div>
              <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${isProfileComplete()}%` }}
                  className="h-full bg-gradient-to-r from-primary to-accent"
                ></motion.div>
              </div>
              <p className="text-xs text-muted mt-3">
                {isProfileComplete() < 100 ? "Complete your profile to stand out!" : "Your profile is fully complete!"}
              </p>
            </div>

            {/* Skills */}
            <div className="subtle-card p-8 rounded-3xl">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Target size={20} className="text-primary" />
                Skills
              </h2>
              <div className="flex flex-wrap gap-2">
                {profile?.skills ? (
                  profile.skills.split(',').map((skill, i) => (
                    <span key={i} className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-sm font-medium border border-primary/20">
                      {skill.trim()}
                    </span>
                  ))
                ) : (
                  <p className="text-muted italic text-sm">No skills added.</p>
                )}
              </div>
            </div>

            {/* Interests */}
            <div className="subtle-card p-8 rounded-3xl">
              <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
                <Heart size={20} className="text-red-400" />
                Interests
              </h2>
              <div className="flex flex-wrap gap-2">
                {profile?.interests ? (
                  profile.interests.split(',').map((interest, i) => (
                    <span key={i} className="px-3 py-1.5 rounded-lg bg-red-400/10 text-red-400 text-sm font-medium border border-red-400/20">
                      {interest.trim()}
                    </span>
                  ))
                ) : (
                  <p className="text-muted italic text-sm">No interests added.</p>
                )}
              </div>
            </div>

            {/* Goals */}
            <div className="subtle-card p-8 rounded-3xl">
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <CheckCircle size={20} className="text-green-400" />
                Career Goals
              </h2>
              <p className="text-sm text-muted">
                {profile?.goals || "Define your goals to track your progress."}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  };
  const renderUpload = () => (
    <div className="max-w-2xl mx-auto">
      <div className="text-center mb-10">
        <h2 className="text-3xl font-bold">Upload Content</h2>
        <p className="text-muted">Share your knowledge with the community.</p>
      </div>

      <div className="glass p-8 rounded-3xl neon-glow">
        <form onSubmit={handleUpload} className="space-y-6">
          <div className="grid grid-cols-2 gap-4 p-1 subtle-card rounded-xl">
            <button
              type="button"
              onClick={() => setUploadType("note")}
              className={`py-3 rounded-lg font-bold transition-all ${
                uploadType === "note" ? "bg-primary text-white shadow-lg shadow-primary/20" : "text-muted hover:text-foreground"
              }`}
            >
              <FileText size={18} className="inline mr-2" /> Note
            </button>
            <button
              type="button"
              onClick={() => setUploadType("video")}
              className={`py-3 rounded-lg font-bold transition-all ${
                uploadType === "video" ? "bg-accent text-white shadow-lg shadow-accent/20" : "text-muted hover:text-foreground"
              }`}
            >
              <Video size={18} className="inline mr-2" /> Video
            </button>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-muted ml-1">Title</label>
            <input
              type="text"
              placeholder="Enter a descriptive title"
              required
              className="w-full input-field"
              value={uploadTitle}
              onChange={(e) => setUploadTitle(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-muted ml-1">Category</label>
            <select
              required
              className="w-full input-field appearance-none"
              value={uploadCategory}
              onChange={(e) => setUploadCategory(e.target.value)}
            >
              <option value="" disabled>Select a category</option>
              <option value="Programming">Programming</option>
              <option value="Design">Design</option>
              <option value="Business">Business</option>
              <option value="Science">Science</option>
              <option value="Mathematics">Mathematics</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div className="space-y-2">
            <label className="text-sm font-medium text-muted ml-1">File</label>
            <div
              className={`border-2 border-dashed rounded-2xl p-10 text-center transition-all cursor-pointer ${
                uploadFile ? "border-primary/50 bg-primary/5" : "border-white/10 hover:border-white/20"
              }`}
              onClick={() => document.getElementById("fileInput")?.click()}
            >
              <input
                id="fileInput"
                type="file"
                className="hidden"
                accept={uploadType === "note" ? ".pdf,.doc,.docx,.txt" : ".mp4,.webm"}
                onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
              />
              {uploadFile ? (
                <div className="space-y-2">
                  <div className="w-16 h-16 rounded-2xl bg-primary/20 flex items-center justify-center text-primary mx-auto">
                    {uploadType === "note" ? <FileText size={32} /> : <Video size={32} />}
                  </div>
                  <p className="font-bold text-lg">{uploadFile.name}</p>
                  <p className="text-xs text-muted">{(uploadFile.size / (1024 * 1024)).toFixed(2)} MB</p>
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); setUploadFile(null); }}
                    className="text-red-400 text-sm font-medium hover:underline"
                  >
                    Remove File
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="w-16 h-16 rounded-2xl subtle-card flex items-center justify-center text-muted/20 mx-auto">
                    <Upload size={32} />
                  </div>
                  <p className="font-bold text-lg">Click to browse files</p>
                  <p className="text-xs text-muted">
                    {uploadType === "note" ? "PDF, DOC, TXT up to 100MB" : "MP4, WEBM up to 100MB"}
                  </p>
                </div>
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={uploading || !uploadFile}
            className={`w-full btn-primary py-4 text-lg flex items-center justify-center gap-2 ${
              uploading ? "opacity-50 cursor-not-allowed" : ""
            }`}
          >
            {uploading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                Uploading...
              </>
            ) : (
              <>
                <Upload size={20} /> Start Upload
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );

  const renderPreviewModals = () => (
    <>
      <AnimatePresence>
        {previewNote && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm cursor-pointer"
            onClick={() => setPreviewNote(null)}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="subtle-card w-full max-w-5xl h-[90vh] rounded-3xl overflow-hidden flex flex-col cursor-default"
            >
              <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/10">
                <div className="flex items-center gap-3">
                  <FileText className="text-primary" />
                  <h3 className="font-bold truncate max-w-md">{previewNote.title}</h3>
                </div>
                <button 
                  onClick={() => setPreviewNote(null)} 
                  className="p-2 hover:bg-white/20 rounded-full transition-all text-white/70 hover:text-white flex items-center gap-2 group"
                >
                  <span className="text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity">Close</span>
                  <X size={24} />
                </button>
              </div>
              <div className="flex-1 bg-white/5 p-4 relative">
                <iframe
                  src={`${API_URL}/uploads/notes/${previewNote.filename}`}
                  className="w-full h-full rounded-xl border-0 bg-white"
                  title="Note Preview"
                />
                <div className="absolute bottom-8 right-8">
                  <a
                    href={`${API_URL}/uploads/notes/${previewNote.filename}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-primary py-2 px-4 text-sm shadow-xl flex items-center gap-2"
                  >
                    <Eye size={16} /> Open in Full Screen
                  </a>
                </div>
              </div>
              <div className="p-4 border-t border-white/5 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => generateSummary(previewNote.id)}
                    disabled={summarizing}
                    className="btn-primary py-2 px-4 text-sm flex items-center gap-2"
                  >
                    <Sparkles size={16} /> {summarizing ? "Summarizing..." : "AI Summary"}
                  </button>
                  {aiSummary && (
                    <div className="text-xs text-muted max-w-md line-clamp-2 italic">
                      AI Summary generated. Scroll down in notes to see full summary.
                    </div>
                  )}
                </div>
                <a
                  href={`/uploads/notes/${previewNote.filename}`}
                  download
                  className="px-4 py-2 subtle-card rounded-xl text-sm hover:text-primary transition-all flex items-center gap-2"
                >
                  <Download size={16} /> Download PDF
                </a>
              </div>
              {aiSummary && (
                <div className="p-6 bg-primary/5 border-t border-primary/20 overflow-y-auto max-h-48">
                  <h4 className="font-bold text-primary mb-2 flex items-center gap-2">
                    <Sparkles size={14} /> AI Key Takeaways
                  </h4>
                  <p className="text-sm leading-relaxed">{aiSummary}</p>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {previewVideo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-md cursor-pointer"
            onClick={() => {
              setPreviewVideo(null);
              lastSyncedProgress.current = 0;
            }}
          >
            <motion.div
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 20 }}
              onClick={(e) => e.stopPropagation()}
              className="subtle-card w-full max-w-5xl rounded-3xl overflow-hidden flex flex-col shadow-2xl cursor-default"
            >
              <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/10">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-accent/20 text-accent">
                    <Video size={18} />
                  </div>
                  <div>
                    <h3 className="font-bold truncate max-w-md">{previewVideo.title}</h3>
                    <p className="text-xs text-muted">{previewVideo.category}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4">
                  {previewVideo.progress_percentage && previewVideo.progress_percentage > 0 && (
                    <div className="hidden sm:flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10">
                      <div className="w-20 h-1.5 bg-white/10 rounded-full overflow-hidden">
                        <div className="h-full bg-accent" style={{ width: `${previewVideo.progress_percentage}%` }}></div>
                      </div>
                      <span className="text-[10px] font-bold text-accent">{previewVideo.progress_percentage}% watched</span>
                    </div>
                  )}
                  <button 
                    onClick={() => {
                      setPreviewVideo(null);
                      lastSyncedProgress.current = 0;
                    }} 
                    className="p-2 hover:bg-white/20 rounded-full transition-all text-white/70 hover:text-white flex items-center gap-2 group"
                  >
                    <span className="text-xs font-medium opacity-0 group-hover:opacity-100 transition-opacity">Close</span>
                    <X size={24} />
                  </button>
                </div>
              </div>
              
              <div className="aspect-video bg-black relative group/player">
                <video
                  ref={videoRef}
                  src={`/uploads/videos/${previewVideo.filename}`}
                  className="w-full h-full"
                  controls
                  autoPlay
                  onLoadedMetadata={() => {
                    if (videoRef.current && previewVideo.progress_percentage && previewVideo.progress_percentage < 100) {
                      videoRef.current.currentTime = (previewVideo.progress_percentage / 100) * videoRef.current.duration;
                      lastSyncedProgress.current = previewVideo.progress_percentage;
                    }
                  }}
                  onTimeUpdate={() => {
                    if (videoRef.current) {
                      const progress = Math.floor((videoRef.current.currentTime / videoRef.current.duration) * 100);
                      // Sync every 5% and only if it's an increase
                      if (progress > lastSyncedProgress.current && progress % 5 === 0) {
                        lastSyncedProgress.current = progress;
                        updateProgress(previewVideo.id, "video", progress);
                      }
                    }
                  }}
                  onEnded={() => {
                    updateProgress(previewVideo.id, "video", 100);
                    lastSyncedProgress.current = 100;
                  }}
                />
              </div>
              <div className="p-4 border-t border-white/5 flex items-center justify-between">
                <div className="text-sm text-muted">
                  Enjoying the video? Don't forget to bookmark it!
                </div>
                <a
                  href={`/uploads/videos/${previewVideo.filename}`}
                  download
                  className="px-4 py-2 subtle-card rounded-xl text-sm hover:text-accent transition-all flex items-center gap-2"
                >
                  <Download size={16} /> Download Video
                </a>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );

  return (
    <Layout
      user={user}
      activePage={activePage}
      setActivePage={setActivePage}
      onLogout={handleLogout}
      theme={theme}
      toggleTheme={toggleTheme}
      searchQuery={searchQuery}
      setSearchQuery={setSearchQuery}
    >
      {activePage === "dashboard" && renderDashboard()}
      {activePage === "notes" && renderNotes()}
      {activePage === "videos" && renderVideos()}
      {activePage === "upload" && renderUpload()}
      {activePage === "bookmarks" && renderBookmarks()}
      {activePage === "profile" && renderProfile()}
      {renderPreviewModals()}
    </Layout>
  );
}
