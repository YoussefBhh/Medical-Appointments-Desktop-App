# 🏥 Medical Appointments

A cross-platform desktop application for managing medical appointments, built with **Electron** and **SQLite**. It provides separate workflows for patients and doctors, real-time in-app notifications, and an integrated AI medical assistant.

> **Note:** The application interface is in French.

## ✨ Features

### Patient Portal
- **Authentication:** Account registration (`signup.html`) and login (`login.html`) with role-based redirection.
- **Doctor Directory:** Browse available doctors by specialty, view schedules and contact info, and book appointments with optional symptom notes.
- **Patient Dashboard:** Track appointment statistics (Total, Pending, Accepted, Rejected) and view full appointment history.
- **AI Medical Assistant:** Multi-turn chat interface with quick-question prompts for general medical guidance and specialty recommendations (powered by Grok via Electron IPC).
- **Real-Time Notifications:** Unread notification badge, dropdown feed, toast alerts, and audio chime when appointment statuses change.

### Doctor Dashboard
- **Appointment Management:** View all incoming and processed appointments with patient contact details and notes.
- **Filtering & Stats:** Filter appointments by status (*All*, *Pending*, *Accepted*) and monitor live counts.
- **Accept / Delete Actions:** Confirm pending appointments or delete them with an optional reason modal, automatically notifying the patient.

## 🛠️ Tech Stack

- **Desktop Framework:** [Electron](https://www.electronjs.org/) (`^41.5.0`)
- **Database:** [SQLite3](https://www.sqlite.org/) (`^6.0.1`) — local database stored in `data/database.sqlite`
- **Frontend:** HTML5, CSS3, Vanilla JavaScript
- **Security & IPC:** Electron `contextBridge` (`preload.js`), `bcryptjs`
- **AI Integration:** Grok API (handled in the Electron main process via IPC)

## 📁 Project Structure

```text
projetelectron/
├── data/
│   └── database.sqlite       # Auto-generated SQLite database
├── main.js                   # Electron main process & IPC handlers
├── preload.js                # ContextBridge exposing electronAPI to renderers
├── db.js                     # SQLite schema initialization & demo data seeding
├── login.html / login.js     # User login
├── signup.html / signup.js   # Patient registration
├── menu.html / menu.js       # Patient main menu
├── doctors.html / doctors.js # Doctor listing & appointment booking modal
├── dashboard.html / dashboard.js             # Patient dashboard
├── admin dashboard.html / admin dashboard.js # Doctor dashboard
├── ai-agent.html / ai-agent.js               # AI medical assistant chat
├── styles.css                # Global application styles
└── package.json