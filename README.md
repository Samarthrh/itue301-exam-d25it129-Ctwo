# MediSlot Clinic Appointment Booking System

Full-stack clinic appointment booking platform built with **React (Vite)**, **Express.js**, and **MongoDB with Mongoose** (`jsonwebtoken`, `bcrypt`, `node-cache`, and Node.js `events`).

---

## Project Structure

```text
itue301-exam-d25it129-Ctwo/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── events/
│   │   └── appointmentEvents.js
│   ├── listeners/
│   │   └── reminderListener.js
│   ├── middleware/
│   │   ├── authGuard.js
│   │   ├── authorize.js
│   │   ├── errorHandler.js
│   │   ├── notFound.js
│   │   ├── requestLogger.js
│   │   └── validateAppointment.js
│   ├── models/
│   │   ├── Appointment.js
│   │   ├── Doctor.js
│   │   └── User.js
│   ├── routes/
│   │   ├── appointmentRoutes.js
│   │   ├── authRoutes.js
│   │   └── doctorRoutes.js
│   ├── utils/
│   │   ├── cache.js
│   │   └── constants.js
│   ├── package.json
│   ├── seed.js
│   └── server.js
└── frontend/
    ├── .env.example
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── components/
        │   ├── AppointmentCard.jsx
        │   ├── NavBar.jsx
        │   └── ProtectedRoute.jsx
        ├── context/
        │   └── AuthContext.jsx
        ├── pages/
        │   ├── BookAppointmentPage.jsx
        │   ├── DoctorPanel.jsx
        │   ├── LoginPage.jsx
        │   └── MyAppointmentsPage.jsx
        ├── App.jsx
        ├── index.css
        └── main.jsx
```

---

## Setup & Run Instructions

### 1. MongoDB Setup

1. Start a local MongoDB instance (default `mongodb://127.0.0.1:27017/medislot`) or create a MongoDB Atlas cluster and copy its connection string.
2. Create `backend/.env` from `backend/.env.example`:
   ```env
   PORT=5000
   MONGO_URI=mongodb://127.0.0.1:27017/medislot
   JWT_SECRET=replace_with_a_strong_secret_key
   ```
3. Seed at least 3 doctors (including one with `isAvailable: false`) and a `doctor` user account directly in MongoDB (since `POST /api/v1/auth/register` always assigns `role: "patient"`):
   ```bash
   cd backend
   npm install
   npm run seed
   ```
   The seed script inserts 4 doctors (1 unavailable) and creates a doctor account (`doctor@medislot.com` / `Doctor@123`).

### 2. Run Backend

The backend must be started with `node server.js` or `npm start` inside `/backend`:

```bash
cd backend
npm install
npm start
# or: node server.js
```

### 3. Run Frontend

1. Create `frontend/.env` from `frontend/.env.example`:
   ```env
   VITE_API_URL=http://localhost:5000
   ```
2. Install dependencies and start the Vite development server:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Build for production:
   ```bash
   cd frontend
   npm run build
   ```

---

## Richardson Maturity Model (Task 3)

This API reaches **Level 2 (HTTP Verbs & Status Codes)** of the Richardson Maturity Model. It models domain entities as distinct resource URIs (`/api/v1/doctors`, `/api/v1/appointments`, `/api/v1/appointments/:id/cancel`) manipulated via standard HTTP methods (`GET`, `POST`, `PATCH`) rather than a single RPC endpoint, and communicates outcomes with accurate HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`) without implementing Level 3 HATEOAS hypermedia links.

---

## Lazy Loading Bundle-Size Comparison (Task 2)

Measured from `npm run build` (`vite build`) in `/frontend`:

| Build Variant | Main JS Bundle | Main JS (gzip) | Separate Lazy Chunk |
| :--- | :--- | :--- | :--- |
| Before lazy loading (`DoctorPanel` statically imported) | `176.80 kB` (`index-DavwyDN5.js`) | `57.00 kB` | None |
| After lazy loading (`React.lazy` + `Suspense`) | `177.53 kB` (`index-GPsT11Ly.js`) | `57.41 kB` | `6.35 kB` (`DoctorPanel-XQ34nAUr.js`, gzip `2.15 kB`) |

---

## Cache Response-Time Evidence (Task 5b)

Record 3 `X-Cache: MISS` and 3 `X-Cache: HIT` response times for `GET /api/v1/doctors` in Postman against your MongoDB instance and fill in the measured millisecond values below:

| Request # | `X-Cache: MISS` (ms) | `X-Cache: HIT` (ms) |
| :--- | :--- | :--- |
| Run 1 | _[Postman MISS 1]_ | _[Postman HIT 1]_ |
| Run 2 | _[Postman MISS 2]_ | _[Postman HIT 2]_ |
| Run 3 | _[Postman MISS 3]_ | _[Postman HIT 3]_ |
| **Average** | **_[Avg MISS]_ ms** | **_[Avg HIT]_ ms** |

**Interpretation:** Cache hits are significantly faster than cache misses because `node-cache` serves the pre-serialized doctor list directly from in-process RAM instead of executing a network round-trip and query against MongoDB.

---

## Multi-Instance Scaling Analysis (Task 5d)

Running MediSlot across 3 Express instances behind a load balancer breaks all three in-process mechanisms because each container holds separate memory: `node-cache` goes stale across instances when a doctor toggles availability on only one node, the in-process `EventEmitter` only runs listeners on the originating node (and risks lost jobs if that instance restarts), and the `findOne` slot-clash check suffers from a race condition when two instances check availability before either inserts. To preserve stateless service design, replace `node-cache` with a shared external cache like **Redis** (centralizing TTL and invalidation), replace the in-process `EventEmitter` with a durable message queue/broker like **BullMQ (Redis) or RabbitMQ** consumed by worker processes, and enforce atomic double-booking prevention in MongoDB using a **partial unique compound index** on `{ doctorId: 1, date: 1, timeSlot: 1 }` where `status !== 'cancelled'` (or a database transaction).
