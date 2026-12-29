const embedThemes = ['news-light', 'news-dark'];

const pageEmbedTheme = (): string | null => {
  if (typeof document === 'undefined') {
    return null;
  }
  return document.documentElement.dataset.embedTheme ?? null;
};

export { embedThemes, pageEmbedTheme };
