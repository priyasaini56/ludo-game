-- 0001_create_users_table.sql
-- Player accounts for our own JWT auth. The password column stores a hash made by the server.

create table if not exists users (
  id       uuid primary key default gen_random_uuid(),
  name     text not null,
  email    text unique,
  phone    text unique,
  password text not null,
  constraint users_email_or_phone check (email is not null or phone is not null)
);
