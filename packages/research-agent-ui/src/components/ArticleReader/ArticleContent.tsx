/**
 * @fileoverview Renders the full extracted article body including the source URL link, citation info, word count, and the Lexical rich-text viewer with optional text-highlight mode.
 */
'use client';

import React from 'react';
import { Article } from '../../types/research';
import LexicalArticleViewer from './LexicalArticleViewer';
import type { ArticleOutlineItem } from './articleOutline';

interface ArticleContentProps {
  article: Article;
  isHighlightMode: boolean;
  fontScale?: number;
  onOutlineChange?: (items: ArticleOutlineItem[]) => void;
}

const ArticleContent: React.FC<ArticleContentProps> = ({ article, isHighlightMode, fontScale = 1, onOutlineChange }) => {
  return (
    // Parent panel supplies the overflow-y-auto scroll region; keep this column
    // min-h-0 so long extracted HTML can shrink inside that flex child.
    <div className="min-h-0 pt-2">
      <div>
        {/* Title and Favorite Button */}
        <div className="flex items-start justify-between mb-2"></div>

        {/* Citation Information */}
        {article.cite && (
          <div
            className="mb-3 text-sm text-muted-foreground"
            dangerouslySetInnerHTML={{ __html: article.cite }}
          />
        )}

        {/* Metadata */}
        <div className="mb-3 text-xs text-muted-foreground space-y-1">
          {article.word_count && (
            <p>
              <span className="font-semibold">Words:</span>{' '}
              {article.word_count.toLocaleString()}
            </p>
          )}
        </div>

        {/* Extracted article body — scroll is owned by the panel's article region */}
        <div id="article-content" className="min-h-0">
          <LexicalArticleViewer
            html={article.html || ''}
            isHighlightMode={isHighlightMode}
            fontScale={fontScale}
            onOutlineChange={onOutlineChange}
          />
        </div>
      </div>
    </div>
  );
};

export default ArticleContent;
