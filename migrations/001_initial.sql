-- 001: webapp-owned data. Agent data (conversations, messages, handoffs, usage) lives in the
-- yeqira-agent database and is reached only through its internal API.

CREATE TABLE tenants (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Identifier this tenant has in yeqira-agent (its external_tenant_id there).
  agent_ref     text NOT NULL UNIQUE,
  name          text NOT NULL,
  has_website   boolean NOT NULL DEFAULT false,
  commerce_mode text NOT NULL DEFAULT 'native' CHECK (commerce_mode IN ('native', 'shopify', 'woocommerce')),
  plan_code     text,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tenants_commerce_mode_matches_website CHECK (has_website = (commerce_mode <> 'native'))
);

-- A user belongs to exactly one tenant in version one.
CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id     uuid NOT NULL REFERENCES tenants(id) ON DELETE CASCADE,
  email         text NOT NULL,
  name          text NOT NULL,
  password_hash text NOT NULL,
  role          text NOT NULL CHECK (role IN ('owner', 'staff', 'viewer')),
  last_login_at timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_idx ON users (lower(email));
CREATE INDEX users_tenant_idx ON users (tenant_id);

CREATE TABLE audit_log (
  id            bigserial PRIMARY KEY,
  tenant_id     uuid REFERENCES tenants(id) ON DELETE CASCADE,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  action        text NOT NULL,
  target        text,
  at            timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_tenant_idx ON audit_log (tenant_id, at DESC);
