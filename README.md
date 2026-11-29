# Saathi: voice night checklist for elders

A Gujarati and Hindi voice companion for people who live alone. At night it asks,
by voice, whether the gas is off, the door is locked, the lights are off and the
tablet is taken. She answers by speaking or with big buttons. At the end it offers
a WhatsApp message to the family. A red button always dials 112.

## Run

    docker compose up

Then open http://localhost:3000 in Chrome. No keys or .env file are needed.

## Notes
- Speech uses the browser's built-in listening and speaking, so Chrome on Android works best.
- If the phone has no Gujarati voice, the text still shows on screen.
