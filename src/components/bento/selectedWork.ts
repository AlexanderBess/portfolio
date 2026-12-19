interface Project {
  id: 'emcd' | 'momento' | 'nexus'
  name: string
  embeddedWordmark?: boolean
  description: string
  keywords: string[]
  accentColor: string
  ink: string
  border: string
  background: string
  footerScrim?: string
  details: {
    technologies?: string[]
    focus?: string[]
    modules: { key: string; level: number }[]
    blueprint: string
    logo?: string
    theme?: {
      border: string
      glow: string
      surface: string
      section: string
      rule: string
      accent: string
      caption: string
    }
  }
}

export type { Project }

export function workAsset(file: string) {
  return import.meta.env.BASE_URL + 'between-dimensions/selected-work/' + file
}

export const projects: Project[] = [
  {
    "id": "emcd",
    "name": "EMCD",
    "embeddedWordmark": true,
    "description": "Digital\nFinance\nPlatform",
    "keywords": [
      "Web",
      "Fintech",
      "B2B",
      "Exchange"
    ],
    "accentColor": "#c1a8f5",
    "ink": "#f7f3fb",
    "border": "#594b70",
    "background": "emcd-identity.webp",
    "details": {
      "technologies": [
        "Vue 3",
        "TypeScript",
        "Nuxt",
        "Node.js",
        "REST / WS",
        "Pinia",
        "Jest",
        "Playwright"
      ],
      "modules": [
        {
          "key": "wallet",
          "level": 25
        },
        {
          "key": "exchange",
          "level": 39
        },
        {
          "key": "p2p",
          "level": 53
        },
        {
          "key": "payments",
          "level": 67
        },
        {
          "key": "b2b",
          "level": 81
        }
      ],
      "blueprint": "emcd-blueprint.webp",
      "logo": "emcd-wordmark.png"
    }
  },
  {
    "id": "momento",
    "name": "MOMENTO",
    "description": "Creative\nExperiences",
    "keywords": [
      "Photography",
      "Photobooks",
      "Prints",
      "Games"
    ],
    "accentColor": "#713c52",
    "ink": "#502a3e",
    "border": "#a7868d",
    "footerScrim": "linear-gradient(to top,rgba(240,230,219,.98),rgba(240,230,219,.92) 60%,rgba(240,230,219,0))",
    "background": "momento-identity.webp",
    "details": {
      "theme": {
        "border": "#896377",
        "glow": "#46283b",
        "surface": "#221c24",
        "section": "#f0d7dd",
        "rule": "#775867",
        "accent": "#d5a9ba",
        "caption": "#baaab5"
      },
      "technologies": [
        "Vue 3",
        "Nuxt",
        "TypeScript",
        "CSS",
        "WebGL (prototype)"
      ],
      "modules": [
        {
          "key": "photography",
          "level": 18
        },
        {
          "key": "photobooks",
          "level": 40
        },
        {
          "key": "printing",
          "level": 63
        },
        {
          "key": "games",
          "level": 86
        }
      ],
      "blueprint": "momento-blueprint.webp"
    }
  },
  {
    "id": "nexus",
    "name": "NEXUS",
    "description": "AI Agent\nOrchestrator",
    "keywords": [
      "Agents",
      "Workflows",
      "Orchestration"
    ],
    "accentColor": "#99b8ef",
    "ink": "#f1f5fb",
    "border": "#455970",
    "background": "nexus-identity.webp",
    "details": {
      "theme": {
        "border": "#526d97",
        "glow": "#213c5c",
        "surface": "#172333",
        "section": "#d7e7fb",
        "rule": "#405878",
        "accent": "#9dbfe8",
        "caption": "#aac0dc"
      },
      "focus": [
        "AI Agents",
        "Workflows",
        "Context",
        "Tooling"
      ],
      "modules": [
        {
          "key": "planning",
          "level": 22
        },
        {
          "key": "agents",
          "level": 42
        },
        {
          "key": "orchestration",
          "level": 58
        },
        {
          "key": "execution",
          "level": 82
        }
      ],
      "blueprint": "nexus-blueprint.webp"
    }
  }
]
