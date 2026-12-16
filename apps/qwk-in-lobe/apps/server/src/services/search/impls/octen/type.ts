export interface OctenSearchParameters {
  count?: number;
  exclude_domains?: string[];
  format?: 'markdown' | 'text';
  full_content?: { enable?: boolean; max_tokens?: number };
  highlight?: { enable?: boolean; max_tokens?: number };
  include_domains?: string[];
  language?: string[];
  query: string;
  result_type?: 'dynamic' | 'standard';
  safesearch?: 'off' | 'strict';
  time_range?: 'd' | 'day' | 'm' | 'month' | 'w' | 'week' | 'y' | 'year';
}

export interface OctenSearchHit {
  authors?: string;
  favicon?: string;
  full_content?: string;
  highlight?: string;
  time_published?: string;
  title?: string;
  url?: string;
}

export interface OctenSearchResponse {
  code?: number;
  data?: {
    query?: string;
    results?: OctenSearchHit[];
  };
  msg?: string;
  request_id?: string;
}
