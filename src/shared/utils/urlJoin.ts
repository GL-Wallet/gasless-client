/**
 * Joins URL parts with exactly one `/` between them. `VITE_API_BASE_URL` is set
 * with a trailing slash (e.g. "https://api.example/"), and a plain join gave
 * "https://api.example//api", which the staging API answers with 404.
 * An empty first part keeps the result origin-relative ("/api").
 */
export function urlJoin(...args: unknown[]): string {
  const parts = args.map(String)
  const last = parts.length - 1
  return parts
    .map((part, i) => {
      let p = part
      if (i > 0)
        p = p.replace(/^\/+/, '')
      if (i < last)
        p = p.replace(/\/+$/, '')
      return p
    })
    .join('/')
}
