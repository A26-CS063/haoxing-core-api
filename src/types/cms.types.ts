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

export type CmsTutorMode = 'online' | 'offline';

export interface CmsTutorItem {
  id?: string;
  name: string;
  mode: CmsTutorMode;
  credentials: string[];
}

export interface CmsContactInfo {
  address: string;
  whatsapp: string;
  instagram: string;
}

export interface SiteContentPayload {
  hero: HeroContent;
  programs: CmsProgramItem[];
  tutors: CmsTutorItem[];
  contact: CmsContactInfo;
}

export type CmsUploadSection = 'hero' | 'programs' | 'tutors' | 'general';

export interface CmsImageUploadResult {
  url: string;
  publicId: string;
  format: string;
  bytes: number;
  width: number | null;
  height: number | null;
}
