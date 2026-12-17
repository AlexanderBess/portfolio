interface Window {
  signatureLoader?: {
    paint: Promise<void>
    portfolioMounted(): void
  }
}
