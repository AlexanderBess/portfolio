import { useRoute, type LocationQuery } from 'vue-router'

export function isDescentPreview(query: LocationQuery) {
  return import.meta.env.DEV && query.lab === '1' && query.descent === '1'
}

export function useSectionLink() {
  if (!import.meta.env.DEV) return (hash: string) => hash

  const route = useRoute()
  return (hash: string) => isDescentPreview(route.query) ? { hash, query: route.query } : hash
}
