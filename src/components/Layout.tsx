import React from "react";
import { motion } from "motion/react";
import { LayoutDashboard, FileText, Video, Upload, LogOut, Search, User, Sun, Moon, Bookmark } from "lucide-react";
import { User as UserType } from "../types";

interface LayoutProps {
  children: React.ReactNode;
  user: UserType | null;
  onLogout: () => void;
  activePage: string;
  setActivePage: (page: string) => void;
  theme: "dark" | "light";
  toggleTheme: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export default function Layout({ 
  children, 
  user, 
  onLogout, 
  activePage, 
  setActivePage, 
  theme, 
  toggleTheme,
  searchQuery,
  setSearchQuery
}: LayoutProps) {
  const menuItems = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "notes", label: "Notes", icon: FileText },
    { id: "videos", label: "Videos", icon: Video },
    { id: "bookmarks", label: "Bookmarks", icon: Bookmark },
    ...(user?.role === "admin" ? [{ id: "upload", label: "Upload", icon: Upload }] : []),
    { id: "profile", label: "Profile", icon: User },
  ];

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 glass border-r flex flex-col z-10">
        <div className="p-6">
          <h1 className="text-2xl font-bold tracking-tighter">
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-accent">FFC</span>
            <span className="ml-2">StudyHub</span>
          </h1>
          <p className="text-xs text-muted mt-1 uppercase tracking-widest">Learn. Build. Master.</p>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActivePage(item.id)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                activePage === item.id
                  ? "bg-primary/20 text-primary border border-primary/20 neon-glow"
                  : "text-muted hover:bg-primary/10 hover:text-foreground"
              }`}
            >
              <item.icon size={20} />
              <span className="font-medium">{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="p-4 mt-auto space-y-2">
          <button
            onClick={toggleTheme}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-muted hover:bg-primary/10 hover:text-foreground transition-all"
          >
            {theme === "dark" ? <Sun size={20} /> : <Moon size={20} />}
            <span className="font-medium">{theme === "dark" ? "Light Mode" : "Dark Mode"}</span>
          </button>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-red-400 hover:bg-red-400/10 transition-all"
          >
            <LogOut size={20} />
            <span className="font-medium">Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col overflow-hidden relative">
        <div className="animated-bg">
          <div className="blob" style={{ top: "10%", left: "20%" }}></div>
          <div className="blob" style={{ bottom: "10%", right: "20%", animationDelay: "-5s" }}></div>
        </div>

        {/* Navbar */}
        <header className="h-20 glass border-b flex items-center justify-between px-8 z-10">
          <div className="relative w-96">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" size={18} />
            <input
              type="text"
              placeholder="Search notes, videos..."
              className="w-full subtle-card rounded-full py-2 pl-10 pr-4 focus:outline-none focus:border-primary/50 transition-all"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div 
            className="flex items-center gap-4 cursor-pointer hover:opacity-80 transition-all"
            onClick={() => setActivePage("profile")}
          >
            <div className="text-right">
              <p className="text-sm font-medium">{user?.username}</p>
              <p className={`text-[10px] font-bold uppercase tracking-tighter px-2 py-0.5 rounded-full inline-block ${
                user?.role === "admin" ? "bg-primary/20 text-primary border border-primary/30" : "bg-accent/20 text-accent border border-accent/30"
              }`}>
                {user?.role}
              </p>
            </div>
            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary to-accent flex items-center justify-center border border-white/20 overflow-hidden">
              {user?.profile_image ? (
                <img
                  src={`/uploads/profiles/${user.profile_image}`}
                  alt="Profile"
                  className="w-full h-full object-cover"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <User size={20} />
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 overflow-y-auto p-8 relative z-0">
          <motion.div
            key={activePage}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {children}
          </motion.div>
        </div>
      </main>
    </div>
  );
}
