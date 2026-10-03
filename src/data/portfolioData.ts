export interface PersonalInfo {
  name: string;
  title: string;
  subTitle: string;
  experienceYears: number;
  location: string;
  email: string;
  telegram: string;
  github: string;
  linkedin: string;
  website: string;
  about: string;
}

export interface Skills {
  frontend: string[];
  architecture: string[];
  toolsAndAI: string[];
}

/** Stable ids — must match the keys under `bento.experience.jobs` in locale files. */
export type JobId = 'emcd' | 'wsender' | 'anketolog' | 'tenzor' | 'crypton' | 'chrono';

export interface JobExperience {
  /** i18n key: role/location/period/achievements live under `bento.experience.jobs.<id>` */
  id: JobId;
  company: string;
  techStack: string[];
  /** Link to a reference/confirmation letter proving this engagement; omit if none on file. */
  recommendationUrl?: string;
}

export interface Education {
  degree: string;
  institution: string;
  location: string;
}

/** Stable ids — must match the keys under `bento.projects.items` in locale files. */
export type ProjectId = 'p2pMarketplace' | 'uiKit' | 'cryptoCard' | 'surveyPlatform' | 'terrainGenerator';

export interface Project {
  /** i18n key: name/description live under `bento.projects.items.<id>` */
  id: ProjectId;
  /** External link; omit for internal/NDA projects. */
  link?: string;
  techStack: string[];
  /** Wide (2-column) card in the bento grid. */
  featured?: boolean;
}

export type InterestIcon = 'camera' | 'compass' | 'gamepad-2';

/** Stable ids — must match the keys under `bento.interests` in locale files. */
export type InterestId = 'photography' | 'traveling' | 'videoGames';

export interface Interest {
  /** i18n key: name/description live in `locales/*.json` under `bento.interests.<id>` */
  id: InterestId;
  icon: InterestIcon;
}

/** Stable ids — must match the keys under `bento.awards` in locale files. */
export type AwardId = 'worldskillsIot';

export interface Award {
  /** i18n key: name/description live in `locales/*.json` under `bento.awards.<id>` */
  id: AwardId;
}

export interface PortfolioData {
  personalInfo: PersonalInfo;
  skills: Skills;
  experience: JobExperience[];
  projects: Project[];
  education: Education[];
  interests: Interest[];
  awards: Award[];
}

export const portfolioData: PortfolioData = {
  personalInfo: {
    name: 'Alex Bessmelcev',
    title: 'Senior Frontend Engineer',
    subTitle: 'Expert in Vue.js, React.js, TypeScript & Robust Frontend Architecture',
    experienceYears: 6,
    location: 'Astana, Kazakhstan (open to relocation and remote work)',
    email: 'alexbessmelcev@gmail.com',
    telegram: '@Alex_Sage',
    github: 'https://github.com/AlexanderBess',
    linkedin: 'https://linkedin.com/in/alex-bessmelcev',
    website: 'https://alex-bes.vercel.app/',
    about:
      'Senior Frontend Engineer with 6+ years of commercial experience building high-load fintech and crypto products. Main stack is Vue 3, Nuxt and TypeScript, with production experience in React and Next.js. Over the last two years, owned the customer-facing part of a P2P cryptocurrency marketplace and the web frontend of a virtual Mastercard payment product, led a full Vue 2 to Vue 3 and Nuxt 3 migration of an enterprise application, and built the shared UI component library used across several teams. Focused on frontend architecture, design systems and performance (Web Vitals, rendering and bundle optimization, SSR), backed by strong quality practices — code reviews, unit and E2E testing, accessibility.',
  },
  skills: {
    frontend: [
      'Vue.js (Vue 2 & Vue 3)',
      'Nuxt.js (3)',
      'React.js',
      'Next.js',
      'TypeScript',
      'JavaScript (ES6+)',
      'Three.js',
      'HTML5/CSS3/SCSS',
      'Tailwind CSS',
      'Bootstrap',
      'BEM',
    ],
    architecture: [
      'Frontend Architecture',
      'Component-Driven Development',
      'WebSockets',
      'REST API',
      'State Management (Pinia, Vuex)',
      'Server-Side Rendering (SSR)',
      'Performance Tuning (Web Vitals)',
    ],
    toolsAndAI: [
      'AI-assisted Development (Claude, Gemini, Cursor)',
      'Vite',
      'Webpack',
      'Git',
      'Storybook',
      'Figma Design System',
      'CI/CD',
      'Agile/Scrum',
      'Vitest',
      'Playwright',
      'Accessibility (WCAG)',
    ],
  },
  experience: [
    {
      id: 'emcd',
      company: 'emcd.io',
      techStack: [
        'Vue 3',
        'Nuxt 3',
        'TypeScript',
        'Pinia',
        'WebSockets',
        'REST API',
        'Storybook',
        'Vite',
        'Webpack',
        'Vitest',
        'Playwright',
        'Figma',
        'CI/CD',
      ],
      recommendationUrl: '/docs/emcd-recommendation.pdf',
    },
    {
      id: 'wsender',
      company: 'WSender',
      techStack: ['React', 'Next.js', 'TypeScript', 'Three.js', 'JavaScript', 'HTML5/CSS3/SCSS', 'Figma', 'Git'],
    },
    {
      id: 'anketolog',
      company: 'Anketolog',
      techStack: ['Vue.js', 'Nuxt.js', 'JavaScript', 'REST API', 'SSR', 'WCAG'],
    },
    {
      id: 'tenzor',
      company: 'Tenzor',
      techStack: ['React.js', 'TypeScript', 'JavaScript', 'REST API', 'Git'],
    },
    {
      id: 'crypton',
      company: 'Crypton Studio',
      techStack: ['Vue 3', 'Nuxt.js', 'TypeScript', 'Web3.js', 'Ethers.js', 'REST API'],
    },
    {
      id: 'chrono',
      company: 'Chrono',
      techStack: ['PHP', 'JavaScript', 'jQuery', 'MySQL', 'NetCat CMS', 'Bootstrap', 'Git'],
    },
  ],
  projects: [
    {
      id: 'p2pMarketplace',
      link: 'https://emcd.io/crypto-p2p/',
      techStack: ['Vue 3', 'TypeScript', 'WebSockets', 'Pinia'],
      featured: true,
    },
    {
      id: 'cryptoCard',
      link: 'https://emcd.io/payment-card/',
      techStack: ['Vue 3', 'TypeScript', 'Pinia', 'Figma'],
    },
    {
      id: 'uiKit',
      techStack: ['Vue 3', 'Storybook', 'Figma'],
    },
    {
      id: 'surveyPlatform',
      link: 'https://anketolog.ru',
      techStack: ['Nuxt.js', 'SSR', 'WCAG'],
    },
    {
      id: 'terrainGenerator',
      link: 'https://github.com/AlexanderBess/ThreeJs',
      techStack: ['Vue 3', 'Three.js', 'Simplex Noise', 'Vite'],
      featured: true,
    },
  ],
  education: [
    {
      degree: "Bachelor's Degree in Information Systems and Technologies in Media Industry",
      institution: 'Siberian State University of Telecommunications and Informatics',
      location: 'Novosibirsk, Russia',
    },
    {
      degree: "Associate's Degree in Programming and Information Systems",
      institution: 'NSU Higher College of Informatics',
      location: 'Novosibirsk, Russia',
    },
  ],
  interests: [
    { id: 'photography', icon: 'camera' },
    { id: 'traveling', icon: 'compass' },
    { id: 'videoGames', icon: 'gamepad-2' },
  ],
  awards: [{ id: 'worldskillsIot' }],
};
