/**
 * Provision ONE explicitly local, synthetic IT operator through genuine
 * Supabase Auth. No production fallback and no customer/policy creation.
 */
import {createClient} from '@supabase/supabase-js';
import {randomBytes} from 'node:crypto';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
const email=process.env.INSUREIT_AGENT_D_OPERATOR_EMAIL;
const password=process.env.INSUREIT_AGENT_D_OPERATOR_PASSWORD;
if(url!=='http://127.0.0.1:54321'||!key||!email?.endsWith('@insureit.local')||
   !password||password.length<16)throw Error('local_operator_environment_invalid');
function localDbFailureKind(error){
 const message=String(error?.message||'').toLowerCase();
 if(/permission denied for (schema|table|relation|sequence|function)/.test(message))
  return 'db_object_grant';
 if(/row.level security|rls policy|violates row.security/.test(message))
  return 'row_security';
 if(/primary it administrator|only primary it administrator/.test(message))
  return 'primary_role_guard';
 if(/jwt|invalid api key|invalid token/.test(message))return 'auth_service_key';
 if(/violates (check|foreign key|unique|not.null)/.test(message))
  return 'data_constraint';
 return 'unclassified';
}

const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
const users=await db.auth.admin.listUsers({page:1,perPage:100});
if(users.error)throw Error('local_auth_unavailable');
// The real schema enforces a SINGLE primary it_super_user attached to
// it@insureit.in, even for other unrelated profile INSERTs. The clean
// disposable DB has no primary account. Create an explicitly marked LOCAL
// Auth-only fixture with an unlogged random password to satisfy that unchanged
// security trigger. Never use that identity as the booking operator.
const primaryEmail='it@insureit.in';
let primary=users.data.users.find(x=>x.email===primaryEmail);
if(primary&&primary.user_metadata?.local_isolated_primary_guard_fixture!==true)
 throw Error('unexpected_nonfixture_primary_in_disposable_auth');
if(!primary){
 const created=await db.auth.admin.createUser({
  email:primaryEmail,password:randomBytes(48).toString('base64'),
  email_confirm:true,user_metadata:{local_isolated_primary_guard_fixture:true}
 });
 if(created.error||!created.data.user)throw Error('local_primary_auth_guard_fixture_creation_failed');
 primary=created.data.user;
}
const {error:primaryError}=await db.from('profiles').upsert({
 id:primary.id,role:'it_super_user',full_name:'LOCAL PRIMARY GUARD FIXTURE',
 email:primaryEmail,is_active:true
},{onConflict:'id'});
if(primaryError)throw Error('local_primary_guard_fixture_profile_failed:'+String(primaryError.code??'unknown')+':'+localDbFailureKind(primaryError));
// Use the separately authenticated LOCAL super_admin identity for real API
// permissions checks; never grant a second exclusive it_super_user role.

let u=users.data.users.find(x=>x.email===email);
if(!u){
 const made=await db.auth.admin.createUser({email,password,email_confirm:true,
   user_metadata:{local_isolated_fixture:true}});
 if(made.error||!made.data.user)throw Error('local_operator_auth_creation_failed');
 u=made.data.user;
}else{
 const changed=await db.auth.admin.updateUserById(u.id,{password,email_confirm:true});
 if(changed.error)throw Error('local_operator_password_refresh_failed');
}
const {error}=await db.from('profiles').upsert({
 id:u.id,role:'super_admin',full_name:'LOCAL ISOLATED IT OPERATOR',
 email,is_active:true
},{onConflict:'id'});
if(error)throw Error('local_operator_profile_authorization_failed:'+String(error.code??'unknown')+':'+localDbFailureKind(error));
const login=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||key,
 {auth:{persistSession:false,autoRefreshToken:false}});
const session=await login.auth.signInWithPassword({email,password});
if(session.error||session.data.user?.id!==u.id||!session.data.session?.access_token)
 throw Error('local_operator_authentication_failed');
console.log('PASS: local Supabase Auth login and protected IT operator profile match');
