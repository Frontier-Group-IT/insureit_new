import { supabase } from '@/lib/supabase';

export type PartnerPolicySummary = {
  total_policies: number;
  in_force_policies: number;
  expiring_30_days: number;
  expired_policies: number;
  upcoming_policies: number;
  total_premium: number | string;
  motor_policies: number;
};

export type PartnerPolicyLifecycle = 'all' | 'in_force' | 'expiring' | 'expired' | 'upcoming';
export type PartnerPolicyBusinessLine = 'all' | 'motor' | 'non motor' | 'life' | 'health';
export type PartnerPolicyPeriod = 'mtd' | 'all';
export type PartnerPolicyStatusFilter = 'all' | 'active' | 'expired' | 'due';
export type PartnerPolicyPeriodCounts = Record<PartnerPolicyPeriod, Record<PartnerPolicyStatusFilter, number>>;

export async function getPartnerPolicyPeriodCounts({
  businessLine = 'all', search,
}: { businessLine?: PartnerPolicyBusinessLine; search?: string } = {}): Promise<PartnerPolicyPeriodCounts> {
  const {data,error} = await supabase.rpc('partner_app_policy_period_counts', {
    p_business_line: businessLine, p_search: search?.trim() || null,
  });
  if (error) throw error;
  if (!data || !data.mtd || !data.all) throw new Error('Policy filter counts are unavailable.');
  return data as PartnerPolicyPeriodCounts;
}

export type PartnerPolicyAdvancedFilters = {
  source?: string; rm?: string; fromDate?: string; toDate?: string;
};
export type PartnerPolicyFilterOption = {value:string;label:string};
export type PartnerPolicyFilterOptions = {sources:PartnerPolicyFilterOption[];rms:string[]};

// Facet names come only from the signed-in partner's authorized policies.
export async function getPartnerPolicyFilterOptions(businessLine:PartnerPolicyBusinessLine):Promise<PartnerPolicyFilterOptions>{
  const {data,error}=await supabase.rpc('partner_app_policy_filter_options',{p_business_line:businessLine});
  if(error)throw error;
  return {sources:Array.isArray(data?.sources)?data.sources:[],rms:Array.isArray(data?.rms)?data.rms:[]};
}
export async function getPartnerAdvancedPolicyCounts({
  businessLine='all',search,source='all',rm='all',fromDate,toDate,
}:PartnerPolicyAdvancedFilters & {businessLine?:PartnerPolicyBusinessLine;search?:string}):Promise<PartnerPolicyPeriodCounts>{
  const {data,error}=await supabase.rpc('partner_app_policy_filtered_counts',{
    p_business_line:businessLine,p_search:search?.trim()||null,
    p_source:source,p_rm:rm,p_from_date:fromDate||null,p_to_date:toDate||null,
  });
  if(error)throw error;
  if(!data?.mtd||!data?.all)throw new Error('Policy filter counts are unavailable.');
  return data as PartnerPolicyPeriodCounts;
}

export type PartnerPolicyRow = {
  policy_id: string;
  policy_code: string | null;
  policy_no: string | null;
  policy_type: string | null;
  policy_product: string | null;
  business_line: string | null;
  business_type: string | null;
  start_date: string | null;
  end_date: string | null;
  issuance_date: string | null;
  premium_amount: number | string | null;
  policy_status: string | null;
  lifecycle_status: Exclude<PartnerPolicyLifecycle, 'all'>;
  customer_id: string | null;
  customer_name: string;
  vehicle_id: string | null;
  vehicle_no: string | null;
  insurer_name: string | null;
  intermediary_type: string | null;
  intermediary_code: string | null;
  rm_name: string | null;
  intermediary_group_code: string | null;
  intermediary_group_name: string | null;
  total_count: number;
};

export async function getPartnerPolicySummary() {
  const { data, error } = await supabase.rpc('partner_app_policy_summary');
  if (error) throw error;
  if (!data) throw new Error('Policy summary is unavailable.');
  return data as PartnerPolicySummary;
}

export async function listPartnerPolicies({
  limit = 25,
  offset = 0,
  search,
  lifecycle = 'all',
  businessLine = 'all',
  period = 'all',source='all',rm='all',fromDate,toDate,
}: {
  limit?: number;
  offset?: number;
  search?: string;
  lifecycle?: PartnerPolicyLifecycle;
  businessLine?: PartnerPolicyBusinessLine;
  period?: PartnerPolicyPeriod;
} & PartnerPolicyAdvancedFilters = {}) {
  // Preserve the existing production RPC for the default unfiltered list.
  // Filtered tabs use the matching scoped server-side RPC, never a local slice of 10 rows.
  const args = {
    p_limit: limit,
    p_offset: offset,
    p_search: search?.trim() || null,
    p_lifecycle: lifecycle,
  };
  const advanced=source!=='all'||rm!=='all'||Boolean(fromDate)||Boolean(toDate);
  const { data, error } = advanced
    ? await supabase.rpc('partner_app_list_policies_filtered',{
        ...args,p_business_line:businessLine,p_period:period,
        p_source:source,p_rm:rm,p_from_date:fromDate||null,p_to_date:toDate||null,
      })
    : period === 'mtd'
    ? await supabase.rpc('partner_app_list_policies_by_period', {...args, p_business_line: businessLine, p_period: period})
    : businessLine === 'all'
      ? await supabase.rpc('partner_app_list_policies', args)
      : await supabase.rpc('partner_app_list_policies_by_line', { ...args, p_business_line: businessLine });
  if (error) {
    if ((advanced || period === 'mtd' || businessLine !== 'all') && (error.code === 'PGRST202' || error.code === '42883')) {
      throw new Error('Policy period filtering is not available on the server yet. Please contact support.');
    }
    throw error;
  }
  return (data ?? []) as PartnerPolicyRow[];
}

export type PartnerRenewalSummary = {
  overdue_count: number;
  overdue_premium: number | string;
  due_0_7_count: number;
  due_0_7_premium: number | string;
  due_8_15_count: number;
  due_8_15_premium: number | string;
  due_16_30_count: number;
  due_16_30_premium: number | string;
  due_30_count: number;
  due_30_premium: number | string;
};

export type PartnerRenewalMode = 'expiring' | 'expired';
export type PartnerRenewalBucket = 'all' | '0_7' | '8_15' | '16_30' | 'overdue';

export type PartnerRenewalRow = {
  policy_id: string;
  policy_code: string | null;
  policy_no: string | null;
  end_date: string | null;
  net_premium: number | string | null;
  customer_name: string;
  insurer_name: string | null;
  total_count: number;
};

export async function listPartnerRenewals({
  limit = 25,
  offset = 0,
  search,
  mode = 'expiring',
  bucket = 'all',
}: {
  limit?: number;
  offset?: number;
  search?: string;
  mode?: PartnerRenewalMode;
  bucket?: PartnerRenewalBucket;
} = {}) {
  const { data, error } = await supabase.rpc('partner_app_list_renewals', {
    p_limit: limit,
    p_offset: offset,
    p_search: search?.trim() || null,
    p_mode: mode,
    p_bucket: bucket,
  });
  if (error) throw error;
  return (data ?? []) as PartnerRenewalRow[];
}

export type PartnerPolicyDetail = {
  vehicleCorrection?: {registration:string;chassis:string;engine:string}|null;
  insuredCorrection?: {insured_name:string;insured_address:string|null}|null;
  policy: {
    id: string;
    policy_code: string | null;
    policy_no: string | null;
    policy_type: string | null;
    policy_product: string | null;
    business_line: string | null;
    business_type: string | null;
    start_date: string | null;
    end_date: string | null;
    issuance_date: string | null;
    status: string | null;
    insured_declared_value: number | string | null;
    lifecycle_status: Exclude<PartnerPolicyLifecycle, 'all'>;
  };
  premium: {
    gross_premium: number | string | null;
    net_premium: number | string | null;
    od_premium: number | string | null;
    tp_premium: number | string | null;
    cpa_opted: boolean | null;
    cpa_amount: number | string | null;
    gst_amount: number | string | null;
  };
  customer: {
    id: string | null;
    name: string;
    customer_code: string | null;
  };
  vehicle: {
    id: string;
    vehicle_no: string | null;
    vehicle_type: string | null;
    make: string | null;
    model: string | null;
    year: number | null;
    vehicle_category: string | null;
    is_commercial: boolean | null;
  } | null;
  insurer: {
    id: string | null;
    name: string | null;
  };
  commercial: {
    intermediary_type: string | null;
    intermediary_code: string | null;
    rm_name: string | null;
    group_code: string | null;
    group_name: string | null;
  };
};

export async function getPartnerRenewalSummary() {
  const { data, error } = await supabase.rpc('partner_app_renewal_summary');
  if (error) throw error;
  if (!data) throw new Error('Renewal summary is unavailable.');
  return data as PartnerRenewalSummary;
}

export async function getPartnerPolicyDetail(policyId: string) {
  const { data, error } = await supabase.rpc('partner_app_policy_detail', {
    p_policy_id: policyId,
  });
  if (error) throw error;
  if (!data) throw new Error('Policy detail is unavailable.');
  const correction = await supabase.rpc('partner_endorsed_insured_details_v1', {p_policy_id:policyId});
  if(correction.error && !['42883','PGRST202'].includes(correction.error.code)) throw correction.error;
  const vehicle=await supabase.rpc('partner_endorsed_vehicle_details_v1',{p_policy_id:policyId});
  if(vehicle.error && !['42883','PGRST202'].includes(vehicle.error.code))throw vehicle.error;
  return {...(data as PartnerPolicyDetail), insuredCorrection: correction.data as {insured_name:string;insured_address:string|null}|null, vehicleCorrection:vehicle.data as {registration:string;chassis:string;engine:string}|null};
}
/** Returns the master intermediary name only when the policy is in the signed-in Partner's scope. */
export async function getPartnerPolicyIntermediaryName(policyId: string): Promise<string | null> {
  const { data, error } = await supabase.rpc('partner_app_policy_intermediary_name', { p_policy_id: policyId });
  if (error) throw error;
  return typeof data === 'string' && data.trim() ? data.trim() : null;
}

export type PartnerHistoricalPolicy = {
 id:string; created_at:string; document_id:string|null; latest_document_id:string;
 policy_number:string|null; business_line:string|null; product:string|null;
 start_date:string|null; end_date:string|null; issuance_date:string|null;
 insured_name:string|null; registration:string|null; make:string|null; model:string|null; year:string|null;
 insurer_name:string|null; idv:string|null; net_premium:string|null; gross_premium:string|null;
 od_premium:string|null; tp_premium:string|null; gst_amount:string|null; cpa_amount:string|null;
};
export async function getPartnerPolicyHistory(policyId:string):Promise<PartnerHistoricalPolicy[]> {
 const {data,error}=await supabase.rpc('partner_app_policy_history_v1',{p_policy_id:policyId});
 if(error)throw error;
 if(!Array.isArray(data))throw new Error('Policy history unavailable.');
 return data as PartnerHistoricalPolicy[];
}
