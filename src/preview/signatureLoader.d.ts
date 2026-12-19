interface Window {
  signatureLoader?: {
    paint: Promise<void>
    released: Promise<void>
    portfolioMounted(): void
  }
}
