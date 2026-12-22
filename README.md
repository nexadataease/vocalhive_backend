# Vocalhive backend

Node + Express + TypeScript API with PostgreSQL. This is the backend for the
Flutter app in the parent folder.

## Auth endpoints

All paths are relative to `/api/v1`. The app base URL is
`http://127.0.0.1:3000/api/v1` (or `http://10.0.2.2:3000/api/v1` on the
Android emulator).

| Method | Path | Auth | Body | Data in response |
| --- | --- | --- | --- | --- |
| POST | `/auth/register` | – | `full_name`, `email`, `phone`, `date_of_birth` (YYYY-MM-DD), `password`, `accepted_terms` | `access_token`, `refresh_token`, `user` |
| POST | `/auth/login` | – | `identifier` (email or phone), `password` | `access_token`, `refresh_token`, `user` |
| POST | `/auth/social/:provider` | – | `token` (provider token, optional in dev) | `access_token`, `refresh_token`, `user` |
| GET | `/auth/me` | Bearer | – | `user` |
| POST | `/auth/logout` | Bearer | – | `null` |

`:provider` is `google` or `apple`.

Responses use the shared shape from `src/utils/successresponse.ts`:

```json
{ "success": true, "status": 200, "message": "...", "data": { } }
```

Errors return `message` and a field map in `errors`, for example:

```json
{
  "status": 409,
  "success": false,
  "message": "An account with this email already exists",
  "errors": { "email": ["The email has already been taken."] }
}
```

`user` shape: `id`, `full_name`, `email`, `phone`, `avatar_url`,
`user_type`, `kyc_level`.

## Wallet endpoints

All wallet endpoints need a Bearer token and use the same response shape.

| Method | Path | Body / query | Data in response |
| --- | --- | --- | --- |
| GET | `/wallet/summary` | – | cash balances, USD equivalent, coin totals by category, `coin_rate` |
| GET | `/wallet/transactions` | `scope=recent\|cash\|coin` | `transactions` list |
| GET | `/wallet/coin-packages` | – | `packages`, `payment_methods`, `bonus_percent`, `coin_rate` |
| POST | `/wallet/coins/purchase` | `package_id`, `payment_method` | updated `summary`, `transaction`, `coins_added`, `bonus_coins` |
| POST | `/wallet/transfer-cash-to-coins` | `amount` (number, naira) | updated `summary`, `transaction`, `coins_received`, `rate`, `amount` |

- A wallet is created on first use with zero balances.
- Packages and payment methods come from the `coin_packages` table and
  `PAYMENT_METHODS` in `src/service/walletService.ts`.
- `COIN_RATE` (default 0.95) sets the naira price of one coin. A transfer
  converts `floor(amount / COIN_RATE)` coins and moves them to Purchased
  Coins. Purchases add the package bonus to Purchased Coins.
- The Flutter app has its own coin categories and notes built from the
  summary values.

## Upload endpoints

Files go to Cloudinary. Set `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and
`CLOUDINARY_API_SECRET` in `.env` (see `.env.example`). Uploads return `503`
until these values are set.

| Method | Path | Auth | Body | Data in response |
| --- | --- | --- | --- | --- |
| POST | `/uploads` | Bearer | `multipart/form-data`: `file` (required), `folder` (optional) | `url`, `secure_url`, `public_id`, `resource_type`, `format`, `bytes`, `width`, `height`, `original_filename` |

- `file` can be an image, audio, video or PDF, up to 25 MB.
- `folder` is one of `avatars`, `posts`, `stories`, `messages`, `kyc` or
  `uploads` (the default). The file is stored under `vocalhive/<folder>`.
- `url` is the HTTPS Cloudinary link. Save it with your post or story.
- Example:

```bash
curl -X POST http://127.0.0.1:3000/api/v1/uploads \
  -H "Authorization: Bearer <token>" \
  -F "file=@photo.jpg" \
  -F "folder=posts"
```

## Structure

```
src/
  index.ts                    Express app, mounts routes at /api/v1
  routes/
    index.ts                  Router index (mounts /auth)
    userRoutes.ts             Auth routes
    walletRoutes.ts           Wallet routes (all need a Bearer token)
    uploadRoutes.ts           File upload route (needs a Bearer token)
  controller/userController.ts   Parse input, call the service, send response
  controller/walletController.ts  Wallet endpoints
  controller/uploadController.ts  Cloudinary upload
  config/cloudinary.ts        Cloudinary client from env values
  middleware/uploadMiddleware.ts  Multer parsing, type and size checks
  service/
    authService.ts            Register, login, social login, profile
    userService.ts            SQL queries on users and user_profiles
    walletService.ts          Summary, transactions, purchase, transfer
  model/customerModel.ts      Dispute queries
  validations/authValidation.ts  Zod schemas
  middleware/
    authMiddleware.ts         Checks the Bearer token
    log.ts                    Winston logger
  utils/
    jwt.ts                    jwtSign and jwtVerify
    successresponse.ts        Standard success response
    errorHandle.ts            Standard error response and Zod errors
    httpExceptions.ts         HttpException with status and details
  types/                      Row and response types
init-scripts/001_schema.sql   users and user_profiles tables
init-scripts/002_wallet.sql   wallets, wallet_transactions, coin_packages
```

## Run locally

1. Copy `.env.example` to `.env` and set the values. `JWT_SECRET` is required.
2. Start PostgreSQL with Docker (optional):
   `docker compose up -d postgres`
   Docker runs `init-scripts/001_schema.sql` the first time it creates the
   database. For an existing database, run the file once with `psql`.
3. Install and start:

```bash
npm install
npm run dev
```

The API listens on `http://localhost:3000` by default (`PORT` changes it).

## Social login

- Google: the app sends a Google ID token. The server checks it with Google
  `tokeninfo`. Set `GOOGLE_CLIENT_ID` to also check the audience.
- Apple: the app sends an Apple identity token. The server checks the
  signature with Apple public keys. Set `APPLE_CLIENT_ID` to also check the
  audience.
- For local testing before the Google/Apple SDK is connected, set
  `SOCIAL_DEV_BYPASS=true` in `.env`. A login without a token then uses the
  demo account `google.user@vocalhive.test` or `apple.user@vocalhive.test`.
  Do not use this in production.

## Notes

- Passwords are hashed with bcrypt (`bcryptjs`). Password hashes never go to
  the app.
- Logout is stateless: the server returns success and the app deletes its
  saved tokens.
- The Flutter wallet screens now call the wallet endpoints.
- Community screens in the Flutter app still use sample data.
