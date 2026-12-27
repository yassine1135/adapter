# BookingFlow · Appointment automation

A single-calendar prototype for a freelance studio. Pick an available hour, confirm a discovery call and download a calendar event with a 30-minute alarm.

![Booking screen](preview.png)

## Run locally

Use Node.js 24 or later. No npm packages or API keys are required.

```sh
npm test
npm start
```

Open http://127.0.0.1:8766 and use fictional details. This project lives on the **bookingflow** branch. To clone it directly run:

```sh
git clone --branch bookingflow --single-branch https://github.com/yassine1135/adapter.git bookingflow
```

## Try the conflict case

Open the app in two tabs before submitting. Choose the same time in both. The first submission creates a booking (HTTP 201). The second returns 409 and refreshes availability. Cancel the booking and the hour becomes available again if it still meets the notice requirement.

![Local booking manager](agenda.png)

## How it works

- The server generates a rolling 14-day schedule in Africa/Casablanca with one hour of notice. Sundays and the 13:00 lunch break are excluded.
- SQLite enforces a unique start time. This prevents overlap because sessions are exactly one hour and start on the hour.
- Confirmation text is saved with each booking. Every minute while running, the server prepares a local reminder for upcoming appointments within 24 hours. Reading the schedule also catches up on pending reminders. Nothing is emailed.
- Calendar downloads use UTC and include a display alarm. Import the file into a supported calendar. Alarm behavior depends on its settings. Cancellation deletes the local record. Remove imported copies manually.
- Local demo only. All visitors to the local app can see and cancel all upcoming bookings. Past records remain in studio.sqlite. Before deployment add authentication, access control, retention rules and a notification provider.
