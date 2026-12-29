const hostname = (url: string): string => {
  return new URL(url).hostname.replace(/^www\./, '');
};

export default function Mirror({ url }: { url: string }) {
  return (
    <p className="mx-auto max-w-3xl mb-6 text-sm text-base-content/70">
      Syndicated copy via{' '}
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="themed-link underline"
      >
        {hostname(url)}
      </a>
    </p>
  );
}
