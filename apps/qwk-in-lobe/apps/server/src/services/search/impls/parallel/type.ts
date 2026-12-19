export type ParallelSearchMode = 'advanced' | 'basic' | 'fast' | 'turbo';

export interface ParallelSearchParameters {
  advanced_settings?: {
    max_results?: number;
    source_policy?: {
      after_date?: string;
    };
  };
  mode?: ParallelSearchMode;
  objective?: string;
  search_queries: string[];
}

export interface ParallelSearchResult {
  excerpts?: string[];
  title?: string | null;
  url: string;
}

export interface ParallelSearchResponse {
  results?: ParallelSearchResult[];
  search_id?: string;
  session_id?: string;
}
