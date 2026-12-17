import { useRoute, type LocationQuery } from 'vue-router'

export function isDescentEnabled(query: LocationQuery) {
  return import.meta.env.PROD || (query.lab === '1' && query.descent === '1')
}

export function useSectionLink() {
  if (!import.meta.env.DEV) return (hash: string) => hash

  const route = useRoute()
  return (hash: string) => isDescentEnabled(route.query) ? { hash, query: route.query } : hash
}
