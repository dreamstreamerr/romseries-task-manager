# RomSeries Task Manager

A task management app built for the RomSeries team to keep track of daily work and manage tasks in one place.

## Live Demo

https://romseries-task-manager.salmaajami7.workers.dev/

## What it does

The app provides a shared workspace where team members can manage their tasks.

- Add, edit, and delete tasks
- Assign tasks to team members
- Set categories and due dates
- Mark tasks as completed
- Archive and restore tasks
- Manage tasks in a shared workspace
- Keep data synchronized between users

## Built With

- React
- JavaScript
- Vite
- Supabase
- PostgreSQL
- Cloudflare Workers

## Run Locally

Clone the repository:

```bash
git clone https://github.com/dreamstreamerr/romseries-task-manager.git
cd romseries-task-manager
```

Install dependencies:

```bash
npm install
```

Create a `.env` file and add your Supabase credentials:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_PUBLISHABLE_KEY=your_publishable_key
```

Run the development server:

```bash
npm run dev
```

## Deployment

The app is deployed on Cloudflare Workers.
