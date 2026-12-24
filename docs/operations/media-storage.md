# Media storage (Cloudinary)

FitZen stores image and video **bytes in Cloudinary** and **metadata in MongoDB**.
The Expo app talks only to the public API gateway. Cloudinary credentials stay
on backend services.

## 1. Architecture

- `media-service` (port 4006) owns the media library: upload intents,
  confirmation, listing, private delivery URLs and deletion.
- Database: `fitzen_media`, collection `media_items`. No binary files.
- Profile avatars and social post photos keep their existing routes on
  `profile-service` and `social-service`. Those services still upload
  server-side through the shared Cloudinary helper.
- The gateway authenticates and forwards `/v1/media/*`. It does not sign
  Cloudinary requests.
- The AI orchestrator has no Cloudinary credentials and no media-library
  database access. It can request one short-lived URL for a meal or workout
  asset through an internal media route.

## 2. Cloudinary account setup

1. Create a Cloudinary account.
2. Copy the cloud name, API key and API secret from the dashboard.
3. Keep **authenticated** delivery. Personal FitZen media is uploaded with
   `type=authenticated`.
4. Do not enable unsigned upload presets for user media.

This repository does not create the Cloudinary account or upload files for you.

## 3. Backend environment variables

Set these on `media-service` (and on profile/social if those services store
media in Cloudinary):

```
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_UPLOAD_FOLDER=fitzen-ai
CLOUDINARY_ROOT_FOLDER=fitzen-dev
CLOUDINARY_TIMEOUT_MS=20000
MEDIA_MONGO_URI=
MEDIA_MONGO_DB=fitzen_media
MEDIA_ACCESS_SECRET=
MEDIA_SERVICE_URL=http://127.0.0.1:4006
```

`CLOUDINARY_UPLOAD_FOLDER` is the media-service root folder. Profile and social
continue to use `CLOUDINARY_ROOT_FOLDER`.

Never put these values in `EXPO_PUBLIC_*` variables, app source, git, API
responses or logs.

## 4. Local development

1. Copy `backend/.env.example` to `backend/.env` if needed (`npm run keys:generate`).
2. Fill Cloudinary variables and `MEDIA_MONGO_URI` / `MEDIA_ACCESS_SECRET`.
3. From `backend/`: `npm run dev:all` starts media-service with the rest of the stack.
4. If Cloudinary is not configured, media-service still starts, and upload
   endpoints return `503` with a configuration error. Automated tests use the
   in-memory Cloudinary fake and never call the real API.

## 5. Secure upload flow

1. The app picks an image or video.
2. The app calls `POST /v1/media/upload-intents` with category, MIME type and size.
3. media-service authenticates the user, checks category policy, quotas and limits,
   then returns a short-lived signed Cloudinary upload.
4. The app uploads the file **directly** to Cloudinary.
5. The app calls `POST /v1/media/confirm-upload` with the `mediaId`.
6. media-service looks up the asset with backend credentials, checks ownership,
   type, size, dimensions or duration, and the file signature, then stores metadata.

Clients cannot choose folders, public IDs or resource types. Remote URL uploads
are not accepted.

## 6. Image upload API

All routes require a gateway access token.

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/v1/media/upload-intents` | Create a signed upload |
| POST | `/v1/media/confirm-upload` | Verify and persist metadata |
| GET | `/v1/media` | List the caller's active media (`category`, `limit`, `cursor`) |
| GET | `/v1/media/:mediaId` | Metadata plus a temporary delivery URL |
| GET | `/v1/media/:mediaId/access` | Fresh temporary delivery URL |
| DELETE | `/v1/media/:mediaId` | Delete owned media |

Categories: `profile_avatar`, `meal_image`, `progress_image`, `workout_image`,
`workout_video`, `coach_avatar`, `fitness_image`.

Progress photos are private to the owner. They are never shared with coaches
or other users by this service.

## 7. Video upload API

Use the same endpoints with `category=workout_video`. Allowed types are MP4 and
QuickTime. Maximum duration is 60 seconds and maximum size is 100 MB. The file
still goes directly to Cloudinary, not through the gateway.

## 8. Access authorization

- Every read, update and delete query includes the authenticated `userId`.
- Another user's `mediaId` returns 404.
- Delivery URLs are Cloudinary authenticated signatures generated at request
  time. They are not stored. Responses include `expiresAt` five minutes ahead;
  the app should request a new URL after that.
- Cloudinary path signatures themselves remain valid until the API secret is
  rotated. Treat returned URLs as secrets and do not write them to logs or AI
  conversation history.
- Internal AI access: `GET /internal/v1/users/:userId/media/:mediaId/access`
  with a `MEDIA_ACCESS_SECRET` service token, scope `media:read`. Only
  `meal_image`, `workout_image` and `workout_video` are allowed. Progress photos
  are refused.

## 9. Deletion and retention

1. Ownership is checked.
2. Metadata is marked `delete_pending`.
3. The Cloudinary asset is destroyed with backend credentials.
4. Metadata becomes `deleted` only after Cloudinary reports success or not-found.
5. Failed deletes stay `delete_pending` and are retried by the sweeper.

Abandoned upload intents expire after 10 minutes and are swept, including any
orphaned Cloudinary object uploaded but never confirmed.

Account cleanup: `DELETE /internal/v1/users/:userId/media` with scope
`media:purge`. Auth-service does not yet call this route because the product
has no account-deletion API.

Retention: active media stays until the owner deletes it. Deleted metadata is
kept for retry/audit and is not returned by list/get.

## 10. Expo configuration

- `expo-image-picker` selects library images and videos.
- `expo-video` previews workout videos.
- The app sends only gateway requests plus the signed Cloudinary upload.
- Android photo-library permission is declared through the image-picker plugin.
  Camera and microphone stay disabled.

A development build is required after native plugin changes:
`npx expo run:android` or `npx eas-cli@latest build --profile development`.

## 11. EAS

No Cloudinary secret belongs in EAS. Set `EXPO_PUBLIC_API_URL` to the public
gateway. After changing `app.json` plugin permissions, rebuild the Android
binary.

## 12. Deployment

- Run `media-service` as its own private service on port 4006.
- Point gateway `MEDIA_SERVICE_URL` at that private URL.
- Give media-service `MEDIA_MONGO_URI`, Cloudinary secrets, `INTERNAL_AUTH_SECRET`
  and `MEDIA_ACCESS_SECRET`.
- Do not publish media-service or Cloudinary credentials.

Docker:

```powershell
docker build -f backend/services/media-service/Dockerfile -t fitzen/media-service .
```

## 13. Troubleshooting

| Symptom | Check |
| --- | --- |
| `503` on upload intent | Cloudinary variables missing on media-service |
| Confirm returns 400 | Client used a stale signature, wrong public id, or the file type did not match |
| Gateway `/ready` fails `media` | media-service is not listening on `MEDIA_SERVICE_URL` |
| App cannot pick photos | Rebuild the development client after the image-picker plugin change |
| Another user gets 404 | Expected; media is owner-only |
