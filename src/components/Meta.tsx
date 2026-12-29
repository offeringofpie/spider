import type { ParsedPost } from '../lib/types';

const readTime = (wordCount: number) => {
  const wordsPerMinute = 200;
  const minutes = wordCount / wordsPerMinute;
  if (minutes < 1) {
    const seconds = Math.ceil(minutes * 60);
    return `${seconds} second${seconds !== 1 ? 's' : ''}`;
  }
  const roundedMinutes = Math.ceil(minutes);
  return `${roundedMinutes} minute${roundedMinutes !== 1 ? 's' : ''}`;
};

const wordCount = (count: number) => {
  return `${count.toLocaleString('en-GB')} word${count !== 1 ? 's' : ''}`;
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}/${month}/${day}`;
};

const hostname = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
};

export default function Meta({ post }: { post: ParsedPost }) {
  const domain = hostname(post.url);

  return (
    <div className="meta flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-base-content">
      {domain && <span className="truncate max-w-full">{domain}</span>}
      {post.author && (
        <>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-full">{post.author}</span>
        </>
      )}
      {post.word_count && (
        <>
          <span aria-hidden="true">·</span>
          <span>{wordCount(post.word_count)}</span>
          <span aria-hidden="true">·</span>
          <span>{readTime(post.word_count)} read time</span>
        </>
      )}
      {post.date_published && (
        <>
          <span aria-hidden="true">·</span>
          <time dateTime={post.date_published}>
            {formatDate(post.date_published)}
          </time>
        </>
      )}
      <a
        href={post.url}
        target="_blank"
        rel="noopener noreferrer"
        className="themed-link ms-auto text-base-content underline whitespace-nowrap"
      >
        View original
      </a>
    </div>
  );
}
