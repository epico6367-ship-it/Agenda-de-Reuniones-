CREATE TABLE IF NOT EXISTS meeting_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  guest_name varchar(100) NOT NULL,
  guest_email varchar(254) NOT NULL,
  description varchar(1000),
  created_by varchar(40),
  starts_at timestamptz NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE meeting_bookings
  ADD COLUMN IF NOT EXISTS created_by varchar(40);

CREATE TABLE IF NOT EXISTS admin_users (
  username varchar(40) PRIMARY KEY,
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
