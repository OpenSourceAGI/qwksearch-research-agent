import React, { useEffect, useState } from 'react';
import { useTrendingNews } from '../hooks/useTrendingNews';
import type { TrendingNewsOptions, TrendingTopic } from '../types';

type Props = TrendingNewsOptions & {
  className?: string;
  style?: React.CSSProperties;
  compact?: boolean;
  /** Max trending topics to render (default 8). */
  maxTopics?: number;
  /**
   * When set on a `compact` card, a chevron toggles between the compact
   * topic row and a full topic-by-topic article list, without leaving the
   * card's layout. Ignored outside `compact` mode, which already shows the
   * full list.
   */
  expandable?: boolean;
  /** Max topics to render once expanded (default 15). */
  expandedMaxTopics?: number;
  /** Show each topic's lead article thumbnail image, when available (default true). */
  showImages?: boolean;
  /**
   * Label on the `compact` card. Defaults to "Trending", or "Your Topics"
   * when the server answered with a custom topic list.
   */
  heading?: string;
  /**
   * Render the failure message instead of nothing when the request fails.
   * Off by default so the widget never breaks the page it sits on; an admin
   * or debugging view turns it on to see *why* it is empty.
   */
  showErrors?: boolean;
  /**
   * Controls rendered at the end of the `compact` header, e.g. a settings cog
   * (a button or a menu trigger). Setting it also makes the card
   * self-explanatory: while loading, on failure and when empty it stays on the
   * page and says so, with a Retry button, instead of rendering nothing —
   * otherwise a source that fails would take its own settings control with it
   * and leave the reader no way to pick another.
   */
  headerActions?: React.ReactNode;
};

function ChevronIcon({ up }: { up?: boolean }) {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ transform: up ? 'rotate(180deg)' : undefined, transition: 'transform 150ms ease' }}
    >
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

const styles = {
  root: {
    fontFamily: 'system-ui, sans-serif',
    border: '1px solid #e5e7eb',
    borderRadius: 12,
    padding: 16,
    background: '#fff',
    color: '#111827',
    maxWidth: 640,
  } as React.CSSProperties,
  compactRoot: {
    fontFamily: 'system-ui, sans-serif',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    padding: '10px 14px',
    borderRadius: 8,
  } as React.CSSProperties,
  compactHeaderRow: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } as React.CSSProperties,
  compactHeader: {
    fontSize: 11,
    fontWeight: 600,
    opacity: 0.75,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  } as React.CSSProperties,
  expandToggle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: 'transparent',
    border: 'none',
    padding: 2,
    margin: 0,
    color: 'inherit',
    opacity: 0.6,
    cursor: 'pointer',
  } as React.CSSProperties,
  expandedList: { display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 360, overflowY: 'auto' } as React.CSSProperties,
  topicRow: { display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 2 } as React.CSSProperties,
  topicCard: {
    minWidth: 160,
    maxWidth: 200,
    borderRadius: 8,
    background: 'rgba(255,255,255,0.06)',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
    textDecoration: 'none',
    color: 'inherit',
    overflow: 'hidden',
  } as React.CSSProperties,
  topicCardBody: { padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4 } as React.CSSProperties,
  topicThumb: {
    width: '100%',
    height: 84,
    objectFit: 'cover',
    display: 'block',
  } as React.CSSProperties,
  articleThumb: {
    width: 48,
    height: 48,
    objectFit: 'cover',
    borderRadius: 6,
    flexShrink: 0,
  } as React.CSSProperties,
  fullTopicWithThumb: { display: 'flex', gap: 10, alignItems: 'flex-start' } as React.CSSProperties,
  topicName: {
    fontSize: 12,
    fontWeight: 600,
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  } as React.CSSProperties,
  headline: {
    fontSize: 11,
    opacity: 0.8,
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
  } as React.CSSProperties,
  count: { fontSize: 10, opacity: 0.6 } as React.CSSProperties,
  list: { display: 'flex', flexDirection: 'column', gap: 16 } as React.CSSProperties,
  fullTopic: { display: 'flex', flexDirection: 'column', gap: 6 } as React.CSSProperties,
  fullTopicHeader: { display: 'flex', alignItems: 'baseline', gap: 8 } as React.CSSProperties,
  article: { fontSize: 13 } as React.CSSProperties,
  articleLink: { color: 'inherit', textDecoration: 'none' } as React.CSSProperties,
  error: { color: '#dc2626', fontSize: 13, fontFamily: 'ui-monospace, monospace' } as React.CSSProperties,
  headerActions: { display: 'flex', alignItems: 'center', gap: 4 } as React.CSSProperties,
  status: { fontSize: 12, opacity: 0.7, padding: '6px 0' } as React.CSSProperties,
  statusError: { fontSize: 12, padding: '6px 0', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } as React.CSSProperties,
  statusErrorText: { color: '#dc2626', overflowWrap: 'anywhere' } as React.CSSProperties,
  retryButton: {
    background: 'transparent',
    border: '1px solid currentColor',
    borderRadius: 6,
    color: 'inherit',
    cursor: 'pointer',
    fontSize: 11,
    opacity: 0.8,
    padding: '2px 8px',
  } as React.CSSProperties,
  skeletonRow: { display: 'flex', gap: 10, overflow: 'hidden' } as React.CSSProperties,
  skeletonCard: { minWidth: 160, height: 120, borderRadius: 8, background: 'currentColor', opacity: 0.08 } as React.CSSProperties,
};

/** The most recent thumbnail that actually loaded, shared by every card. */
let lastGoodImage: string | undefined;

/**
 * A thumbnail that survives a broken image. Tries each candidate URL in turn;
 * when they have all failed it goes back to the last image that loaded, and
 * renders nothing if there has been none.
 */
function Thumb({ sources, style }: { sources: Array<string | undefined>; style: React.CSSProperties }) {
  const key = sources.join('\u0000');
  const [failed, setFailed] = useState(0);
  useEffect(() => setFailed(0), [key]);

  const candidates = sources.filter((s): s is string => Boolean(s));
  const src =
    failed < candidates.length ? candidates[failed] : failed === candidates.length ? lastGoodImage : undefined;
  if (!src) return null;

  return (
    <img
      src={src}
      alt=""
      style={style}
      onLoad={() => {
        lastGoodImage = src;
      }}
      onError={() => {
        // Past the candidates the fallback is `lastGoodImage`; if that fails
        // too, forget it and show nothing.
        if (src === lastGoodImage) lastGoodImage = undefined;
        setFailed(failed + 1);
      }}
    />
  );
}

/**
 * The small grey line under a topic: Hacker News points and comments for a
 * hckrnews story, otherwise how many articles matched the topic.
 */
function topicMeta(topic: TrendingTopic): string {
  const lead = topic.articles[0];
  if (lead && (lead.points !== undefined || lead.comments !== undefined)) {
    const parts: string[] = [];
    if (lead.points !== undefined) parts.push(`${lead.points} point${lead.points === 1 ? '' : 's'}`);
    if (lead.comments !== undefined) parts.push(`${lead.comments} comment${lead.comments === 1 ? '' : 's'}`);
    return parts.join(' · ');
  }
  return `${topic.newsCount} article${topic.newsCount === 1 ? '' : 's'}`;
}

function defaultHeading(source: string | undefined): string {
  if (source === 'hckrnews') return 'Hacker News';
  if (source === 'hckr') return 'hckr news';
  if (source === 'current-events') return 'Current Events';
  if (source === 'custom_topics') return 'Your Topics';
  return 'Trending';
}

function ArticleLine({ article, showImage }: { article: TrendingTopic['articles'][number]; showImage?: boolean }) {
  return (
    <div style={{ ...styles.article, ...(showImage && article.imageUrl ? styles.fullTopicWithThumb : {}) }}>
      {showImage && article.imageUrl && <Thumb sources={[article.imageUrl]} style={styles.articleThumb} />}
      <div>
        {article.url ? (
          <a href={article.url} target="_blank" rel="noreferrer" style={styles.articleLink}>
            {article.title}
          </a>
        ) : (
          article.title
        )}
        {article.source && <span style={{ opacity: 0.6 }}> &middot; {article.source}</span>}
        {article.discussionUrl && (
          <a
            href={article.discussionUrl}
            target="_blank"
            rel="noreferrer"
            style={{ ...styles.articleLink, opacity: 0.6 }}
          >
            {' '}
            &middot; {article.comments ?? 0} comment{article.comments === 1 ? '' : 's'}
          </a>
        )}
      </div>
    </div>
  );
}

function TopicArticleList({ topic, showImages }: { topic: TrendingTopic; showImages: boolean }) {
  return (
    <div style={styles.fullTopic}>
      <div style={styles.fullTopicHeader}>
        <strong>{topic.topic}</strong>
        <span style={styles.count}>{topicMeta(topic)}</span>
      </div>
      {topic.articles.length === 0 ? (
        <div style={{ ...styles.article, opacity: 0.6 }}>No headlines right now.</div>
      ) : (
        topic.articles.slice(0, 5).map((article, i) => (
          <ArticleLine key={article.url ?? i} article={article} showImage={showImages} />
        ))
      )}
    </div>
  );
}

/**
 * Trending news widget. Requires `apiEndpoint` pointing at a deployed
 * instance of the bundled Cloudflare Worker (`worker/index.ts`) — renders
 * nothing when it's not configured, still loading, or errored, so it never
 * disrupts the layout it's dropped into. The exception is a `compact` card
 * given `headerActions`, which stays visible and shows loading, error and
 * empty states.
 */
export function TrendingNews(props: Props) {
  const {
    className,
    style,
    compact,
    maxTopics = 8,
    expandable,
    expandedMaxTopics = 15,
    showImages = true,
    heading,
    showErrors,
    headerActions,
    ...options
  } = props;
  const { data, loading, error, retry } = useTrendingNews(options);
  const [expanded, setExpanded] = useState(false);

  if (!options.apiEndpoint) return null;

  // With `headerActions` the card stays put through loading and failure (see
  // the prop's docs); without them it keeps its old "render nothing" contract.
  const managed = Boolean(compact && headerActions);

  if (!managed) {
    if (loading && !data) return null;
    if (error) {
      return showErrors ? (
        <div role="alert" className={className} style={{ ...styles.compactRoot, ...style, ...styles.error }}>
          {error.message}
        </div>
      ) : null;
    }
    if (!data || data.topics.length === 0) {
      return showErrors && data ? (
        <div className={className} style={{ ...styles.compactRoot, ...style, opacity: 0.7, fontSize: 13 }}>
          The endpoint answered with no topics.
        </div>
      ) : null;
    }
  }

  const topics = data ? data.topics.slice(0, maxTopics) : [];


  if (compact) {
    const hasTopics = topics.length > 0;
    const showExpanded = Boolean(expandable && expanded && hasTopics);
    const expandedTopics = showExpanded && data ? data.topics.slice(0, expandedMaxTopics) : [];
    const failed = managed && error;

    let body: React.ReactNode;
    if (failed) {
      body = (
        <div role="alert" style={styles.statusError}>
          <span style={styles.statusErrorText}>Couldn&apos;t load news: {error.message}</span>
          <button type="button" onClick={retry} style={styles.retryButton}>
            Retry
          </button>
        </div>
      );
    } else if (managed && !data) {
      body = (
        <div role="status" aria-live="polite" aria-busy="true">
          <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
            Loading news…
          </span>
          <div aria-hidden="true" style={styles.skeletonRow}>
            <div style={styles.skeletonCard} />
            <div style={styles.skeletonCard} />
            <div style={styles.skeletonCard} />
          </div>
        </div>
      );
    } else if (!hasTopics) {
      body = <div style={styles.status}>No headlines right now.</div>;
    } else if (showExpanded) {
      body = (
        <div style={styles.expandedList}>
          {expandedTopics.map((topic, i) => (
            <TopicArticleList key={`${topic.topic}-${i}`} topic={topic} showImages={showImages} />
          ))}
        </div>
      );
    } else {
      // A list whose provider sends no images at all (hckr news) must not
      // borrow the last image that loaded for a different provider.
      const anyImages = topics.some((t) => t.articles.some((a) => a.imageUrl));
      body = (
        <div style={styles.topicRow}>
          {topics.map((topic, i) => {
            const lead = topic.articles[0];
            // Every headline's image, lead first: if the lead's fails the card
            // moves on to the next, then to the last one that loaded.
            const thumbs = showImages && anyImages ? topic.articles.map((a) => a.imageUrl) : [];
            // A custom topic can come back with nothing — render it as a
            // plain card rather than an anchor with no href.
            const Card = lead?.url ? 'a' : 'div';
            const linkProps = lead?.url
              ? ({ href: lead.url, target: '_blank', rel: 'noreferrer' } as const)
              : {};
            return (
              <Card key={`${topic.topic}-${i}`} {...linkProps} style={styles.topicCard}>
                {thumbs.length > 0 && <Thumb sources={thumbs} style={styles.topicThumb} />}
                <div style={styles.topicCardBody}>
                  <div style={styles.topicName}>{topic.topic}</div>
                  {lead ? (
                    <div style={styles.headline}>{lead.title}</div>
                  ) : (
                    <div style={{ ...styles.headline, opacity: 0.5 }}>No headlines right now.</div>
                  )}
                  <div style={styles.count}>{topicMeta(topic)}</div>
                </div>
              </Card>
            );
          })}
        </div>
      );
    }

    return (
      <div className={className} style={{ ...styles.compactRoot, ...style }}>
        <div style={styles.compactHeaderRow}>
          <div style={styles.compactHeader}>
            {heading ?? defaultHeading(data?.source ?? options.source)}
          </div>
          <div style={styles.headerActions}>
            {headerActions}
            {expandable && hasTopics && !failed && (
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                aria-expanded={showExpanded}
                aria-label={showExpanded ? 'Collapse trending news' : 'Expand trending news'}
                style={styles.expandToggle}
              >
                <ChevronIcon up={showExpanded} />
              </button>
            )}
          </div>
        </div>

        {body}
      </div>
    );
  }

  return (
    <div className={className} style={{ ...styles.root, ...styles.list, ...style }}>
      {topics.map((topic, i) => (
        <TopicArticleList key={`${topic.topic}-${i}`} topic={topic} showImages={showImages} />
      ))}
    </div>
  );
}
