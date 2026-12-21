export interface Env {
  DB: D1Database;
  MEDIA: R2Bucket;
  ASSETS: Fetcher;
  APP_NAME?: string;
  ADMIN_USER?: string;
  ADMIN_PASS?: string;
  SESSION_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  IP_HASH_SALT?: string;
  TELEGRAM_BOT_TOKEN?: string;
  TELEGRAM_CHAT_ID?: string;
  MAILGUN_API_KEY?: string;
  MAILGUN_DOMAIN?: string;
  MAILGUN_FROM?: string;
  MAILGUN_REGION?: string;
}

export interface CampaignRow {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  html_content: string;
  cover_image_url: string;
  share_subject: string;
  share_message: string;
  success_message: string;
  referral_goal: number;
  status: 'active' | 'paused';
  expires_at: string | null;
  strict_ip: number;
  only_new_referrals: number;
  social_proof_min: number;
  invitee_benefit: string;
  require_email_verification: number;
  created_at: string;
  updated_at: string;
}

export interface ParticipantRow {
  id: string;
  campaign_id: string;
  name: string;
  email: string;
  email_normalized: string;
  whatsapp: string;
  whatsapp_normalized: string;
  short_code: string;
  status_token: string;
  referred_by_id: string | null;
  referral_counted: number;
  ip_hash: string;
  clicks_count: number;
  referrals_count: number;
  prize_delivered: number;
  prize_delivered_at: string | null;
  email_verified: number;
  verify_token: string | null;
  email_verified_at: string | null;
  created_at: string;
}
