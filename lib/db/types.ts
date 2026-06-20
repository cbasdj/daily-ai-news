import type { NewsCategory } from "@/lib/news/types";

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ArticleRow = {
  id: string;
  title: string;
  url: string;
  normalized_url: string;
  source: string;
  author: string | null;
  published_at: string | null;
  raw_summary: string | null;
  raw_content: string | null;
  category: NewsCategory;
  ai_summary: string;
  recommendation_reason: string;
  importance_score: number;
  content_hash: string;
  tags: string[];
  created_at: string;
  updated_at: string;
};

export type ArticleInsert = Omit<ArticleRow, "id" | "created_at" | "updated_at"> & {
  id?: string;
  created_at?: string;
  updated_at?: string;
};

export type DailyDigestRow = {
  id: string;
  digest_date: string;
  title: string;
  summary: string | null;
  top_article_ids: string[];
  category_article_ids: Record<string, string[]>;
  source_count: number;
  article_count: number;
  model: string | null;
  generated_at: string;
  created_at: string;
  updated_at: string;
};

export type DailyDigestInsert = Omit<
  DailyDigestRow,
  "id" | "created_at" | "updated_at" | "generated_at"
> & {
  id?: string;
  generated_at?: string;
  created_at?: string;
  updated_at?: string;
};

export type Database = {
  public: {
    Tables: {
      articles: {
        Row: ArticleRow;
        Insert: ArticleInsert;
        Update: Partial<ArticleInsert>;
        Relationships: [];
      };
      daily_digests: {
        Row: DailyDigestRow;
        Insert: DailyDigestInsert;
        Update: Partial<DailyDigestInsert>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

export type DigestWithArticles = {
  digest: DailyDigestRow;
  topArticles: ArticleRow[];
  categories: Record<NewsCategory, ArticleRow[]>;
};
