import pg from 'pg';
const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgres://postgres:postgres@db:5432/arp' });
export async function ensureSchema() {
  await pool.query(`
    create table if not exists config(key text primary key, value jsonb, updated_at timestamp default now());
    create table if not exists users(
      id serial primary key, email text unique not null, name text,
      password_hash text, role text not null default 'viewer', department text default 'All',
      is_master boolean default false, notifications_enabled boolean default false,
      mfa_secret text, created_at timestamp default now()
    );
    create table if not exists approvals(
      id serial primary key, artifact text, reason text,
      severity text default 'info', status text default 'pending',
      assigned_to text, created_at timestamp default now()
    );
    create table if not exists agents(
      id serial primary key, name text not null, department text,
      role text default 'agent', model text, platform text, memory_mode text default 'short',
      system_prompt text, active boolean default true, created_at timestamp default now()
    );
  `);
}
export default pool;


/* v6.6 tables */
export async function ensureKPISchema(){
  await pool.query(`
    create table if not exists agent_metrics(
      id serial primary key,
      agent_id int not null references agents(id) on delete cascade,
      key text not null,
      value numeric,
      period_start date not null,
      period_end date not null
    );
    create table if not exists agent_ratings(
      id serial primary key,
      agent_id int not null references agents(id) on delete cascade,
      rating int not null,
      details_json jsonb,
      period_start date not null,
      period_end date not null,
      created_at timestamp default now()
    );
  `);
}
