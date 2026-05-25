import { marked } from 'marked'

// Configure marked for safe rendering
marked.setOptions({
  breaks: true,       // single line breaks → <br>
  gfm: true,           // GitHub Flavored Markdown
})

/**
 * Render markdown string to safe HTML.
 * Strips raw HTML from input to prevent XSS.
 */
export function renderMarkdown(text: string): string {
  if (!text) return ''
  // Strip HTML tags from markdown input
  const sanitized = text.replace(/<[^>]*>/g, '')
  return marked.parse(sanitized) as string
}
