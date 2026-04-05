export interface User {
  id: number;
  username: string;
  email: string;
  profile_image: string | null;
  role: "admin" | "user";
}

export interface Profile {
  user_id: number;
  full_name: string | null;
  bio: string | null;
  headline: string | null;
  skills: string | null;
  education: string | null;
  experience: string | null;
  interests: string | null;
  goals: string | null;
  linkedin: string | null;
  github: string | null;
  portfolio: string | null;
  background_image: string | null;
}

export interface Note {
  id: number;
  title: string;
  category: string;
  filename: string;
  upload_date: string;
  user_id: number;
  is_bookmarked?: boolean;
}

export interface Video {
  id: number;
  title: string;
  category: string;
  filename: string;
  upload_date: string;
  user_id: number;
  is_bookmarked?: boolean;
  progress_percentage?: number;
}

export interface Stats {
  notes: number;
  videos: number;
  bookmarks: number;
}

export interface RecentActivity {
  id: number;
  content_id: number;
  type: "note" | "video";
  title: string;
  category: string;
  progress_percentage: number;
  last_viewed: string;
}
