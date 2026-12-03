-- Disposable synthetic data, not customer records.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create table public.policy_intake_requests(
 id uuid primary key, intake_number text, status text, processing_lane text,
 created_at timestamptz,final_policy_id uuid,ocr_fields jsonb
);
create table public.policy_intake_onboarding_drafts(
 intake_id uuid primary key,draft_payload jsonb
);
create table public.policy_intake_ai_processing_queue(
 intake_id uuid primary key, state text not null, exception_codes text[] not null default '{}',
 last_error_code text, retry_after timestamptz,
 processed_at timestamptz,updated_at timestamptz
);
create table public.policies(policy_no_normalized text);
create table public.policy_intake_ai_icici_od_second_stage_attempts(intake_id uuid);
grant usage on schema public to service_role;
grant select,update,insert on all tables in schema public to service_role;

insert into public.policy_intake_requests
 (id,intake_number,status,processing_lane,created_at,ocr_fields)
values
 ('11111111-1111-4111-8111-111111111111','EARLIER','in_review','automation','2026-12-02T01:00:00Z',
  '[{"key":"policy_number","value":"3005/O/1234/00/B00"}]'),
 ('22222222-2222-4222-8222-222222222222','LATER','in_review','automation','2026-12-02T01:01:00Z',
  '[{"key":"policy_number","value":"3005 O 1234 00 B00"}]'),
 ('33333333-3333-4333-8333-333333333333','REGISTERED','in_review','automation','2026-12-02T01:02:00Z',
  '[{"key":"policy_number","value":"REG / ABC"}]'),
 ('44444444-4444-4444-8444-444444444444','DIFFERENT','in_review','automation','2026-12-02T01:03:00Z',
  '[{"key":"policy_number","value":"UNIQUE-2026"}]'),
 ('55555555-5555-4555-8555-555555555555','LATE-ORIGINAL','in_review','automation','2026-12-02T02:00:00Z',null),
 ('66666666-6666-4666-8666-666666666666','LATE-COPY','in_review','automation','2026-12-02T02:01:00Z',
  '[{"key":"policy_number","value":"LATE/ABC"}]'),
 ('77777777-7777-4777-8777-777777777777','DRAFT-ORIGINAL','in_review','automation','2026-12-02T03:00:00Z',
  '[{"key":"policy_number","value":"DRAFT/ABC"}]'),
 ('88888888-8888-4888-8888-888888888888','DRAFT-LATER','in_review','automation','2026-12-02T03:01:00Z',null);
insert into public.policies values('REGABC');
insert into public.policy_intake_ai_processing_queue (intake_id,state)
select id,'processing' from public.policy_intake_requests;
