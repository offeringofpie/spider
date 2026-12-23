const embedLight = 'news-light';
const embedThemes = [embedLight, 'news-dark'];

const pageEmbedTheme = (): string | null => {
  if (typeof document === 'undefined') {
    return null;
  }
  return document.documentElement.dataset.embedTheme ?? null;
};

export { embedLight, embedThemes, pageEmbedTheme };
