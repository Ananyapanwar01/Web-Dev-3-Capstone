# Real-time design (EventEmitter + Socket.IO)

## Why EventEmitter?
Services (announcements, attendance) only **emit** an internal event after saving to MongoDB. They know nothing about Socket.IO. `events/listeners.js` **listens** and pushes the data to sockets. This separates "doing the work" from "reacting to it": adding an email or log listener later needs no change in the services.

```
POST /api/announcements -> validate -> authorize -> announcementService.create
   -> save in MongoDB -> appEvents.emit('announcement-created', payload)
   -> listener -> io.to(room).emit('announcement:new', payload) -> connected clients
```

| Internal event | Emitted by | Listener sends |
|---|---|---|
| `announcement-created` | announcementService.create | `announcement:new` to the audience room + `role:admin` |
| `attendance-updated` | attendanceService (mark / correct) | `attendance:updated` to `user:<studentUserId>` only |

## Connecting (authenticated)
```js
import { io } from 'socket.io-client';
const socket = io('http://localhost:5000', { auth: { token: accessToken } });
socket.on('connected', (info) => console.log(info.rooms));
socket.on('announcement:new', (a) => ...);
socket.on('attendance:updated', (u) => ...);
```
The JWT is verified in `io.use()` during the handshake; invalid/expired/deactivated -> `connect_error`.

## Rooms (chosen by the server from the database, never by the client)
| Room | Who joins |
|---|---|
| `university` | everyone |
| `user:<userId>` | the user themselves |
| `role:admin` | admins |
| `course:<courseId>` | faculty assigned to it; students actively enrolled in it |
| `section:<sectionId>` | faculty assigned to it; students in that section |

Rooms are calculated at connection time. A user enrolled/assigned **after** connecting receives events after reconnecting.

## Server -> client events
**`announcement:new`**
```json
{ "id": "...", "title": "Quiz Friday", "content": "Chapters 1-3", "targetType": "course",
  "courseId": "...", "sectionId": null,
  "createdBy": { "id": "...", "name": "Demo Faculty 1", "role": "faculty" }, "createdAt": "2026-11-22T10:00:00.000Z" }
```
**`attendance:updated`**
```json
{ "action": "marked | corrected",
  "attendance": { "id": "...", "courseId": "...", "sectionId": "...", "sessionDate": "2025-01-15T00:00:00.000Z", "sessionNumber": 1, "status": "present" } }
```
**`connected`** (on join): `{ user: {id, name, role}, rooms: [...] }`

## Testing it
1. `npm run dev`, `npm run seed`.
2. Login as `student1@campus.test` in Postman, copy `accessToken`.
3. `node scripts/socketDemo.js <accessToken>` — prints the joined rooms.
4. As admin, `POST /api/announcements` with `{"title":"Room change","content":"Room 204","targetType":"section","sectionId":"<CSE-B id>"}`.
5. Run the demo client with **student6** (section CSE-B): it prints `announcement:new`. Run it with **student1** (section CSE-A): nothing is printed. That demonstrates "only relevant users receive notifications".
6. As faculty1, mark attendance for student1 and watch `attendance:updated` appear **only** in student1's terminal.
