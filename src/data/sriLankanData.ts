import { JobCategory, Location } from '../types';

export const SRI_LANKA_DISTRICTS: Location[] = [
  // Western Province
  { id: 'loc_colombo', name: 'Colombo', slug: 'colombo', province: 'Western Province', display_order: 1 },
  { id: 'loc_gampaha', name: 'Gampaha', slug: 'gampaha', province: 'Western Province', display_order: 2 },
  { id: 'loc_kalutara', name: 'Kalutara', slug: 'kalutara', province: 'Western Province', display_order: 3 },

  // Central Province
  { id: 'loc_kandy', name: 'Kandy', slug: 'kandy', province: 'Central Province', display_order: 4 },
  { id: 'loc_matale', name: 'Matale', slug: 'matale', province: 'Central Province', display_order: 5 },
  { id: 'loc_nuwara_eliya', name: 'Nuwara Eliya', slug: 'nuwara-eliya', province: 'Central Province', display_order: 6 },

  // Southern Province
  { id: 'loc_galle', name: 'Galle', slug: 'galle', province: 'Southern Province', display_order: 7 },
  { id: 'loc_matara', name: 'Matara', slug: 'matara', province: 'Southern Province', display_order: 8 },
  { id: 'loc_hambantota', name: 'Hambantota', slug: 'hambantota', province: 'Southern Province', display_order: 9 },

  // Northern Province
  { id: 'loc_jaffna', name: 'Jaffna', slug: 'jaffna', province: 'Northern Province', display_order: 10 },
  { id: 'loc_kilinochchi', name: 'Kilinochchi', slug: 'kilinochchi', province: 'Northern Province', display_order: 11 },
  { id: 'loc_mannar', name: 'Mannar', slug: 'mannar', province: 'Northern Province', display_order: 12 },
  { id: 'loc_vavuniya', name: 'Vavuniya', slug: 'vavuniya', province: 'Northern Province', display_order: 13 },
  { id: 'loc_mullaitivu', name: 'Mullaitivu', slug: 'mullaitivu', province: 'Northern Province', display_order: 14 },

  // Eastern Province
  { id: 'loc_batticaloa', name: 'Batticaloa', slug: 'batticaloa', province: 'Eastern Province', display_order: 15 },
  { id: 'loc_ampara', name: 'Ampara', slug: 'ampara', province: 'Eastern Province', display_order: 16 },
  { id: 'loc_trincomalee', name: 'Trincomalee', slug: 'trincomalee', province: 'Eastern Province', display_order: 17 },

  // North Western Province
  { id: 'loc_kurunegala', name: 'Kurunegala', slug: 'kurunegala', province: 'North Western Province', display_order: 18 },
  { id: 'loc_puttalam', name: 'Puttalam', slug: 'puttalam', province: 'North Western Province', display_order: 19 },

  // North Central Province
  { id: 'loc_anuradhapura', name: 'Anuradhapura', slug: 'anuradhapura', province: 'North Central Province', display_order: 20 },
  { id: 'loc_polonnaruwa', name: 'Polonnaruwa', slug: 'polonnaruwa', province: 'North Central Province', display_order: 21 },

  // Uva Province
  { id: 'loc_badulla', name: 'Badulla', slug: 'badulla', province: 'Uva Province', display_order: 22 },
  { id: 'loc_monaragala', name: 'Monaragala', slug: 'monaragala', province: 'Uva Province', display_order: 23 },

  // Sabaragamuwa Province
  { id: 'loc_ratnapura', name: 'Ratnapura', slug: 'ratnapura', province: 'Sabaragamuwa Province', display_order: 24 },
  { id: 'loc_kegalle', name: 'Kegalle', slug: 'kegalle', province: 'Sabaragamuwa Province', display_order: 25 },
];

export const INITIAL_CATEGORIES: JobCategory[] = [
  // Job categories
  { id: 'cat_accounting_finance', name: 'Accounting & Finance', slug: 'accounting-finance', icon: 'Calculator', display_order: 1 },
  { id: 'cat_accounting', name: 'Accounting & Auditing', slug: 'accounting-auditing', icon: 'Calculator', display_order: 2 },
  { id: 'cat_banking_insurance', name: 'Banking & Insurance', slug: 'banking-insurance', icon: 'Landmark', display_order: 3 },
  { id: 'cat_banking', name: 'Banking & Finance', slug: 'banking-finance', icon: 'Landmark', display_order: 4 },
  { id: 'cat_it_software', name: 'IT & Software', slug: 'it-software', icon: 'Code', display_order: 5 },
  { id: 'cat_it', name: 'Information Technology', slug: 'information-technology', icon: 'Code', display_order: 6 },
  { id: 'cat_data_analytics', name: 'Data Analytics', slug: 'data-analytics', icon: 'BarChart2', display_order: 7 },
  { id: 'cat_business_dev', name: 'Business Development', slug: 'business-development', icon: 'TrendingUp', display_order: 8 },
  { id: 'cat_marketing', name: 'Sales & Marketing', slug: 'sales-marketing', icon: 'Megaphone', display_order: 9 },
  { id: 'cat_administration', name: 'Administration', slug: 'administration', icon: 'FolderKanban', display_order: 10 },
  { id: 'cat_hr', name: 'Human Resources', slug: 'human-resources', icon: 'Users', display_order: 11 },
  { id: 'cat_management', name: 'HR & Administration', slug: 'hr-administration', icon: 'Users', display_order: 12 },
  { id: 'cat_engineering_general', name: 'Engineering', slug: 'engineering', icon: 'Cpu', display_order: 13 },
  { id: 'cat_engineering', name: 'Engineering & Technical', slug: 'engineering-technical', icon: 'Cpu', display_order: 14 },
  { id: 'cat_healthcare_general', name: 'Healthcare', slug: 'healthcare', icon: 'HeartPulse', display_order: 15 },
  { id: 'cat_healthcare', name: 'Healthcare & Medical', slug: 'healthcare-medical', icon: 'HeartPulse', display_order: 16 },
  { id: 'cat_education', name: 'Education', slug: 'education', icon: 'GraduationCap', display_order: 17 },
  { id: 'cat_tourism', name: 'Hospitality & Tourism', slug: 'hospitality-tourism', icon: 'Palmtree', display_order: 18 },
  { id: 'cat_customer_service', name: 'Customer Service', slug: 'customer-service', icon: 'Headphones', display_order: 19 },
  { id: 'cat_support', name: 'Customer Support & BPO', slug: 'customer-support', icon: 'Headphones', display_order: 20 },
  { id: 'cat_retail', name: 'Retail & Supermarket', slug: 'retail-supermarket', icon: 'ShoppingBag', display_order: 21 },
  { id: 'cat_housekeeping', name: 'Housekeeping', slug: 'housekeeping', icon: 'Sparkles', display_order: 22 },
  { id: 'cat_labour', name: 'Labour & General Workers', slug: 'labour-general-workers', icon: 'Hammer', display_order: 23 },
  { id: 'cat_logistics_transport', name: 'Logistics & Transportation', slug: 'logistics-transportation', icon: 'Truck', display_order: 24 },
  { id: 'cat_logistics', name: 'Supply Chain & Logistics', slug: 'supply-chain-logistics', icon: 'Truck', display_order: 25 },
  { id: 'cat_construction', name: 'Construction', slug: 'construction', icon: 'HardHat', display_order: 26 },
  { id: 'cat_manufacturing', name: 'Manufacturing', slug: 'manufacturing', icon: 'Factory', display_order: 27 },
  { id: 'cat_government', name: 'Government & Public Sector', slug: 'government-public-sector', icon: 'Building2', display_order: 28 },
];

export const SRI_LANKA_BANKS = [
  'Bank of Ceylon (BOC)',
  'People’s Bank',
  'Commercial Bank of Ceylon',
  'Hatton National Bank (HNB)',
  'Sampath Bank',
  'Seylan Bank',
  'Nations Trust Bank (NTB)',
  'DFCC Bank',
  'National Development Bank (NDB)',
  'Pan Asia Bank',
  'Union Bank of Colombo',
  'Cargills Bank',
  'Amana Bank',
  'National Savings Bank (NSB)',
];
