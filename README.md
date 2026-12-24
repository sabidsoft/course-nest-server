# CourseNest — Backend API

CourseNest is a course enrollment platform that provides
a REST API for authentication, user management, course
management, enrollment, payments, and dashboard statistics.

The backend handles business logic, database operations,
authentication, authorization, and payment verification.

## Live Links

- Live API: https://course-nest-server.onrender.com
- Live Website: https://course-nest-client.vercel.app
- Server Repository: https://github.com/sabidsoft/course-nest-server
- Client Repository: https://github.com/sabidsoft/course-nest-client

## Technology Stack

- Node.js
- Express.js
- TypeScript
- PostgreSQL
- Prisma ORM
- Zod
- JSON Web Token (JWT)
- Argon2
- Google OAuth
- SSLCommerz
- Cloudinary
- Express Rate Limit

## User Roles

| Role | Permissions |
|---|---|
| STUDENT | Browse courses, enroll, make payments, and manage personal enrollments |
| INSTRUCTOR | Manage own courses and enrolled students |
| ADMIN | Manage users, change roles, block users, and monitor payments |

## Features

### Authentication

- Email and password registration
- Email and password login
- Google authentication
- Password hashing using Argon2
- JWT generation and verification
- HTTP-only cookie authentication
- Role-based authorization middleware
- Blocked user verification
- Authentication rate limiting

### User Management

- Retrieve all registered users
- Change user roles
- Block and unblock users
- Prevent administrators from changing their own role
- Prevent administrators from blocking their own account

### Course Management

- Create courses
- Retrieve courses
- Retrieve individual course details
- Update courses
- Delete courses
- Server-side search, filtering, sorting, and pagination
- Instructor ownership verification
- Cloudinary image upload

### Enrollment Management

- Create enrollments
- Retrieve student enrollment history
- Retrieve instructor-specific enrolled students
- Retrieve all enrollments for administrators
- Cancel pending enrollments
- Delete eligible cancelled enrollments
- Mark paid enrollments as completed
- Prevent duplicate enrollments

### Payment Management

- SSLCommerz sandbox integration
- Checkout session creation
- Server-side transaction verification
- Payment callback handling
- IPN handling
- Failed payment recovery
- Duplicate checkout prevention
- Payment history
- Admin payment monitoring

### Dashboard Statistics

- Student enrollment and spending statistics
- Instructor course, student, and revenue statistics
- Admin platform statistics
- Monthly enrollment and revenue chart data

## Project Structure

```text
server/
├── prisma/
│   ├── migrations/
│   └── schema.prisma
├── src/
│   ├── config/
│   ├── generated/
│   ├── middlewares/
│   ├── modules/
│   │   ├── admin/
│   │   ├── auth/
│   │   ├── course/
│   │   ├── dashboard/
│   │   ├── enrollment/
│   │   └── payment/
│   ├── utils/
│   ├── app.ts
│   └── server.ts
├── .env.example
├── package.json
├── prisma.config.ts
└── tsconfig.json
```

## Database Models

| Model | Description |
|---|---|
| User | Stores user information, roles, and authentication data |
| Course | Stores course information and instructor ownership |
| Enrollment | Stores student enrollments and enrollment status |
| Payment | Stores payment transactions and payment status |

### Database Relationships

- One user can create multiple courses as an instructor.
- One student can have multiple enrollments.
- One course can have multiple enrollments.
- One enrollment can have multiple payment attempts.
- A student and course combination must be unique.

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/sabidsoft/course-nest-server.git
cd course-nest-server
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the root directory using
`.env.example` as a reference.

```env
PORT=5000

DATABASE_URL=your_postgresql_pooled_connection_url
DIRECT_URL=your_postgresql_direct_connection_url

JWT_SECRET=your_random_secret_at_least_32_bytes

CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:5000

GOOGLE_CLIENT_ID=your_google_client_id

SSL_STORE_ID=your_sandbox_store_id
SSL_STORE_PASSWORD=your_sandbox_store_password

CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
```

Never commit the `.env` file or actual secret credentials
to GitHub.

### 4. Apply database migrations

```bash
npx prisma migrate deploy
npx prisma generate
```

### 5. Start the development server

```bash
npm run dev
```

The API will run at http://localhost:5000.

### 6. Production build

```bash
npm run build
npm start
```

## API Endpoints

Base API URL:

https://course-nest-server.onrender.com/api

### Health Check

| Method | Endpoint | Access |
|---|---|---|
| GET | /health | Public |

### Authentication

| Method | Endpoint | Access |
|---|---|---|
| POST | /auth/register | Public |
| POST | /auth/login | Public |
| POST | /auth/google | Public |
| POST | /auth/logout | Public |
| GET | /auth/me | Authenticated |

### Admin

| Method | Endpoint | Access |
|---|---|---|
| GET | /admin/users | Admin |
| PATCH | /admin/users/:id/role | Admin |
| PATCH | /admin/users/:id/block | Admin |

### Courses

| Method | Endpoint | Access |
|---|---|---|
| GET | /courses | Public |
| GET | /courses/:id | Public |
| GET | /courses/mine | Instructor |
| POST | /courses | Instructor |
| PATCH | /courses/:id | Course Owner |
| DELETE | /courses/:id | Course Owner |
| POST | /courses/image | Instructor |

### Course Query Parameters

| Parameter | Description |
|---|---|
| search | Search course title or description |
| category | Filter by course category |
| sort | newest, price-asc, price-desc |
| page | Current page number |
| limit | Number of courses per page |

### Enrollments

| Method | Endpoint | Access |
|---|---|---|
| POST | /enrollments | Student |
| GET | /enrollments/mine | Student |
| GET | /enrollments/instructor | Instructor |
| GET | /enrollments | Admin |
| PATCH | /enrollments/:id/cancel | Enrollment Owner |
| PATCH | /enrollments/:id/complete | Course Owner |
| DELETE | /enrollments/:id | Enrollment Owner |

### Payments

| Method | Endpoint | Access |
|---|---|---|
| POST | /payments/checkout | Student |
| POST | /payments/:id/verify | Student |
| GET | /payments | Admin |
| POST | /payments/success | Gateway Callback |
| POST | /payments/fail | Gateway Callback |
| POST | /payments/cancel | Gateway Callback |
| POST | /payments/ipn | Gateway Callback |

Payment callbacks are verified server-side before
confirming successful payments.

### Dashboard

| Method | Endpoint | Access |
|---|---|---|
| GET | /dashboard/stats | Authenticated |

## Authentication Flow

1. A user registers using email and password or
   authenticates using Google.
2. The server verifies the user's credentials.
3. The server generates a JWT.
4. The JWT is stored in an HTTP-only cookie.
5. The authentication middleware verifies the token
   on protected API requests.
6. The user's current role and blocked status are
   retrieved from the database.
7. Role-based middleware checks whether the user
   has permission to access the requested resource.

## Design Decisions

### JWT Storage

The JWT is stored in an HTTP-only cookie instead
of localStorage.

This prevents client-side JavaScript from directly
accessing the token. The cookie also uses the Secure
flag in production and SameSite protection.

### Role Verification

User roles are retrieved from the database during
authentication middleware execution.

This ensures that role changes and account blocking
can take effect without waiting for an existing JWT
to expire.

### Modular Architecture

The backend is organized into feature-based modules.

Controllers handle HTTP requests and responses.
Services handle business logic and database operations.
Routes define API endpoints, and middleware handles
authentication and authorization.

This keeps the code organized, maintainable, reusable,
and easy to understand.

### Relational Database

PostgreSQL was selected because users, courses,
enrollments, and payments have structured relationships.

Prisma ORM provides type-safe database queries,
relationship management, and database migrations.

### Payment Verification

The backend verifies payment information with
SSLCommerz before confirming an enrollment.

The payment amount is determined from server-side
enrollment data rather than trusting the client.

## Business Rules

- Students cannot enroll in the same course more than once.
- Instructors can only update and delete their own courses.
- Students can only manage their own enrollments.
- Only verified payments can confirm enrollments.
- Only pending enrollments can be cancelled.
- Cancelled enrollments can be deleted only when no
  payment records exist.
- Instructors can complete paid enrollments only in
  their own courses.
- Failed payments are excluded from revenue calculations.
- Blocked users cannot access protected APIs.
- Registration creates student accounts by default.

## Enrollment Status

| Status | Description |
|---|---|
| PENDING | Enrollment created but payment is not confirmed |
| CHECKOUT | Payment checkout is in progress |
| PAID | Payment successfully verified |
| COMPLETED | Instructor marked the enrollment as completed |
| CANCELLED | Enrollment cancelled by the student |

## Payment Status

| Status | Description |
|---|---|
| PENDING | Payment initiated |
| PAID | Payment successfully verified |
| FAILED | Payment failed or was unsuccessful |
| REVIEW | Payment requires further verification |

## Security

- Password hashing using Argon2
- JWT signature and expiration verification
- HTTP-only authentication cookies
- Role-based API authorization
- Resource ownership verification
- Server-side input validation using Zod
- API rate limiting
- Environment-based configuration
- Server-side payment verification
- Database-level duplicate enrollment prevention

## Test Accounts

Demo login credentials are available in the
[Client Repository README](https://github.com/sabidsoft/course-nest-client#test-accounts).

## Deployment

| Service | Platform |
|---|---|
| Backend | Render |
| Frontend | Vercel |
| Database | Neon PostgreSQL |
| Image Storage | Cloudinary |
| Payment Gateway | SSLCommerz Sandbox |

## Future Improvements

- Refresh token and session rotation
- Password reset
- Email notifications
- Automated integration testing
- Course reviews and ratings
- Course lessons and learning progress tracking

## Author

Developed by Sabid.

GitHub: https://github.com/sabidsoft