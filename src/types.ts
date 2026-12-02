export interface JobCategory {
  id: string;
  name: string;
  slug: string;
  icon: string;
  display_order: number;
  job_count?: number;
}

export interface Location {
  id: string;
  name: string;
  slug: string;
  province: string;
  display_order: number;
  job_count?: number;
}

export interface Job {
  id: string;
  title: string;
  slug: string;
  company_name: string;
  company_logo_url: string | null;
  category_id: string;
  category_name?: string;
  category_slug?: string;
  location_id: string;
  location_name?: string;
  location_slug?: string;
  location_province?: string;
  city?: string | null;
  additional_districts?: string[];
  additional_district_names?: string[];
  is_all_island?: boolean;
  employment_type: 'Full-Time' | 'Part-Time' | 'Contract' | 'Internship' | 'Temporary';
  workplace_type: 'On-site' | 'Remote' | 'Hybrid';
  salary_min: number | null;
  salary_max: number | null;
  salary_label?: string | null;
  salary_currency: string;
  salary_visible: number | boolean;
  description: string;
  responsibilities: string;
  requirements: string;
  experience_level: string;
  application_method: 'portal' | 'whatsapp' | 'email' | 'mixed' | string;
  career_url: string | null;
  whatsapp_number: string | null;
  contact_email: string | null;
  external_instructions: string | null;
  deadline: string | null;
  featured: number | boolean;
  status: 'draft' | 'pending' | 'pending_approval' | 'published' | 'rejected' | 'expired' | 'archived' | 'cancelled';
  views_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
  // Referrer CRM tracking fields
  referred_by_id?: string | null;
  referred_by_name?: string | null;
  referred_by_email?: string | null;
  referrer_id?: string | null;
  referrer_name?: string | null;
  referral_link_id?: string | null;
  referral_code?: string | null;
  referral_campaign_name?: string | null;
  referral_commission_lkr?: number;
  referral_status?: 'pending' | 'approved' | 'rejected' | null;
  rejection_reason?: string | null;
  poster_url?: string | null;
  image_url?: string | null;
  is_verified?: boolean;
  // Paid Advertisement & Referrer Commission Controls
  ad_type?: 'free' | 'paid';
  ad_payment_status?: 'not_applicable' | 'pending' | 'paid' | 'refunded';
  commission_amount_lkr?: number;
  commission_status?: 'not_eligible' | 'pending_payment' | 'pending' | 'credited' | 'reversed';
  commission_tx_id?: string | null;
  commission_approved_by?: string | null;
  commission_approved_at?: string | null;
  commission_credited_at?: string | null;
  commission_reversal_reason?: string | null;
  commission_reversed_reason?: string | null;
  call_centre_contact_id?: string | null;
  job_code?: string | null;
  contact_phone?: string | null;
  // Real-time deduplicated job analytics & Admin-controlled sharing flags
  unique_views_count?: number;
  apply_clicks_count?: number;
  unique_apply_clicks_count?: number;
  qr_scans_count?: number;
  unique_qr_scans_count?: number;
  referral_visits_count?: number;
  share_analytics_with_submitter?: boolean;
  share_analytics_with_referrer?: boolean;
  // Duplicate-Job Detection & Admin Review Fields
  is_flagged_duplicate?: boolean;
  duplicate_review_status?: 'pending_review' | 'confirmed_duplicate' | 'cleared' | null;
  duplicate_of_job_id?: string | null;
  duplicate_match_score?: number | null;
  duplicate_match_reasons?: string[];
  duplicate_matched_snapshot?: DuplicateMatchedJobSnapshot | null;
  assignment_history?: JobAssignmentHistoryItem[];
}

export interface JobAssignmentHistoryItem {
  action: 'assigned' | 'changed' | 'removed';
  previous_referrer_id?: string | null;
  previous_referrer_name?: string | null;
  new_referrer_id?: string | null;
  new_referrer_name?: string | null;
  assigned_by: string;
  assigned_at: string;
  note?: string;
}

export interface DuplicateMatchedJobSnapshot {
  id: string;
  entity_type?: 'job' | 'ad_request';
  reference_code?: string | null;
  title: string;
  company_name: string;
  location_name?: string | null;
  city?: string | null;
  description_excerpt?: string | null;
  status: string;
  referrer_id?: string | null;
  referrer_name?: string | null;
  whatsapp_number?: string | null;
  contact_email?: string | null;
  career_url?: string | null;
  created_at: string;
}

export type TrafficSourceChannel =
  | 'google'
  | 'whatsapp'
  | 'facebook'
  | 'instagram'
  | 'linkedin'
  | 'tiktok'
  | 'youtube'
  | 'social_other'
  | 'referral_link'
  | 'qr_code'
  | 'direct'
  | 'other_web';

export interface AnalyticsEvent {
  id: string;
  event_type: 'visit' | 'search' | 'job_view' | 'job_apply_click' | 'qr_scan';
  visitor_hash: string;
  is_unique_daily: boolean;
  is_unique_entity: boolean;
  date_key: string; // YYYY-MM-DD
  week_key: string; // YYYY-Wnn
  month_key: string; // YYYY-MM
  source_channel: TrafficSourceChannel;
  referrer_host?: string | null;
  path?: string | null;
  search_term?: string | null;
  job_id?: string | null;
  job_title?: string | null;
  job_company?: string | null;
  apply_channel?: 'whatsapp' | 'email' | 'portal' | null;
  qr_id?: string | null;
  qr_code?: string | null;
  referral_code?: string | null;
  created_at: string;
}

export interface QrCampaign {
  id: string;
  code: string;
  title: string;
  target_type: 'homepage' | 'job' | 'custom';
  target_path: string;
  job_id?: string | null;
  job_title?: string | null;
  total_scans: number;
  unique_scans: number;
  is_active: boolean;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface ReferralLink {
  id: string;
  code: string;
  referrer_id: string;
  referrer_name: string;
  referrer_email: string;
  campaign_name: string;
  target_path: string;
  is_active: boolean;
  total_clicks: number;
  unique_clicks: number;
  submissions_count: number;
  approved_count: number;
  created_at: string;
  updated_at: string;
}

export interface ReferralClick {
  id: string;
  referral_link_id: string;
  referral_code: string;
  referrer_id: string;
  visitor_hash: string;
  is_unique: boolean;
  date_key: string;
  created_at: string;
}

export interface ReferralPolicySettings {
  id: string;
  earnings_enabled: boolean;
  commission_rate_lkr: number;
  qualifying_event: 'job_approved' | 'paid_package_only';
  updated_at: string;
  updated_by?: string | null;
}

export interface AdRequestFile {
  id: string;
  request_id: string;
  file_type: 'poster' | 'logo' | 'supporting' | 'completed_poster';
  original_filename: string;
  storage_filename: string;
  mime_type: string;
  file_size: number;
  file_url?: string | null;
  created_at: string;
}

export interface PosterVersion {
  id: string;
  request_id: string;
  version_number: number;
  file_path: string;
  file_url?: string | null;
  notes: string | null;
  created_by_user_id: string;
  created_by_name?: string;
  created_at: string;
}

export type EmployerPackageType = 'free_web' | 'social_1000' | 'featured_2400';

export interface EmployerPackageOption {
  id: EmployerPackageType;
  name: string;
  shortLabel: string;
  priceLkr: number;
  priceDisplay: string;
  badge?: string;
  description: string;
  features: string[];
  includesFreePoster: boolean;
  includesSocialShare: boolean;
  includesFeaturedTargetReach: boolean;
}

export interface AdRequest {
  id: string;
  reference_no: string;
  reference_code?: string;
  package_type?: EmployerPackageType;
  package_name?: string;
  package_price_lkr?: number;
  has_poster: number | boolean;
  poster_url?: string | null;
  employer_name: string;
  company_name?: string;
  contact_person: string;
  email: string;
  phone: string;
  whatsapp?: string | null;
  job_title: string;
  category_id: string | null;
  category_name?: string;
  location: string;
  city?: string | null;
  workplace_type?: 'On-site' | 'Remote' | 'Hybrid';
  additional_districts?: string[];
  additional_district_names?: string[];
  is_all_island?: boolean;
  employment_type: string | null;
  salary_info: string | null;
  job_description: string;
  responsibilities: string | null;
  requirements: string | null;
  experience_required: string | null;
  application_deadline: string | null;
  preferred_publish_date: string | null;
  application_url: string | null;
  poster_whatsapp: string | null;
  poster_email: string | null;
  brand_colors: string | null;
  design_instructions: string | null;
  additional_instructions: string | null;
  terms_accepted: number | boolean;
  status:
    | 'pending_review'
    | 'awaiting_payment'
    | 'approved'
    | 'in_progress'
    | 'ready_to_publish'
    | 'completed'
    | 'rejected'
    | 'cancelled';
  payment_status: 'unpaid' | 'pending_verification' | 'paid' | 'refunded' | 'waived';
  payment_reference: string | null;
  payment_notes: string | null;
  assigned_to_user_id: string | null;
  assigned_to_name?: string | null;
  internal_notes: string | null;
  created_at: string;
  updated_at: string;
  files?: AdRequestFile[];
  poster_versions?: PosterVersion[];
  // Referral Attribution Fields
  referral_link_id?: string | null;
  referral_code?: string | null;
  referral_campaign_name?: string | null;
  referrer_id?: string | null;
  referrer_name?: string | null;
  referrer_email?: string | null;
  referral_status?: 'pending' | 'approved' | 'rejected' | null;
  referral_commission_lkr?: number | null;
  ad_type?: 'free' | 'paid';
  ad_payment_status?: 'not_applicable' | 'pending' | 'paid' | 'refunded';
  commission_amount_lkr?: number;
  commission_status?: 'not_eligible' | 'pending_payment' | 'pending' | 'credited' | 'reversed';
  commission_tx_id?: string | null;
  commission_approved_by?: string | null;
  commission_approved_at?: string | null;
  commission_credited_at?: string | null;
  commission_reversal_reason?: string | null;
  commission_reversed_reason?: string | null;
  published_job_id?: string | null;
  share_analytics_with_submitter?: boolean;
  share_analytics_with_referrer?: boolean;
  // Duplicate-Job Detection & Admin Review Fields
  is_flagged_duplicate?: boolean;
  duplicate_review_status?: 'pending_review' | 'confirmed_duplicate' | 'cleared' | null;
  duplicate_of_job_id?: string | null;
  duplicate_match_score?: number | null;
  duplicate_match_reasons?: string[];
  duplicate_matched_snapshot?: DuplicateMatchedJobSnapshot | null;
}

export type AdminPermissionKey =
  | 'dashboard'
  | 'jobs'
  | 'jobs.create'
  | 'jobs.edit'
  | 'jobs.publish'
  | 'jobs.verify'
  | 'jobs.delete'
  | 'blog'
  | 'analytics'
  | 'referrers'
  | 'call_centre'
  | 'finance_withdrawals'
  | 'categories'
  | 'requests'
  | 'messages'
  | 'community'
  | 'users'
  | 'activity';

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  category: string;
  cover_image_url: string | null;
  author_name: string;
  author_role?: string | null;
  read_time_minutes: number;
  status: 'draft' | 'published';
  views_count: number;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export type UserRole =
  | 'super_admin'
  | 'admin'
  | 'referrer'
  | 'call_agent'
  | 'visitor'
  | string;

export interface CustomRole {
  id: string;
  name: string;
  slug: string;
  portal: 'admin' | 'referrer' | 'staff001';
  description: string;
  permissions: AdminPermissionKey[];
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommunityCardConfig {
  id: string;
  platform: 'whatsapp_community' | 'whatsapp_channel' | 'facebook_page' | string;
  title: string;
  audience_count: string;
  button_text: string;
  url: string;
  enabled: boolean;
}

export interface CommunitySettings {
  id: string;
  enabled: boolean;
  animate_enabled: boolean;
  headline: string;
  description: string;
  marketing_highlight: string;
  total_count: number;
  total_suffix: string;
  total_label: string;
  cta_text: string;
  cta_url: string;
  cards: CommunityCardConfig[];
  updated_at: string;
}

export interface AdminUser {
  id: string;
  username: string;
  email: string;
  full_name: string;
  role: 'super_admin' | 'admin' | 'referrer' | 'call_agent' | string;
  role_name?: string | null;
  portal_access?: 'admin' | 'referrer' | 'staff001';
  permissions?: AdminPermissionKey[];
  must_change_password?: boolean;
  is_active: boolean;
  account_status?: 'active' | 'deactivated' | 'suspended';
  phone?: string | null;
  // Call Centre Agent Specific Fields
  agent_code?: string | null;
  first_assigned_at?: string | null;
  eligibility_status?: 'not_eligible' | 'eligible';
  eligibility_confirmed_by_admin?: boolean;
  eligibility_confirmed_at?: string | null;
  approved_earnings_lkr?: number;
  eligibility_approved?: boolean;
  eligibility_approved_at?: string | null;
  eligibility_approved_by?: string | null;
  monthly_salary_package_lkr?: number;
  available_balance_lkr?: number;
  locked_balance_lkr?: number;
  // Referrer & Agent Bank & CRM Fields
  bank_name?: string | null;
  branch_name?: string | null;
  account_holder?: string | null;
  account_number?: string | null;
  bank_branch?: string | null;
  bank_account_name?: string | null;
  bank_account_no?: string | null;
  bank_updated_at?: string | null;
  total_referrals_approved?: number;
  total_earned_lkr?: number;
  total_paid_lkr?: number;
  last_login?: string | null;
  created_at?: string;
  updated_at?: string;
}

export type WithdrawalStatus =
  | 'pending'
  | 'under_review'
  | 'approved'
  | 'processing'
  | 'paid'
  | 'rejected';

export interface ReferrerPayout {
  id: string;
  request_no?: string;
  user_id?: string;
  user_name?: string;
  username?: string;
  user_role?: 'referrer' | 'call_agent';
  user_type?: 'referrer' | 'call_agent';
  referrer_id: string;
  referrer_name: string;
  referrer_email: string;
  amount_lkr: number;
  jobs_count: number;
  bank_name: string;
  branch_name: string;
  account_holder: string;
  account_number: string;
  bank_branch?: string;
  bank_account_name?: string;
  bank_account_no?: string;
  status: WithdrawalStatus;
  payment_reference: string | null;
  receipt_url?: string | null;
  notes: string | null;
  admin_notes?: string | null;
  transaction_id?: string | null;
  balance_locked?: boolean;
  requested_at: string;
  processed_at: string | null;
  processed_by?: string | null;
}

export interface CompanyContactAssignmentHistoryItem {
  agent_id: string;
  agent_name: string;
  assigned_by: string;
  assigned_at: string;
  note?: string;
}

export interface CompanyContact {
  id: string;
  company_name: string;
  employer_contact_person?: string | null;
  contact_number: string;
  email_address?: string | null;
  vacancy_title: string;
  related_vacancy_url?: string | null;
  related_job_id?: string | null;
  referrer_id?: string | null;
  referrer_name?: string | null;
  contact_source: 'Manual Entry' | 'Referrer Submission' | 'Approved Job Vacancy' | 'Employer Ad Request' | string;
  admin_notes?: string | null;
  assignment_status:
    | 'unassigned'
    | 'assigned'
    | 'called'
    | 'follow_up'
    | 'converted_paid_ad'
    | 'not_interested';
  assigned_agent_id?: string | null;
  assigned_agent_name?: string | null;
  assigned_at?: string | null;
  assignment_history?: CompanyContactAssignmentHistoryItem[];
  latest_call_status?: string | null;
  latest_call_outcome?: CallOutcomeOption | null;
  latest_q1_answer?: MandatoryQuestion1Option | null;
  latest_q2_answer?: MandatoryQuestion2Option | null;
  conversion_confirmed_by_admin?: boolean;
  conversion_confirmed_at?: string | null;
  date_added: string;
  updated_at: string;
}

export type CallOutcomeOption =
  | 'Call Answered'
  | 'No Answer'
  | 'Number Busy'
  | 'Wrong Number'
  | 'Call Back Later'
  | 'Employer Interested in Paid Ad'
  | 'Employer Agreed to Paid Advertisement'
  | 'Payment Pending'
  | 'Follow-up Needed'
  | 'Not Interested'
  | 'Vacancy Already Closed';

export type MandatoryQuestion1Option =
  | 'Yes'
  | 'No'
  | 'Interested / Pending Decision';

export type MandatoryQuestion2Option =
  | 'Yes'
  | 'No'
  | 'Requested More Information'
  | 'Follow-up Required';

export interface AgentCallReport {
  id: string;
  contact_id: string;
  company_name: string;
  contact_number: string;
  vacancy_title: string;
  related_vacancy_url?: string | null;
  agent_id: string;
  agent_name: string;
  agent_code?: string;
  call_date_time: string;
  call_status: 'Completed' | 'No Answer' | 'Busy / Line Engaged' | 'Invalid Number' | 'Follow-up Scheduled';
  call_duration?: string | null;
  call_outcome: CallOutcomeOption;
  mandatory_q1_accepted_paid_ad: MandatoryQuestion1Option;
  mandatory_q2_willing_to_publish_paid_ad: MandatoryQuestion2Option;
  agent_comments: string;
  follow_up_date?: string | null;
  admin_feedback?: string | null;
  conversion_status:
    | 'not_converted'
    | 'pending_admin_verification'
    | 'confirmed'
    | 'rejected';
  confirmed_by_admin?: string | null;
  confirmed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CallCentrePolicySettings {
  id: string;
  required_conversions: number; // default 30
  required_service_days: number; // default 30 (1 full month)
  min_withdrawal_lkr: number; // default 500
  referrer_paid_ad_commission_lkr: number; // default 500
  updated_at: string;
  updated_by?: string | null;
}

export interface FinancialTransaction {
  id: string;
  user_id: string;
  user_name: string;
  user_role: 'referrer' | 'call_agent';
  type:
    | 'referrer_commission_credit'
    | 'referrer_commission_reversal'
    | 'agent_salary_credit'
    | 'agent_balance_adjustment'
    | 'withdrawal_locked'
    | 'withdrawal_paid'
    | 'withdrawal_rejected_unlocked';
  amount_lkr: number;
  related_entity_id?: string | null;
  reason: string;
  created_by: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string | null;
  username: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: string | null;
  ip_address: string | null;
  created_at: string;
}

export interface ContactMessage {
  id: string;
  full_name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'replied' | 'archived';
  created_at: string;
}

export type InfrastructureProviderPreset =
  | 'aws_s3'
  | 'cloudflare_r2'
  | 'secondary_firebase'
  | 'custom';

export interface ExternalInfrastructureTerminal {
  id: string;
  name: string;
  provider_preset: InfrastructureProviderPreset;
  purpose: 'image_storage' | 'database_replica' | 'hybrid';
  status: 'active' | 'standby' | 'disabled';
  endpoint_url: string;
  region: string;
  bucket_or_project_id: string;
  access_key_id: string;
  secret_access_key: string;
  public_cdn_url: string;
  notes: string;
  created_at: string;
  updated_at: string;
}

export interface PrimaryFirebaseEditableConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
  updated_at?: string;
  updated_by?: string;
}

export interface InfrastructureTerminalsSettings {
  id: string;
  primary_firebase_override?: PrimaryFirebaseEditableConfig | null;
  terminals: ExternalInfrastructureTerminal[];
  active_image_storage_terminal_id?: string | null;
  updated_at: string;
  updated_by?: string | null;
}

export interface LegalDocument {
  id: string;
  document_name: string;
  file_name: string;
  mime_type: string;
  file_size: number;
  file_url: string;
  uploaded_by_id: string;
  uploaded_by_name: string;
  created_at: string;
  updated_at: string;
}

export interface BankAccount {
  id: string;
  bank_name: string;
  account_holder_name: string;
  account_number: string;
  branch_name: string;
  logo_url: string;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
  updated_by?: string | null;
}

export interface JobPayment {
  id: string;
  request_id: string;
  reference_no: string;
  employer_name: string;
  job_title: string;
  package_type: EmployerPackageType;
  package_name: string;
  amount_lkr: number;
  bank_account_id?: string | null;
  bank_name?: string | null;
  account_number?: string | null;
  receipt_url: string;
  receipt_file_name: string;
  receipt_mime_type: string;
  receipt_file_size: number;
  status: 'pending' | 'paid' | 'rejected';
  rejection_reason?: string | null;
  submitted_at: string;
  verified_at?: string | null;
  verified_by?: string | null;
  published_job_id?: string | null;
  referrer_id?: string | null;
  referrer_name?: string | null;
  commission_credited?: boolean;
  updated_at: string;
}

export interface DatabaseTargetConfig {
  label: string;
  projectId: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  authDomain: string;
  apiKey?: string;
  appId?: string;
  messagingSenderId?: string;
}

export interface DatabaseConnectionStatus {
  connected: boolean;
  activeTarget: 'primary' | 'replacement';
  primaryConfig: DatabaseTargetConfig;
  replacementConfig: DatabaseTargetConfig | null;
  healthStatus: 'healthy' | 'degraded' | 'error';
  lastError: string | null;
  lastCheckedAt: string;
  migrationStatus: {
    state: 'idle' | 'validated' | 'switched';
    lastSwitchedAt?: string | null;
    switchedBy?: string | null;
    note?: string | null;
  };
  backupInfo: {
    lastExportedAt?: string | null;
    exportedBy?: string | null;
    collectionsCovered: string[];
  };
}

