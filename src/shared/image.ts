export function resolveImageUrl(r2Key: string): string {
  if (r2Key.startsWith("placeholder/")) {
    return `/img/${r2Key.slice("placeholder/".length)}`;
  }
  return `/api/images/${r2Key}`;
}
