interface Window {
  signatureLoader?: {
    paint: Promise<void>
    waiting: AbortSignal
    portfolioMounted(): void
    labSettled(state: 'ready' | 'fallback'): void
  }
}
