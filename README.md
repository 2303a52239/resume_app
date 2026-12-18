# ResumePortal

Student resume portal (Node.js + Express + MongoDB). Students create profiles, upload a resume PDF and add projects; recruiters search students by ID, skill, degree, graduation year and age.

## Run locally (VS Code)
1. Install [Node.js 18+](https://nodejs.org) and [MongoDB Community](https://www.mongodb.com/try/download/community) (make sure MongoDB is running), or use a free MongoDB Atlas URI.
2. In the project folder:
   ```bash
   npm install
   cp .env.example .env     # Windows: copy .env.example .env
   npm start                # or: npm run dev
   ```
3. Open http://localhost:3000

## Environment (.env)
| Key | Purpose |
|---|---|
| `PORT` | Server port (default 3000) |
| `MONGO_URI` | MongoDB connection string |
| `SESSION_SECRET` | Long random string for sessions |
| `ANTHROPIC_API_KEY` | Optional – enables AI resume parsing. Without it a basic built-in parser is used |

## Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<you>/<repo>.git
git push -u origin main
```
`.env`, `node_modules` and uploaded resumes are ignored by `.gitignore`.
