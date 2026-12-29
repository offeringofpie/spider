import { useState, useEffect } from 'react';
import type { ParsedPost } from '../lib/types';
import Meta from './Meta';

type Props = {
  post: ParsedPost;
  image: string | null;
};

const dekPrefix = 60;

const leadText = (html: string) => {
  const paragraph = html.match(/<p[\s>][\s\S]*?<\/p>/i)?.[0] ?? '';
  return paragraph.replace(/<[^>]*>|&[#\w]+;/g, ' ');
};

const comparable = (text: string) => {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
};

const repeatsLead = (dek: string, html: string) => {
  const opening = comparable(dek).slice(0, dekPrefix);
  return comparable(leadText(html)).startsWith(opening);
};

const stripSiteSuffix = (title: string, url: string) => {
  const match = title.match(/^(.*?)\s+[-|–—]\s+([^-|–—]+)$/);
  if (!match) {
    return title;
  }

  const normalise = (s: string) => {
    return s.toLowerCase().replace(/[^a-z0-9]/g, '');
  };

  try {
    const host = normalise(new URL(url).hostname.replace(/^www\./, ''));
    const suffix = normalise(match[2]);
    return suffix && host.includes(suffix) ? match[1] : title;
  } catch {
    return title;
  }
};

export default function Masthead({ post, image }: Props) {
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [post.url]);

  const leadImageUrl = imageFailed ? null : image;
  const title = post.title ? stripSiteSuffix(post.title, post.url) : '';
  const dek = post.dek || post.excerpt;
  const showDek = dek && !repeatsLead(dek, post.content);

  if (!leadImageUrl) {
    return (
      <div className="relative max-w-4xl mx-auto px-4 pt-10">
        <h1
          id="article-title"
          className="font-semibold tracking-tight text-3xl md:text-4xl text-base-content mb-4"
        >
          {title}
        </h1>
        <div className="mb-6">
          <Meta post={post} />
        </div>
      </div>
    );
  }

  return (
    <div className="masthead w-full">
      <div
        className="hero-backdrop inset-0 absolute max-w-full -z-1 bg-cover bg-center"
        style={{ backgroundImage: `url(${JSON.stringify(leadImageUrl)})` }}
      />

      <div className="relative max-w-4xl mx-auto px-4 pt-10 pb-4 flex flex-col md:flex-row gap-8 items-start">
        <img
          src={leadImageUrl}
          alt=""
          fetchPriority="high"
          decoding="async"
          onError={() => setImageFailed(true)}
          className="cover w-full md:w-1/2 rounded-xl shadow-2xl object-cover shrink-0"
        />

        <div className="flex-1 text-base-content min-w-0">
          <h1
            id="article-title"
            className="font-semibold tracking-tight text-2xl md:text-3xl drop-shadow-lg mb-4"
          >
            {title}
          </h1>
          {showDek && (
            <p
              id="article-dek"
              className="text-sm line-clamp-3"
            >
              {dek}
            </p>
          )}
        </div>
      </div>

      <div className="relative max-w-4xl mx-auto px-4 pb-4">
        <Meta post={post} />
      </div>
    </div>
  );
}
