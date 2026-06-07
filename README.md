# 💬 Rooms — Real-time Group Chat

A minimal, elegant real-time chat app with room codes. Built with Next.js, Supabase, and deployed to Vercel.

## Features
- ✅ Create a room — get a 6-character code
- ✅ Join any room with its code
- ✅ Send text messages in real-time
- ✅ Share images (up to 5MB)
- ✅ No account required — just pick a name
- ✅ Live updates via Supabase Realtime

---

## Setup Guide

### 1. Supabase (Free Database + Storage)

1. Go to [supabase.com](https://supabase.com) → **New Project**
2. Name it `rooms-chat`, choose a region close to your users
3. Once created, go to **SQL Editor** and run this SQL:

```sql
-- Rooms table
create table rooms (
  id uuid default gen_random_uuid() primary key,
  code text unique not null,
  created_by text not null,
  created_at timestamptz default now()
);

-- Messages table
create table messages (
  id uuid default gen_random_uuid() primary key,
  room_code text not null references rooms(code) on delete cascade,
  username text not null,
  content text not null,
  type text default 'text' check (type in ('text', 'image')),
  created_at timestamptz default now()
);

-- Indexes for performance
create index messages_room_code_idx on messages(room_code);
create index messages_created_at_idx on messages(created_at);

-- Enable Realtime
alter publication supabase_realtime add table messages;

-- Row Level Security (allow all for now — tighten later)
alter table rooms enable row level security;
alter table messages enable row level security;

create policy "Allow all on rooms" on rooms for all using (true) with check (true);
create policy "Allow all on messages" on messages for all using (true) with check (true);
```

4. Go to **Storage** → **New Bucket**
   - Name: `chat-images`
   - Public: ✅ Yes
   - Click **Create**

5. In Storage → `chat-images` → **Policies** → Add policy:
   - Template: "Give users access to own folder"
   - Or simply: allow all inserts and selects for now

6. Go to **Project Settings → API** and copy:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

---

### 2. GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOUR_USERNAME/rooms-chat.git
git push -u origin main
```

---

### 3. Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New Project**
2. Import your GitHub repo
3. Framework: **Next.js** (auto-detected)
4. Add **Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY` = your Supabase anon key
5. Click **Deploy** 🚀

---

### Local Development

```bash
cp .env.local.example .env.local
# Fill in your Supabase credentials

npm install
npm run dev
# Open http://localhost:3000
```

---

## Project Structure

```
/pages
  index.js          # Landing page (create / join room)
  /room/[code].js   # Chat room page
/lib
  supabase.js       # Supabase client
/styles
  globals.css       # Design tokens & animations
```

---

## Security Notes (for production)
- Add Supabase RLS policies to restrict access per room
- Add rate limiting on message inserts
- Add image moderation if opening to public
