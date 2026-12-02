# Store Rating App

A beginner-friendly full-stack Store Rating Platform.

## Stack
- React + Vite
- Node.js + Express
- MySQL (`mysql2`)
- JWT authentication
- bcrypt password hashing

## 1. Requirements
Install Node.js and MySQL Server. MySQL Workbench is optional but makes database setup easier.

Download MySQL Community Server: https://dev.mysql.com/downloads/mysql/

## 2. Create the database and tables
Open MySQL Workbench, connect to your local MySQL server, open `backend/schema.sql`, and click the lightning-bolt Execute button.

## 3. Backend setup
Open a terminal in the project folder and run:
```bash
cd backend
```
Create a file named `.env` by copying `.env.example`, then enter your MySQL password in `DB_PASSWORD`.

Install dependencies and start the backend:
```bash
npm install
npm run dev
```
Backend runs at http://localhost:5000

## 4. Create the administrator account
Open a second terminal in the `backend` folder and run:
```bash
npm run create-admin
```
Default login: `admin@example.com` / `Admin@123`. Change the password after logging in.

## 5. Start the frontend
Open another terminal:
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## 6. Test the three roles
1. Log in as admin and create a store-owner account.
2. Add a store and assign it to that owner.
3. Sign up as a normal user, log in, and submit a rating.
4. Log in as the store owner to see the store's average rating and ratings list.

This is a learning starter, not a production-ready deployment.

## Author: Tejaswini M V
