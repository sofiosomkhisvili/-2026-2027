export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    } finally {
      document.body.removeChild(textarea);
    }
  }
}

export function buildEntryShareUrl(section: string, slug?: string): string {
  const params = new URLSearchParams();
  if (section && section !== 'home') {
    params.set('section', section);
  }
  if (slug && (section === 'meetings' || section === 'resources' || section === 'page')) {
    params.set('slug', slug);
  }
  const query = params.toString();
  return query ? `${window.location.origin}/?${query}` : `${window.location.origin}/`;
}
