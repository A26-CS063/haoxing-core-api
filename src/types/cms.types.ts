export interface HeroContent {
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  highlights: string[];
  imageUrl: string;
}

export interface CmsProgramItem {
  id?: string;
  name: string;
  description: string;
  tag: string;
  priceLabel: string;
  priceNote: string;
  features: string[];
}

export interface CmsBrochureItem {
  id?: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  filename: string;
}

export type CmsTutorMode = 'online' | 'offline';

export interface CmsTutorItem {
  id?: string;
  name: string;
  role: string;
  mode: CmsTutorMode;
  photoUrl: string;
  credentials: string[];
}

export interface CmsActivityItem {
  id?: string;
  title: string;
  caption: string;
  imageUrl: string;
}

export interface CmsAlumniStoryItem {
  id?: string;
  name: string;
  achievement: string;
  quote: string;
  coverImageUrl: string;
  slides: string[];
}

export interface CmsTestimonialItem {
  id?: string;
  name: string;
  roleOrProgram: string;
  quote: string;
  imageUrl: string;
}

export interface CmsFaqItem {
  id?: string;
  question: string;
  answer: string;
}

export interface CmsContactInfo {
  address: string;
  whatsapp: string;
  instagram: string;
  tiktok?: string;
}

export interface SiteContentPayload {
  hero: HeroContent;
  programs: CmsProgramItem[];
  brochures: CmsBrochureItem[];
  tutors: CmsTutorItem[];
  activities: CmsActivityItem[];
  alumniStories: CmsAlumniStoryItem[];
  testimonials: CmsTestimonialItem[];
  faqs: CmsFaqItem[];
  contact: CmsContactInfo;
}

export type CmsUploadSection =
  | 'hero'
  | 'programs'
  | 'brochures'
  | 'tutors'
  | 'activities'
  | 'alumniStories'
  | 'testimonials'
  | 'general';

export interface CmsImageUploadResult {
  imageUrl: string;
  url: string;
  publicId: string;
  format: string;
  bytes: number;
  width: number | null;
  height: number | null;
}
