# LifePulse — Real-Time Blood Donor Finder (MERN)

A real-time **Blood Donor Finder** web application built with **MongoDB, Express, React, Node.js, and Socket.IO**.

## Features
- **Starting Auth Portal**:
  - **User Login** (for Donors and Requesters)
  - **Register** (create new Donor or Requester accounts)
  - **Admin Login** (separate portal and credentials; Admin cannot be registered publicly)
- **Donor Dashboard**:
  - Live availability toggle (`Available to Donate` / `Unavailable`) synced in real time
  - View live blood requests with matching blood-group highlights
  - 1-click **Accept & Donate** and response history
- **Requester Dashboard**:
  - Post urgent/critical blood requests & trigger live **SOS Ping** alerts
  - Track request status (`Open` → `Accepted` → `Fulfilled` / `Cancelled`) in real time
  - Live **Donors Directory** filtered by blood group and city
- **Admin Dashboard**:
  - Real-time KPIs and online user presence counts
  - Blood group supply matrix
  - User management (verify or suspend/block users in real time) and request monitoring

## Running the Application

1. **Start the Backend (`server/`)**:
   ```powershell
   cd e:\FSD\server
   npm run dev
   ```
   *(Connects to `MONGO_URI` in `server/.env`, or automatically falls back to an in-memory MongoDB instance if no local MongoDB server is running.)*

2. **Start the Frontend (`client/`)**:
   ```powershell
   cd e:\FSD\client
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

## Demo Credentials
- **Admin (Admin Login tab)**: `admin@lifepulse.org` / `Admin@123`
- **Donor (User Login tab)**: `donor@lifepulse.org` / `Password@123`
- **Requester (User Login tab)**: `requester@lifepulse.org` / `Password@123`
