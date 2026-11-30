# son_tra_trail_quest

Flutter mobile client for SonTra ReLoop.

Run against the Android emulator host backend:

```sh
flutter run
```

For a physical device, provide the backend's reachable origin (without `/api/v1`):

```sh
flutter run --dart-define=API_BASE_URL=http://192.168.1.10:8000
```

Tap the avatar in the customer or guide profile to select an image from the gallery.
The app uploads it using authenticated multipart `PATCH /api/v1/accounts/me/`
with the `avatar` field. The backend accepts JPG, PNG, and WebP up to 5 MB,
normalizes the image, and returns the saved `user.avatar_url`.
The backend media URL must be reachable by the device; production hosting must
serve `MEDIA_ROOT` at `MEDIA_URL`.

Route previews use the backend `GET /api/v1/tours/walking-route/` endpoint.
It requests full walking geometry between ordered checkpoints, caches it for
24 hours, and never substitutes a straight checkpoint line when routing fails.
Set backend `WALKING_ROUTER_URL` to an OSRM endpoint imported with a pedestrian
profile. The default is FOSSGIS's `routed-foot` service; the profile name in the
URL alone does not change the routing mode. See the
[service usage policy](https://routing.openstreetmap.de/about.html).
Checkpoint coordinates are sent to that configured service. For production,
use a suitable hosted/self-hosted walking router and a shared Django cache.

## Getting Started

This project is a starting point for a Flutter application.

A few resources to get you started if this is your first Flutter project:

- [Lab: Write your first Flutter app](https://docs.flutter.dev/get-started/codelab)
- [Cookbook: Useful Flutter samples](https://docs.flutter.dev/cookbook)

For help getting started with Flutter development, view the
[online documentation](https://docs.flutter.dev/), which offers tutorials,
samples, guidance on mobile development, and a full API reference.
