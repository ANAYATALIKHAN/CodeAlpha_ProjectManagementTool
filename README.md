# TaskFlow – Project Management Tool
Developed by **Anayat Ali Khan**, Software Developer | AI Developer | Full-Stack Developer.
CodeAlpha Full Stack Development Internship – Task 3.

## Run (Node 20+, MongoDB)
    npm install
    cp .env.example .env   # set JWT_SECRET and MONGODB_URI
    npm start              # http://localhost:5000
    npm test

## API
POST /api/auth/register, /login; GET /api/auth/me
GET/POST /api/projects; GET/PUT/DELETE /api/projects/:id; POST /api/projects/:id/members
GET /api/tasks?project=ID; POST /api/tasks; GET/PUT/DELETE /api/tasks/:id

DELETE /api/projects/:id/members/:userId
GET/POST /api/tasks/:id/comments; PUT/DELETE /api/comments/:id

PATCH /api/tasks/:id/status, /assign; PUT /api/auth/me
GET /api/projects/:id/activity; GET /api/notifications; PATCH /api/notifications/:id/read; GET /api/dashboard/stats

## Feature checklist
- [x] Register, login, logout, bcrypt hashing, JWT, roles
- [x] Projects: create, edit, delete, archive, deadline, cover color, progress
- [x] Team add/remove; roles are chosen when adding (invitees must already have an account)
- [x] Tasks: CRUD, assignment, priority, due date, board, list, drag and drop, search, filters
- [x] Comments, activity history, timeline, dashboard, notifications, Socket.IO
- [x] Profile, light/dark toggle, responsive layout
- [ ] Member avatars, loading indicators, changing an existing member's role

The login/register screen is index.html; boards and task details are in projects.html. Handlers are in backend/app.js and backend/routes (no controllers folder).

## Tests
`npm test` runs the integration tests only when TEST_MONGODB_URI points to a disposable database (it is dropped).

## Upload to GitHub
Create an empty repository, then: `git init && git add . && git commit -m "TaskFlow" && git branch -M main && git remote add origin REPO_URL && git push -u origin main`

## Deploy
Host as a Node web service with a MongoDB database. Build `npm install`, start `npm start`; set MONGODB_URI and JWT_SECRET.
